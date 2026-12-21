{
  pkgs,
  lib,
  config,
  ...
}: let
  repositoryRoot = config.git.root.shellVariable;

  browser = import ./packages/browser.nix {inherit pkgs;};

  node =
    if pkgs.stdenv.hostPlatform.isLinux
    then
      pkgs.symlinkJoin {
        name = "pixelpact-node";
        paths = [pkgs.nodejs];
        nativeBuildInputs = [pkgs.makeBinaryWrapper];

        postBuild = ''
          rm "$out/bin/node"

          makeWrapper ${pkgs.nodejs}/bin/node "$out/bin/node" \
            ${lib.escapeShellArgs (lib.concatLists
            (lib.mapAttrsToList (
                name: value: ["--set" name value]
              )
              browser.env))}
        '';
      }
    else pkgs.nodejs;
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
    programs.prettier.package = pkgs.prettier;
    settings.global.excludes = ["*-lock.json"];
  };

  packages = [node];

  scripts = {
    start-server.text = ''cd "${repositoryRoot}/server"; npm run start'';
    start-server-docker.text = ''
      set -o pipefail
      cd "${repositoryRoot}"
      image=$(nix build --no-link --print-out-paths .#image)
      "$image" | docker load
      docker compose -f server/docker-compose.yml up --pull never
    '';
  };
}
