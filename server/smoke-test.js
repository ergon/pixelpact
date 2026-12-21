import fs from "node:fs/promises";

const serverUrl = process.env.PIXELPACT_SERVER_URL ?? "http://127.0.0.1:8888";
const actualHtml = await fs.readFile(
  new URL("testdata/template.mhtml", import.meta.url),
  "utf8",
);

const response = await fetch(`${serverUrl}/render`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ actualHtml, viewport: { width: 800, height: 600 } }),
  signal: AbortSignal.timeout(60_000),
});
if (!response.ok) {
  throw new Error(`Render failed: ${response.status} ${await response.text()}`);
}

const png = Buffer.from((await response.json()).actual, "base64");
// Read the size from the PNG header, which avoids a PNG library and thus `npm ci`.
// A PNG starts with an 8-byte signature and the IHDR chunk (4-byte length, 4-byte type).
// Then follow the width and the height as 4-byte big-endian integers.
const size = `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
if (size !== "800x600") {
  throw new Error(`Expected an 800x600 PNG, got ${size}`);
}
console.log("Smoke test passed");
