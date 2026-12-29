{
  lib,
  dockerTools,
  nodejs-slim,
  pixelpact,
  playwrightEnv,
  revision ? "dirty",
  # A stream script runs on Linux only. An archive can also be loaded on macOS.
  archive ? false,
}: let
  args = {
    name = "pixelpact";
    tag = "local";

    # Build directly from the Nix store closure; no base OS or Nix daemon.
    contents = [dockerTools.caCertificates];

    extraCommands = ''
      mkdir -p etc tmp
      chmod 1777 tmp
      echo 'root:x:0:0:root:/root:/sbin/nologin' > etc/passwd
      echo 'pixelpact:x:10001:10001:Pixelpact:/tmp:/sbin/nologin' >> etc/passwd
      echo 'root:x:0:' > etc/group
      echo 'pixelpact:x:10001:' >> etc/group
    '';

    config = {
      User = "10001:10001";
      Entrypoint = ["${pixelpact}/bin/pixelpact"];
      Env =
        [
          "HOME=/tmp"
          # Docker cannot publish a port that listens on loopback. Compose limits access to the local machine.
          "PIXELPACT_HOST=0.0.0.0"
          "TMPDIR=/tmp"
          "SSL_CERT_FILE=/etc/ssl/certs/ca-bundle.crt"
          "NODE_EXTRA_CA_CERTS=/etc/ssl/certs/ca-bundle.crt"
        ]
        ++ lib.mapAttrsToList (name: value: "${name}=${value}") playwrightEnv;
      ExposedPorts."8888/tcp" = {};
      # The image has no shell or curl. Any HTTP response, also 404, shows that the server listens.
      Healthcheck = let
        # The image config gives durations in nanoseconds.
        milliseconds = ms: ms * 1000000;
        seconds = s: milliseconds (s * 1000);
      in {
        Test = ["CMD" (lib.getExe nodejs-slim) "-e" "fetch('http://127.0.0.1:8888/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"];
        StartPeriod = seconds 30;
        # The first check runs only after this interval. A short one lets `docker compose up --wait` return soon after the server is ready.
        StartInterval = milliseconds 200;
        Interval = seconds 30;
        Timeout = seconds 5;
        Retries = 3;
      };
      Labels = {
        "org.opencontainers.image.source" = "https://github.com/ergon/pixelpact";
        "org.opencontainers.image.description" = "Visual testing for the web";
        "org.opencontainers.image.licenses" = "MIT";
        "org.opencontainers.image.revision" = revision;
      };
    };
  };
  # `nix eval` computes this without a build. `build-image` compares it with the label of the
  # loaded image and skips the slow `docker load` when nothing changed.
  inputsHash = builtins.hashString "sha256" (builtins.unsafeDiscardStringContext (builtins.toJSON args));
  build =
    if archive
    then dockerTools.buildLayeredImage
    else dockerTools.streamLayeredImage;
in
  build (lib.recursiveUpdate args {config.Labels."ch.ergon.pixelpact.inputs-hash" = inputsHash;})
  // {inherit inputsHash;}
