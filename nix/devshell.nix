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

  scripts = {
    start-server.text = ''cd "${repositoryRoot}/server"; npm run start'';
    start-server-docker.text = ''
      cd "${repositoryRoot}"
      ${
        if pkgs.stdenv.hostPlatform.isLinux
        then ''
          image=$(nix build --no-link --print-out-paths .#image)
          "$image" | docker load
        ''
        # A local build on macOS needs a Linux builder. Use the image that CI publishes from main.
        else ''
          docker pull ghcr.io/ergon/pixelpact:main
          docker tag ghcr.io/ergon/pixelpact:main pixelpact:local
        ''
      }
      docker compose -f server/docker-compose.yml up --pull never
    '';
  };
}
