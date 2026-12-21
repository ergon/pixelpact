import { spawn } from "node:child_process";
import { docker } from "./container.js";

/** The tag that the dev shell scripts `build-image` and `pull-image` load. */
const LOCAL_TAG = "pixelpact:local";

/** vitest `globalSetup`: settles which image the suite drives and whether
 * goldens may be written, then hands both to the cases via `inject()`.
 *
 * CI builds the image once and passes it in via `PIXELPACT_IMAGE`. Locally, Linux
 * builds it from the working tree. macOS cannot build it without a Linux builder,
 * so it pulls the image of main instead.
 */
export default async function setup(project) {
  const provided = process.env.PIXELPACT_IMAGE;
  if (provided) {
    // Fail loudly here rather than once per case with a confusing `docker run` error.
    await docker(["image", "inspect", provided]);
  } else {
    await loadImage();
  }

  project.provide("image", provided ?? LOCAL_TAG);
  // "all" with -u, "new" locally (write what is missing), "none" on CI (missing is a failure).
  project.provide(
    "updateSnapshot",
    project.config.snapshotOptions.updateSnapshot,
  );
}

function loadImage() {
  const script = process.platform === "linux" ? "build-image" : "pull-image";
  return new Promise((resolve, reject) => {
    const child = spawn(script, { stdio: ["ignore", "inherit", "inherit"] });
    child.on("error", (error) =>
      reject(
        error.code === "ENOENT"
          ? new Error(`${script} not found. Run the tests in the dev shell.`)
          : error,
      ),
    );
    child.on("close", (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`${script} exited with ${code}`)),
    );
  });
}
