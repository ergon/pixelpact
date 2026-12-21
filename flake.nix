{
  description = "Pixelpact Project Flake";

  inputs = {
    nixpkgs.url = "https://channels.nixos.org/nixos-unstable/nixexprs.tar.zst";

    flake-parts.url = "github:hercules-ci/flake-parts";
    flake-parts.inputs.nixpkgs-lib.follows = "nixpkgs";

    nix-shell-parts.url = "github:ergon/nix-shell-parts";
    nix-shell-parts.inputs.nixpkgs.follows = "nixpkgs";
    nix-shell-parts.inputs.flake-parts.follows = "flake-parts";
  };

  outputs = inputs @ {flake-parts, ...}:
    flake-parts.lib.mkFlake {inherit inputs;} {
      imports = [inputs.nix-shell-parts.flakeModules.default];

      perSystem = {
        config,
        pkgs,
        lib,
        ...
      }: {
        apps.image = {
          type = "app";
          program = "${config.packages.image}";
        };
        packages = lib.optionalAttrs pkgs.stdenv.hostPlatform.isLinux rec {
          image = pkgs.callPackage ./nix/packages/image.nix {
            pixelpact = pkgs.callPackage ./nix/packages/server.nix {};
            playwrightEnv = (pkgs.callPackage ./nix/packages/browser.nix {}).env;
            revision = inputs.self.rev or "dirty";
          };
          image-archive = image.override {archive = true;};
        };

        formatter = config.shells.default.treefmt.build.wrapper;

        shells.default.imports = [./nix/devshell.nix];
      };
    };
}
