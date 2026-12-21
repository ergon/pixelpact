{
  pkgs,
  lib,
  config,
  ...
}: let
  cfg = config.playwright;
  inherit (pkgs.stdenv.hostPlatform) isLinux;
  inherit (pkgs.callPackage ./packages/browser.nix {}) env;

  # Node gets the variables also when it runs outside the shell, for example from the IDE.
  nodejs = pkgs.symlinkJoin {
    name = "pixelpact-nodejs";
    paths = [pkgs.nodejs];
    nativeBuildInputs = [pkgs.makeBinaryWrapper];
    postBuild = ''
      rm "$out/bin/node"
      makeWrapper ${lib.getExe pkgs.nodejs} "$out/bin/node" \
        ${lib.escapeShellArgs (lib.concatLists (lib.mapAttrsToList (name: value: ["--set" name value]) env))}
    '';
  };
in {
  options.playwright = {
    enable = lib.mkEnableOption "Node.js with Playwright. On Linux, it uses the browser and fonts of the Docker image";
  };

  config = lib.mkIf cfg.enable {
    # On macOS, Playwright downloads its own browser.
    env = lib.mkIf isLinux env;
    packages = [
      (
        if isLinux
        then nodejs
        else pkgs.nodejs
      )
    ];

    # nixpkgs sets the Playwright version. npm follows it.
    scripts.sync-playwright.text = ''
      cd "${config.git.root.shellVariable}/server"
      npm install --save-exact --no-audit --no-fund "playwright@${pkgs.playwright-driver.version}"
    '';
  };
}
