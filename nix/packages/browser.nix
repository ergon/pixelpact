{
  playwright-driver,
  runCommand,
  makeFontsConf,
  writeText,
  fontconfig,
  liberation_ttf,
  liberation-sans-narrow,
  dejavu_fonts,
  freefont_ttf,
  gyre-fonts,
  noto-fonts,
  noto-fonts-cjk-sans,
  noto-fonts-cjk-serif,
  noto-fonts-color-emoji,
  unifont,
  ipafont,
  wqy_zenhei,
  tlwg,
}: let
  browsers = playwright-driver.browsers.override {
    # Pixelpact uses chromium.launch() with its default headless mode.
    withChromiumHeadlessShell = true;
    withChromium = false;
    withFirefox = false;
    withWebkit = false;
    withFfmpeg = false;
  };
  # Playwright validates the host only for a browser that it finds itself. The Nix browser needs
  # no validation, and the variable that skips it prints a warning on each launch.
  chromium = runCommand "chromium-headless-shell" {} ''
    mkdir -p $out/bin
    ln -s ${browsers}/chromium_headless_shell-*/chrome-headless-shell-*/chrome-headless-shell $out/bin/
    test -x $out/bin/chrome-headless-shell
  '';
  fontDirectories = [
    # Common Linux desktop and metric-compatible web fonts.
    liberation_ttf
    liberation-sans-narrow
    dejavu_fonts
    freefont_ttf
    gyre-fonts
    # International scripts, CJK, emoji and fallback glyphs.
    noto-fonts
    noto-fonts-cjk-sans
    noto-fonts-cjk-serif
    noto-fonts-color-emoji
    unifont
    # Japanese, Chinese and Thai fonts of the image.
    ipafont
    wqy_zenhei
    tlwg
  ];
  baseFonts = makeFontsConf {
    # The default includes /etc/fonts/conf.d, which the image does not have, and on a dev machine
    # it adds the host config. Without the generic aliases (serif, Arial, ...) every family
    # falls back to the same font, often a monospace one.
    includes = ["${fontconfig.out}/etc/fonts/conf.d"];
    # Host fonts would make the screenshots depend on the machine.
    impureFontDirectories = [];
    inherit fontDirectories;
  };
  # Without a prebuilt cache, the first browser launch in each new container scans all fonts,
  # which takes about 300 ms. Chromium has its own fontconfig with a different cache format
  # than nixpkgs, so Chromium must build the cache (makeFontsCache does not work).
  fontCache = runCommand "chromium-font-cache" {} ''
    export HOME=$TMPDIR XDG_CACHE_HOME=$TMPDIR/cache FONTCONFIG_FILE=${baseFonts}
    ${chromium}/bin/chrome-headless-shell --no-sandbox --disable-gpu --dump-dom 'data:text/html,<p>x</p>' > /dev/null
    mv $XDG_CACHE_HOME/fontconfig $out
  '';
  fonts = writeText "fonts.conf" ''
    <?xml version="1.0"?>
    <!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd">
    <fontconfig>
      <include>${baseFonts}</include>
      <cachedir>${fontCache}</cachedir>
    </fontconfig>
  '';
in {
  env = {
    # The browser works only with this Playwright version. The tests check the npm version against it.
    PIXELPACT_PLAYWRIGHT_VERSION = playwright-driver.version;
    PIXELPACT_CHROMIUM = "${chromium}/bin/chrome-headless-shell";
    PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD = "1";
    FONTCONFIG_FILE = "${fonts}";
    TZ = "UTC";
    LANG = "C.UTF-8";
  };
}
