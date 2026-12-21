{pkgs}: let
  npmVersion = (builtins.fromJSON (builtins.readFile ../../server/package-lock.json)).packages."node_modules/playwright-core".version;
  driver = pkgs.playwright-driver;
  browsers = driver.browsers.override {
    # Pixelpact uses chromium.launch() with its default headless mode.
    withChromiumHeadlessShell = true;
    withChromium = false;
    withFirefox = false;
    withWebkit = false;
    withFfmpeg = false;
  };
  fonts = pkgs.makeFontsConf {
    fontDirectories = with pkgs; [
      # Common Linux desktop and metric-compatible web fonts.
      liberation_ttf
      dejavu_fonts
      freefont_ttf
      gyre-fonts
      # International scripts, CJK, emoji and fallback glyphs.
      noto-fonts
      noto-fonts-cjk-sans
      noto-fonts-cjk-serif
      noto-fonts-color-emoji
      unifont
    ];
  };
in
  assert pkgs.lib.assertMsg (npmVersion == driver.version) "Playwright npm version (${npmVersion}) must match nixpkgs (${driver.version})"; {
    inherit browsers fonts;
    env = {
      PLAYWRIGHT_BROWSERS_PATH = "${browsers}";
      # Nix supplies patched binaries and their dependencies, not apt packages.
      PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS = "true";
      PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD = "1";
      FONTCONFIG_FILE = "${fonts}";
      TZ = "UTC";
      LANG = "C.UTF-8";
    };
  }
