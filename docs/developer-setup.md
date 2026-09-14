# Developer setup

You must have [Nix](https://nixos.org/download.html), [direnv](https://direnv.net/) and Docker.

```bash
cd path/to/pixelpact
direnv allow
cd server
npm ci
```

## Linux

Start the server:

```bash
start-server
```

Or build and start the Docker image:

```bash
start-server-docker
```

## macOS

The tests need a browser.
Before you run `npm test`, install it:

```bash
cd server
npx playwright install chromium-headless-shell
```

Use `start-server-docker`, not `start-server`.
The dev shell does not supply the browser and the fonts of the Docker image, thus screenshots on macOS are different from screenshots on Linux.

`start-server-docker` does not build the image.
It pulls `ghcr.io/ergon/pixelpact:main`, which CI publishes from `main`.
Thus the image does not contain your local changes to the server.

To build the image with your changes, you must have a Linux builder.
See the documentation of [Determinate Nix](https://docs.determinate.systems/determinate-nix/) or [Nix](https://nix.dev/manual/nix/latest/advanced-topics/distributed-builds) for how to set one up.
Then build and load the image:

```bash
docker load < "$(nix build --no-link --print-out-paths .#packages.aarch64-linux.image-archive)"
docker compose -f server/docker-compose.yml up --pull never
```

## Tests

```bash
cd server
npm test               # unit and integration tests against src/
npm run test:acceptance # black-box tests against the docker image
```

The acceptance suite builds the image and drives it over HTTP against a set of
golden samples. It needs docker, and it is what gates the published image in CI.
See [server/acceptance/README.md](../server/acceptance/README.md).
