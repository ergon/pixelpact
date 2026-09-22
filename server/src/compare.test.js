import fs from "fs/promises";
import { compare } from "./compare.js";
import { PNG } from "pngjs";

describe("compare", () => {
  it("reports no difference between identical images", async () => {
    const image = png(4, 4, () => WHITE);

    const result = await compare(image, image);

    expect(result.numDiffPixels).toBe(0);
  });

  it("marks a differing pixel red, leaving its neighbours alone", async () => {
    const expected = png(4, 4, () => WHITE);
    const actual = png(4, 4, (x, y) => (x === 1 && y === 2 ? YELLOW : WHITE));

    const result = await compare(expected, actual);

    expect(result.numDiffPixels).toBe(1);
    expect(pixelAt(result.diff, 1, 2)).toStrictEqual(RED);
    expect(pixelAt(result.diff, 0, 0)).toStrictEqual(WHITE);
  });

  it("draws unchanged areas as a faded grayscale copy of the expected image", async () => {
    const image = png(1, 1, () => BLUE);

    const result = await compare(image, image);

    // Blue's luminance (255 * 0.11448223) blended with white at 10% opacity, truncated to 232.
    expect(pixelAt(result.diff, 0, 0)).toStrictEqual([232, 232, 232, 255]);
  });

  it("tolerates color differences below the default threshold of 0.01", async () => {
    const expected = png(4, 4, () => WHITE);
    const actual = png(4, 4, () => NEARLY_WHITE);

    const result = await compare(expected, actual);

    expect(result.numDiffPixels).toBe(0);
  });

  it("compares more strictly when the caller lowers the threshold", async () => {
    const expected = png(4, 4, () => WHITE);
    const actual = png(4, 4, () => NEARLY_WHITE);

    const result = await compare(expected, actual, { threshold: 0 });

    expect(result.numDiffPixels).toBe(16);
  });

  it("marks anti-aliased pixels yellow but keeps them out of the count", async () => {
    const expected = await fs.readFile("testdata/simple-expected.png");
    const actual = await fs.readFile("testdata/simple-actual.png");

    const result = await compare(expected, actual);

    const colors = countColors(result.diff);
    expect(colors.get(YELLOW.join())).toBeGreaterThan(0);
    expect(colors.get(RED.join())).toBe(result.numDiffPixels);
  });

  it("renders a diff image that stays byte-for-byte stable", async () => {
    const expected = await fs.readFile("testdata/simple-expected.png");
    const actual = await fs.readFile("testdata/simple-actual.png");
    const expectedDiff = await fs.readFile("testdata/simple-diff.png");

    const result = await compare(expected, actual);

    // Characterization test: the number and the golden file only ever change
    // when pixelmatch or pngjs does. Behaviour lives in the tests below.
    expect(result.numDiffPixels).toBe(64264);
    expect(result.diff).toStrictEqual(expectedDiff);
  });

  it("hands the input images back untouched, never re-encoded", async () => {
    const expected = await fs.readFile("testdata/simple-expected.png");
    const actual = await fs.readFile("testdata/simple-actual.png");

    const result = await compare(expected, actual);

    expect(result.expected).toStrictEqual(expected);
    expect(result.actual).toStrictEqual(actual);
  });

  it("ignores the color of fully transparent pixels", async () => {
    const expected = png(1, 1, () => [0, 0, 0, 0]);
    const actual = png(1, 1, () => [255, 255, 255, 0]);

    const result = await compare(expected, actual);

    expect(result.numDiffPixels).toBe(0);
  });

  it("sees a transparent pixel as different from an opaque one", async () => {
    const expected = png(1, 1, () => [255, 255, 255, 0]);
    const actual = png(1, 1, () => WHITE);

    const result = await compare(expected, actual);

    expect(result.numDiffPixels).toBe(1);
  });

  it("rejects input that is not a PNG", async () => {
    const notAnImage = Buffer.from("<html>nope</html>");

    await expect(
      compare(
        notAnImage,
        png(1, 1, () => WHITE),
      ),
    ).rejects.toThrow();
  });

  describe("images of different size", () => {
    it("pads both images to the largest width and height", async () => {
      const expected = emptyPNG(1920, 1024);
      const actual = emptyPNG(2000, 800);

      const result = await compare(expected, actual);

      const diff = PNG.sync.read(result.diff);
      expect(diff.width).toStrictEqual(2000);
      expect(diff.height).toStrictEqual(1024);
    });

    it("reports everything the smaller image does not cover as a difference", async () => {
      const expected = png(2, 2, () => WHITE);
      const actual = png(4, 2, () => WHITE);

      const result = await compare(expected, actual);

      // The two columns only `actual` has: white on one side, padding on the other.
      expect(result.numDiffPixels).toBe(4);
    });

    it("grows the diff only - expected and actual keep their own size", async () => {
      const expected = png(2, 2, () => WHITE);
      const actual = png(4, 2, () => WHITE);

      const result = await compare(expected, actual);

      expect(result.expected).toBe(expected);
      expect(result.actual).toBe(actual);
      expect(sizeOf(result.diff)).toStrictEqual({ width: 4, height: 2 });
    });
  });
});

const WHITE = [255, 255, 255, 255];
const RED = [255, 0, 0, 255];
const BLUE = [0, 0, 255, 255];
const YELLOW = [255, 255, 0, 255];
const NEARLY_WHITE = [253, 255, 255, 255];

function png(width, height, colorAt) {
  const png = new PNG({ width, height });
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      png.data.set(colorAt(x, y), (y * width + x) * 4);
    }
  }
  return PNG.sync.write(png);
}

function pixelAt(buffer, x, y) {
  const png = PNG.sync.read(buffer);
  const offset = (y * png.width + x) * 4;
  return [...png.data.subarray(offset, offset + 4)];
}

function sizeOf(buffer) {
  const { width, height } = PNG.sync.read(buffer);
  return { width, height };
}

function countColors(buffer) {
  const { data } = PNG.sync.read(buffer);
  const counts = new Map();
  for (let i = 0; i < data.length; i += 4) {
    const color = [...data.subarray(i, i + 4)].join();
    counts.set(color, (counts.get(color) ?? 0) + 1);
  }
  return counts;
}

function emptyPNG(width, height) {
  const png = new PNG({ width, height });
  return PNG.sync.write(png);
}
