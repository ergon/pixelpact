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

  it("pads both images to the largest width and height", async () => {
    const expected = emptyPNG(1920, 1024);
    const actual = emptyPNG(2000, 800);

    const result = await compare(expected, actual);

    const diff = PNG.sync.read(result.diff);
    expect(diff.width).toStrictEqual(2000);
    expect(diff.height).toStrictEqual(1024);
  });
});

const WHITE = [255, 255, 255, 255];
const RED = [255, 0, 0, 255];
const BLUE = [0, 0, 255, 255];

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

function emptyPNG(width, height) {
  const png = new PNG({ width, height });
  return PNG.sync.write(png);
}
