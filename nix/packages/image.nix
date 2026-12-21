{
  lib,
  dockerTools,
  pixelpact,
  playwrightEnv,
  revision ? "dirty",
  # A stream script runs on Linux only. An archive can also be loaded on macOS.
  archive ? false,
}:
(
  if archive
  then dockerTools.buildLayeredImage
  else dockerTools.streamLayeredImage
) {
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
        "TMPDIR=/tmp"
        "SSL_CERT_FILE=/etc/ssl/certs/ca-bundle.crt"
        "NODE_EXTRA_CA_CERTS=/etc/ssl/certs/ca-bundle.crt"
      ]
      ++ lib.mapAttrsToList (name: value: "${name}=${value}") playwrightEnv;
    ExposedPorts."8888/tcp" = {};
    Labels = {
      "org.opencontainers.image.source" = "https://github.com/ergon/pixelpact";
      "org.opencontainers.image.description" = "Visual testing for the web";
      "org.opencontainers.image.licenses" = "MIT";
      "org.opencontainers.image.revision" = revision;
    };
  };
}
