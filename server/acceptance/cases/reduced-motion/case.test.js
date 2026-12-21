import { pixelpactCase } from "../../lib/pixelpact.js";

const { scenario, render, fixture } = pixelpactCase(import.meta.dirname);
const viewport = { width: 800, height: 600 };

scenario("renders with reduced motion unless the client opts out", async () => {
  const actualHtml = fixture("input.mhtml");

  await render({ actualHtml, viewport });
  await render({ actualHtml, viewport, reducedMotion: "no-preference" });
});
