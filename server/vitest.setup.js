import fs from "node:fs/promises";

// On Linux, the dev shell supplies the browsers of nixpkgs. They work only with the same Playwright version.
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

// Playwright writes this to stderr on every browser launch and offers no way to
// turn it off. The env variable is set on NixOS only, see nix/playwright.nix.
const noise = "Skipping host requirements validation logic";
const write = process.stderr.write.bind(process.stderr);

process.stderr.write = (chunk, encoding, callback) => {
  if (typeof chunk === "string" && chunk.startsWith(noise)) {
    const done = typeof encoding === "function" ? encoding : callback;
    done?.();
    return true;
  }
  return write(chunk, encoding, callback);
};
