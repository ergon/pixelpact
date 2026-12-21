{
  lib,
  playwright-driver,
  makeFontsConf,
  liberation_ttf,
  dejavu_fonts,
  freefont_ttf,
  gyre-fonts,
  noto-fonts,
  noto-fonts-cjk-sans,
  noto-fonts-cjk-serif,
  noto-fonts-color-emoji,
  unifont,
}: let
  npmVersion = (lib.importJSON ../../server/package-lock.json).packages."node_modules/playwright-core".version;
  browsers = playwright-driver.browsers.override {
    # Pixelpact uses chromium.launch() with its default headless mode.
    withChromiumHeadlessShell = true;
    withChromium = false;
    withFirefox = false;
    withWebkit = false;
    withFfmpeg = false;
  };
  fonts = makeFontsConf {
    fontDirectories = [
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
  assert lib.assertMsg (npmVersion == playwright-driver.version) "Playwright npm version (${npmVersion}) must match nixpkgs (${playwright-driver.version})"; {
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
