{
  pkgs,
  lib,
  config,
  ...
}: let
  repositoryRoot = config.git.root.shellVariable;
in {
  imports = [./playwright.nix];

  git.root.enable = true;
  playwright.enable = true;

  profile.enable = true;

  treefmt = {
    enable = true;
    pre-commit-hook = true;
    programs.alejandra.enable = true;
    programs.prettier.enable = true;
    programs.zizmor.enable = true;
    programs.prettier.package = pkgs.prettier;
    # Acceptance goldens are generated output; prettier must not rewrite them.
    settings.global.excludes = ["*-lock.json" "server/acceptance/cases/*/golden/*"];
  };

  scripts =
    {
      start-server.text = ''cd "${repositoryRoot}/server"; npm run start'';
      start-server-docker.text = ''
        cd "${repositoryRoot}"
        ${
          if pkgs.stdenv.hostPlatform.isLinux
          then "build-image"
          # A local build on macOS needs a Linux builder. Use the image that CI publishes from main.
          else "pull-image"
        }
        docker compose -f server/docker-compose.yml up --pull never
      '';
      pull-image.text = ''
        docker pull ghcr.io/ergon/pixelpact:main
        docker tag ghcr.io/ergon/pixelpact:main pixelpact:local
      '';
    }
    // lib.optionalAttrs pkgs.stdenv.hostPlatform.isLinux {
      build-image.text = ''
        cd "${repositoryRoot}"
        # Loading streams all layers again, which takes seconds even when nothing changed.
        expected=$(nix eval --raw .#image.inputsHash)
        loaded=$(docker image inspect --format '{{index .Config.Labels "ch.ergon.pixelpact.inputs-hash"}}' pixelpact:local 2>/dev/null || true)
        if [ "$loaded" = "$expected" ]; then
          echo "pixelpact:local is up to date"
          exit 0
        fi
        image=$(nix build --no-link --print-out-paths .#image)
        "$image" | docker load
      '';
    };
}
