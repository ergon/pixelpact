{
  pkgs,
  lib,
  config,
  ...
}: let
  cfg = config.playwright;
  browser = import ./packages/browser.nix {inherit pkgs;};
in {
  options.playwright.enable = lib.mkEnableOption "the pinned Playwright browser on Linux";

  # Linux development and CI use the same browser and fonts as the container.
  # On macOS, Playwright's native browser download remains supported.
  config = lib.mkIf (cfg.enable && pkgs.stdenv.hostPlatform.isLinux) {
    shellHook = lib.concatStringsSep "\n" (lib.mapAttrsToList (name: value: "export ${name}=${lib.escapeShellArg value}") browser.env);
  };
}
