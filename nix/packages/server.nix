{
  lib,
  buildNpmPackage,
  importNpmLock,
  makeBinaryWrapper,
  nodejs,
  nodejs-slim,
}: let
  packageJson = lib.importJSON ../../server/package.json;
in
  buildNpmPackage (finalAttrs: {
    pname = packageJson.name;
    # The git tag is the release version. Nix only uses this value in the store path name.
    version = "0";

    src = lib.fileset.toSource {
      root = ../../server;
      fileset = lib.fileset.unions [
        ../../server/package.json
        ../../server/package-lock.json
        ../../server/src
      ];
    };

    nodejs = nodejs-slim;

    nativeBuildInputs = [
      makeBinaryWrapper
      nodejs-slim.npm
    ];

    disallowedRequisites = [
      nodejs
      nodejs-slim.npm
      nodejs-slim.corepack
    ];

    # Reuse each dependency's integrity from package-lock.json, without a
    # second aggregate npmDepsHash that must be maintained separately.
    npmDeps = importNpmLock {npmRoot = finalAttrs.src;};
    npmConfigHook = importNpmLock.npmConfigHook;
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
      makeBinaryWrapper ${lib.getExe nodejs-slim} "$out/bin/pixelpact" \
          --add-flags "$out/lib/pixelpact/src/index.js"
      runHook postInstall
    '';

    meta.mainProgram = "pixelpact";
  })
