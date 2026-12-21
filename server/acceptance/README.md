# Acceptance tests

These tests send HTTP requests to the **Docker image** and compare everything that happens with golden files.
A dependency update that changes rendering, the API or the logs thus cannot get to ghcr.io without a failure.
This makes Renovate's automerge safe.
The tests do not import from `src/`.

## Running

```bash
npm run test:acceptance       # compare with the goldens
npm run test:acceptance -- -u # write the goldens again
```

On Linux, the tests build the image with `build-image`. On macOS, they pull the image of `main`.
To use an image that you already have (CI does this), set `PIXELPACT_IMAGE`:

```bash
PIXELPACT_IMAGE=pixelpact:local npm run test:acceptance
```

The goldens follow the snapshot rules of vitest: `-u` writes all of them again, a local run writes the missing ones, and on CI a missing golden is a failure.

## Cases

Each case is a directory with a `case.test.js`. The case says what to do. It does not assert anything.

```js
import { pixelpactCase } from "../../lib/pixelpact.js";

const { scenario, render, check, fixture } = pixelpactCase(import.meta.dirname);
const viewport = { width: 800, height: 600 };

scenario("checks a rendered page against itself", async () => {
  const actualHtml = fixture("input.mhtml");

  const reference = await render({ actualHtml, viewport });
  await check({ actualHtml, expected: reference.png, viewport });
});
```

- `render` and `check` take and return `Buffer`s. They do not throw on a non-2xx status, because the status is part of the goldens. `post(route, body)` sends any request.
- `pixelpactCase(dir, env)` sets `LOG_LEVEL=debug` by default. The container gets only the variables that `docker-compose.yml` passes on.
- Each test starts its own container with `docker-compose.yml` on a free port, so the log stream belongs to that test only.
- Use only one `scenario` per case. Its goldens would collide with the goldens of a second one.
- Do not edit `golden/` manually. Examine the generated files in the diff.

## Goldens

```
cases/form/golden/
  transcript.json       each request and response; payloads become descriptors
  01-render.actual.png  each response payload, byte-exact
  02-check.*.png
  logs.jsonl            the full log stream of the container, normalized
```

A descriptor looks like `<png 13500 bytes sha256:db92d1ea66e2 -> 01-render.actual.png>`.
The same sha in a later request shows which earlier response it sends again.
The transcript also records the exit code of the container, so a broken shutdown causes a failure.

The transcript and the logs overlap on purpose.
The transcript shows what the client saw, and the logs show what the server reported.

The PNGs are byte-exact, because only the image renders them. The image supplies the browser and the fonts.

`logs.jsonl` removes `time`, `pid` and `hostname`.
Values that change on each run become placeholders (`<ms>`, `<host>`, `<address>`, `<port>`, `<workspace>`), so a field that appears or disappears still causes a failure.
Request ids are numbered again in the order they appear, because the unlogged health checks also use ids.
A line that is not JSON stays as `{"raw": ...}`, and lines from stderr are marked `{"stream": "stderr"}`.
`browserVersion` becomes `<version>`, because it changes with each nixpkgs update even when no pixel changes.

## Adding a case

1. Make `cases/<name>/` with an `input.mhtml`.
   To make one, save a page in Chrome (Save page as → Webpage, Single File) or use the CDP `Page.captureSnapshot` as `clients/js/playwright` does.
2. Write `case.test.js`.
3. Run `npm run test:acceptance -- -u`.
4. **Examine the goldens** before you commit. This examination is the test.

`.gitattributes` keeps `*.mhtml` at CRLF, because MIME parsing needs it.
A case can read the fixture of a different case (`fixture("../plain/input.mhtml")`), but not its goldens.

## Failures

The test output shows the diffs of the text goldens.
For a PNG, `acceptance/out/<case>/` gets both images and a pixelmatch diff.
CI uploads this directory as the `acceptance-failures-<arch>` artifact.
