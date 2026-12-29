import { pixelpactCase } from "../../lib/pixelpact.js";

const { scenario, render, fixture } = pixelpactCase(import.meta.dirname);
const viewport = { width: 800, height: 600 };

scenario(
  "renders the light color scheme unless the client asks for dark",
  async () => {
    const actualHtml = fixture("input.mhtml");

    await render({ actualHtml, viewport });
    await render({ actualHtml, viewport, colorScheme: "dark" });
  },
);
