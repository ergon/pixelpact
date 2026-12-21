{pkgs}: let
  package = builtins.fromJSON (builtins.readFile ../server/package.json);
  src = pkgs.lib.fileset.toSource {
    root = ../server;
    fileset = pkgs.lib.fileset.unions [
      ../server/package.json
      ../server/package-lock.json
      ../server/src
    ];
  };
  lock = builtins.fromJSON (builtins.readFile ../server/package-lock.json);

  npmTarballs =
    pkgs.lib.mapAttrsToList
    (_: dep:
      pkgs.fetchurl {
        url = dep.resolved;
        hash = dep.integrity;
      })
    (pkgs.lib.filterAttrs
      (_: dep:
        dep ? integrity
        && dep ? resolved
        && pkgs.lib.hasSuffix ".tgz" dep.resolved)
      lock.packages);
in
  pkgs.buildNpmPackage {
    pname = package.name;
    inherit (package) version;
    inherit src;
    nodejs = pkgs.nodejs-slim;

    nativeBuildInputs = [
      pkgs.makeBinaryWrapper
      pkgs.nodejs-slim.npm
    ];

    disallowedRequisites =
      [
        pkgs.nodejs
        pkgs.nodejs-slim.npm
        pkgs.nodejs-slim.corepack
      ]
      ++ npmTarballs;

    # Reuse each dependency's integrity from package-lock.json, without a
    # second aggregate npmDepsHash that must be maintained separately.
    npmDeps = pkgs.importNpmLock {npmRoot = src;};
    npmConfigHook = pkgs.importNpmLock.npmConfigHook;
    npmInstallFlags = ["--omit=dev"];
    dontNpmBuild = true;
    env.PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD = "1";

    installPhase = ''
      runHook preInstall
      mkdir -p "$out/lib/pixelpact/src" "$out/bin"
      cp package.json "$out/lib/pixelpact/"
      rm -f node_modules/.package-lock.json
      cp -r node_modules "$out/lib/pixelpact/"
      for file in src/*.js; do
        case "$file" in
          *.test.js) ;;
          *) cp "$file" "$out/lib/pixelpact/src/" ;;
        esac
      done
      makeBinaryWrapper ${pkgs.nodejs-slim}/bin/node "$out/bin/pixelpact" \
          --add-flags "$out/lib/pixelpact/src/index.js"
      runHook postInstall
    '';
    meta.mainProgram = "pixelpact";
  }
