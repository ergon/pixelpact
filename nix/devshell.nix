{
  pkgs,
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
    programs.prettier.package = pkgs.prettier;
    settings.global.excludes = ["*-lock.json"];
  };

  packages = [pkgs.nodejs];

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
