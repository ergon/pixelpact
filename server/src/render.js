import fs from "fs/promises";
import path from "node:path";
import os from "node:os";
import { chromium } from "playwright";
import { convert } from "mhtml-to-html";
import { logger, measure } from "./logger.js";

export async function render(
  actualMhtml,
  { viewport, fullPage, style, usehMhtmlConverter, reducedMotion, colorScheme },
) {
  const renderer = new BrowserRenderer();
  const workspaceDirectory = await fs.mkdtemp(
    path.join(os.tmpdir(), "pixelpact-"),
  );
  logger.debug(
    { mhtmlBytes: actualMhtml.length, workspaceDirectory },
    "Rendering page source",
  );

  let indexFile;
  if (usehMhtmlConverter) {
    indexFile = `${workspaceDirectory}/index.html`;
    const { data: actualHtml } = await convert(actualMhtml);
    await fs.writeFile(indexFile, actualHtml);
    logger.debug(
      { indexFile, htmlBytes: actualHtml.length },
      "Converted MHTML to HTML",
    );
  } else {
    indexFile = `${workspaceDirectory}/index.mhtml`;
    await fs.writeFile(indexFile, actualMhtml);
    logger.debug({ indexFile }, "Wrote MHTML as is");
  }
  try {
    await renderer.start();
    return await renderer.screenshot(`file://${indexFile}`, {
      viewport,
      fullPage,
      style,
      reducedMotion,
      colorScheme,
    });
  } finally {
    await fs.rm(indexFile);
    await fs.rmdir(workspaceDirectory);
    await renderer.close();
  }
}

export class BrowserRenderer {
  async start() {
    const [browser, durationMs] = await measure(() =>
      chromium.launch({
        // Set by Nix. Without it, Playwright uses the browser that it installed.
        executablePath: process.env.PIXELPACT_CHROMIUM,
      }),
    );
    this.browser = browser;
    logger.debug(
      { browserVersion: browser.version(), durationMs },
      "Browser launched",
    );
  }

  async screenshot(
    url,
    { viewport, fullPage, style, reducedMotion, colorScheme } = {},
  ) {
    logger.debug({ url }, "Loading page");
    const [page, loadDurationMs] = await measure(async () => {
      const page = await this.browser.newPage({
        viewport,
        reducedMotion,
        colorScheme,
      });
      await page.goto(url);
      return page;
    });

    const [screenshot, screenshotDurationMs] = await measure(() =>
      page.screenshot({ fullPage, style }),
    );
    logger.debug(
      { url, loadDurationMs, screenshotDurationMs, bytes: screenshot.length },
      "Screenshot taken",
    );
    return screenshot;
  }

  async close() {
    if (this.browser !== undefined) {
      await this.browser.close();
      this.browser = undefined;
      logger.debug("Browser closed");
    }
  }
}
