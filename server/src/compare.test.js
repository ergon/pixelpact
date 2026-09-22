import fs from "fs/promises";
import { compare } from "./compare.js";
import { PNG } from "pngjs";

describe("compare", () => {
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

function emptyPNG(width, height) {
  const png = new PNG({ width, height });
  return PNG.sync.write(png);
}
