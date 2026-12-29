import fastify from "fastify";
import { compare } from "./compare.js";
import { render } from "./render.js";
import { logger, measure, withLogContext } from "./logger.js";

// Animations make screenshots flaky, so pages render without motion unless the client asks for it.
const DEFAULT_REDUCED_MOTION = "reduce";
const DEFAULT_COLOR_SCHEME = "light";

export function buildFastify(renderFn, compareFn) {
  const server = fastify({
    bodyLimit: 512 * 1024 * 1024, // 512MB
    loggerInstance: logger,
  });

  // Puts the reqId on every line logged while handling this request.
  server.addHook("onRequest", (request, reply, done) =>
    withLogContext({ reqId: request.id }, done),
  );

  server.addSchema({
    $id: "#viewport",
    type: "object",
    properties: {
      height: { type: "number" },
      width: { type: "number" },
    },
    required: ["height", "width"],
  });

  server.addSchema({
    $id: "#reduced-motion",
    type: "string",
    enum: ["reduce", "no-preference"],
  });

  server.addSchema({
    $id: "#color-scheme",
    type: "string",
    enum: ["light", "dark"],
  });

  server.addSchema({
    $id: "#check-request",
    type: "object",
    properties: {
      expected: { type: "string" },
      actualHtml: { type: "string" },
      fullPage: { type: "boolean" },
      fullpage: { type: "boolean", deprecated: true },
      viewport: { $ref: "#viewport" },
      style: { type: "string" },
      usehMhtmlConverter: { type: "boolean" },
      reducedMotion: { $ref: "#reduced-motion" },
      colorScheme: { $ref: "#color-scheme" },
    },
    required: ["actualHtml", "expected", "viewport"],
  });

  server.addSchema({
    $id: "#render-request",
    type: "object",
    properties: {
      actualHtml: { type: "string" },
      fullPage: { type: "boolean" },
      fullpage: { type: "boolean", deprecated: true },
      viewport: { $ref: "#viewport" },
      style: { type: "string" },
      usehMhtmlConverter: { type: "boolean" },
      reducedMotion: { $ref: "#reduced-motion" },
      colorScheme: { $ref: "#color-scheme" },
    },
    required: ["actualHtml", "viewport"],
  });

  // Docker polls this route. Without the log level, every poll adds lines to the request log.
  server.get("/health", { logLevel: "silent" }, async () => ({ status: "ok" }));

  server.post("/check", {
    schema: {
      body: {
        $ref: "#check-request",
      },
    },
    handler: async (request) => {
      const expected = Buffer.from(request.body.expected, "base64");
      const actualHtml = request.body.actualHtml;
      const viewport = request.body.viewport;
      const fullPage = resolveFullPage(request.body);
      const style = request.body.style;
      const usehMhtmlConverter = request.body.usehMhtmlConverter ?? true;
      const reducedMotion =
        request.body.reducedMotion ?? DEFAULT_REDUCED_MOTION;
      const colorScheme = request.body.colorScheme ?? DEFAULT_COLOR_SCHEME;

      const [actual, renderDurationMs] = await measure(() =>
        renderFn(actualHtml, {
          viewport,
          fullPage,
          style,
          usehMhtmlConverter,
          reducedMotion,
          colorScheme,
        }),
      );
      const [result, compareDurationMs] = await measure(() =>
        compareFn(expected, actual),
      );

      logger.info(
        {
          viewport,
          fullPage,
          mhtmlConverter: usehMhtmlConverter,
          reducedMotion,
          colorScheme,
          styled: style !== undefined,
          expectedBytes: expected.length,
          actualBytes: result.actual.length,
          numDiffPixels: result.numDiffPixels,
          renderDurationMs,
          compareDurationMs,
        },
        "Check completed",
      );

      return {
        actual: result.actual.toString("base64"),
        expected: result.expected.toString("base64"),
        diff: result.diff.toString("base64"),
        numDiffPixels: result.numDiffPixels,
      };
    },
  });

  server.post("/render", {
    schema: {
      body: {
        $ref: "#render-request",
      },
    },
    handler: async (request) => {
      const actualHtml = request.body.actualHtml;
      const viewport = request.body.viewport;
      const fullPage = resolveFullPage(request.body);
      const style = request.body.style;
      const usehMhtmlConverter = request.body.usehMhtmlConverter ?? true;
      const reducedMotion =
        request.body.reducedMotion ?? DEFAULT_REDUCED_MOTION;
      const colorScheme = request.body.colorScheme ?? DEFAULT_COLOR_SCHEME;

      const [actual, renderDurationMs] = await measure(() =>
        renderFn(actualHtml, {
          viewport,
          fullPage,
          style,
          usehMhtmlConverter,
          reducedMotion,
          colorScheme,
        }),
      );

      logger.info(
        {
          viewport,
          fullPage,
          mhtmlConverter: usehMhtmlConverter,
          reducedMotion,
          colorScheme,
          styled: style !== undefined,
          actualBytes: actual.length,
          renderDurationMs,
        },
        "Render completed",
      );

      return {
        actual: actual.toString("base64"),
      };
    },
  });

  server.setErrorHandler((error, request, reply) => {
    const statusCode = error.statusCode || 500;
    if (statusCode >= 500) {
      // Our fault: keep the stack, it is the only lead we get.
      logger.error({ err: error, statusCode }, "Request failed");
    } else {
      // Their fault: a stack trace of our own validation code helps nobody.
      logger.warn(
        {
          statusCode,
          code: error.code,
          reason: error.message,
          validation: error.validation,
        },
        "Request rejected",
      );
    }

    const errorResponse = {
      message: error.message,
      error: error.error,
      statusCode,
    };
    reply.code(errorResponse.statusCode).send(errorResponse);
  });

  return server;
}

function resolveFullPage(body) {
  if (body.fullpage !== undefined) {
    logger.warn(
      { field: "fullpage", replacement: "fullPage" },
      "Deprecated request field used",
    );
  }
  return body.fullPage ?? body.fullpage ?? false;
}

// The API has no authentication, so only the local machine can connect by default.
// The image sets PIXELPACT_HOST, because Docker cannot publish a port that listens on loopback.
export async function startApiServer(
  port = 8888,
  host = process.env.PIXELPACT_HOST ?? "127.0.0.1",
) {
  const instance = buildFastify(render, compare);
  await instance.listen({ host, port });
  return instance;
}
