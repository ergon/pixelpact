import { buildFastify } from "./api.js";

let app = undefined;

const expected = "ZXhwZWN0ZWQK";
const actual = "YWN0dWFsCg==";
const diff = "ZGlmZgo=";

describe("api", () => {
  beforeEach(async () => {
    renderCalls = [];
    app = buildFastify(mockRender, mockCompare);
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
    app = undefined;
  });

  describe("GET /health", () => {
    it("returns 200", async () => {
      const response = await app.inject({ method: "GET", url: "/health" });

      expect(response.statusCode).toBe(200);
    });
  });

  describe("POST /check", () => {
    it("returns 400 when actualHtml is missing", async () => {
      const response = await app.inject({
        method: "POST",
        url: "/check",
        payload: {
          expected: expected,
        },
      });

      expect(response.statusCode).toBe(400);

      const body = JSON.parse(response.body);
      expect(body.message).toBe(
        "body must have required property 'actualHtml'",
      );
    });

    it("returns 400 when expected is missing", async () => {
      const response = await app.inject({
        method: "POST",
        url: "/check",
        payload: {
          actualHtml: "<h1>Hello World</h1>",
        },
      });

      expect(response.statusCode).toBe(400);

      const body = JSON.parse(response.body);
      expect(body.message).toBe("body must have required property 'expected'");
    });

    it("returns result when all parameters are provided", async () => {
      const response = await app.inject({
        method: "POST",
        url: "/check",
        payload: {
          actualHtml: "<h1>Hello World</h1>",
          expected: expected,
          viewport: { width: 1920, height: 1024 },
          style: "svg { visibility: hidden; }",
        },
      });

      expect(response.statusCode).toBe(200);

      const body = JSON.parse(response.body);
      expect(Object.keys(body).sort()).toEqual([
        "actual",
        "diff",
        "expected",
        "numDiffPixels",
      ]);
      expect(body.expected).toBe(expected);
      expect(body.actual).toBe(actual);
      expect(body.diff).toBe(diff);
      expect(body.numDiffPixels).toBe(42);
    });

    it("renders with the light color scheme by default", async () => {
      await app.inject({
        method: "POST",
        url: "/check",
        payload: {
          actualHtml: "<h1>Hello World</h1>",
          expected: expected,
          viewport: { width: 1920, height: 1024 },
        },
      });

      expect(renderCalls.at(-1).options.colorScheme).toBe("light");
    });

    it("renders with the given color scheme", async () => {
      await app.inject({
        method: "POST",
        url: "/check",
        payload: {
          actualHtml: "<h1>Hello World</h1>",
          expected: expected,
          viewport: { width: 1920, height: 1024 },
          colorScheme: "dark",
        },
      });

      expect(renderCalls.at(-1).options.colorScheme).toBe("dark");
    });

    it("returns 400 when colorScheme is unknown", async () => {
      const response = await app.inject({
        method: "POST",
        url: "/check",
        payload: {
          actualHtml: "<h1>Hello World</h1>",
          expected: expected,
          viewport: { width: 1920, height: 1024 },
          colorScheme: "sepia",
        },
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe("POST /render", () => {
    it("returns 400 when actualHtml is missing", async () => {
      const response = await app.inject({
        method: "POST",
        url: "/render",
        payload: {},
      });

      expect(response.statusCode).toBe(400);

      const body = JSON.parse(response.body);
      expect(body.message).toBe(
        "body must have required property 'actualHtml'",
      );
    });

    it("returns result when all parameters are provided", async () => {
      const response = await app.inject({
        method: "POST",
        url: "/render",
        payload: {
          actualHtml: "<h1>Hello World</h1>",
          viewport: { width: 1920, height: 1024 },
          style: "svg { visibility: hidden; }",
        },
      });

      expect(response.statusCode).toBe(200);

      const body = JSON.parse(response.body);
      expect(Object.keys(body).sort()).toEqual(["actual"]);
      expect(body.actual).toBe(actual);
    });

    it("renders with reduced motion by default", async () => {
      await app.inject({
        method: "POST",
        url: "/render",
        payload: {
          actualHtml: "<h1>Hello World</h1>",
          viewport: { width: 1920, height: 1024 },
        },
      });

      expect(renderCalls.at(-1).options.reducedMotion).toBe("reduce");
    });

    it("renders with the given reduced motion preference", async () => {
      await app.inject({
        method: "POST",
        url: "/render",
        payload: {
          actualHtml: "<h1>Hello World</h1>",
          viewport: { width: 1920, height: 1024 },
          reducedMotion: "no-preference",
        },
      });

      expect(renderCalls.at(-1).options.reducedMotion).toBe("no-preference");
    });

    it("renders the full page when fullPage is set", async () => {
      await app.inject({
        method: "POST",
        url: "/render",
        payload: {
          actualHtml: "<h1>Hello World</h1>",
          viewport: { width: 1920, height: 1024 },
          fullPage: true,
        },
      });

      expect(renderCalls.at(-1).options.fullPage).toBe(true);
    });

    it("still accepts the deprecated fullpage field", async () => {
      await app.inject({
        method: "POST",
        url: "/render",
        payload: {
          actualHtml: "<h1>Hello World</h1>",
          viewport: { width: 1920, height: 1024 },
          fullpage: true,
        },
      });

      expect(renderCalls.at(-1).options.fullPage).toBe(true);
    });

    it("prefers fullPage over the deprecated fullpage field", async () => {
      await app.inject({
        method: "POST",
        url: "/render",
        payload: {
          actualHtml: "<h1>Hello World</h1>",
          viewport: { width: 1920, height: 1024 },
          fullPage: false,
          fullpage: true,
        },
      });

      expect(renderCalls.at(-1).options.fullPage).toBe(false);
    });

    it("returns 400 when reducedMotion is unknown", async () => {
      const response = await app.inject({
        method: "POST",
        url: "/render",
        payload: {
          actualHtml: "<h1>Hello World</h1>",
          viewport: { width: 1920, height: 1024 },
          reducedMotion: "sometimes",
        },
      });

      expect(response.statusCode).toBe(400);
    });

    it("renders with the light color scheme by default", async () => {
      await app.inject({
        method: "POST",
        url: "/render",
        payload: {
          actualHtml: "<h1>Hello World</h1>",
          viewport: { width: 1920, height: 1024 },
        },
      });

      expect(renderCalls.at(-1).options.colorScheme).toBe("light");
    });

    it("renders with the given color scheme", async () => {
      await app.inject({
        method: "POST",
        url: "/render",
        payload: {
          actualHtml: "<h1>Hello World</h1>",
          viewport: { width: 1920, height: 1024 },
          colorScheme: "dark",
        },
      });

      expect(renderCalls.at(-1).options.colorScheme).toBe("dark");
    });

    it("returns 400 when colorScheme is unknown", async () => {
      const response = await app.inject({
        method: "POST",
        url: "/render",
        payload: {
          actualHtml: "<h1>Hello World</h1>",
          viewport: { width: 1920, height: 1024 },
          colorScheme: "sepia",
        },
      });

      expect(response.statusCode).toBe(400);
    });
  });
});

let renderCalls = [];

async function mockRender(actualHtml, options) {
  renderCalls.push({ actualHtml, options });
  return Buffer.from("YWN0dWFsCg==", "base64");
}

function mockCompare(expected, actual, options) {
  return {
    numDiffPixels: 42,
    expected: expected,
    actual: actual,
    diff: Buffer.from(diff, "base64"),
  };
}
