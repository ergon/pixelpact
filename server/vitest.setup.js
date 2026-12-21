import fs from "node:fs/promises";

// On Linux, the dev shell supplies the browser of nixpkgs. It works only with the same Playwright version.
const nixVersion = process.env.PIXELPACT_PLAYWRIGHT_VERSION;
if (nixVersion) {
  const { version } = JSON.parse(
    await fs.readFile(
      new URL("node_modules/playwright-core/package.json", import.meta.url),
    ),
  );
  if (version !== nixVersion) {
    throw new Error(
      `Playwright npm version (${version}) must match nixpkgs (${nixVersion}). Run: sync-playwright`,
    );
  }
}
