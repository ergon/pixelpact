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
        packages = lib.optionalAttrs pkgs.stdenv.hostPlatform.isLinux (let
          pixelpact = import ./nix/packages/server.nix {inherit pkgs;};
          browser = import ./nix/packages/browser.nix {inherit pkgs;};
        in {
          inherit pixelpact;
          image = import ./nix/packages/image.nix {
            inherit pkgs pixelpact browser;
            revision = inputs.self.rev or "dirty";
          };
        });

        formatter = config.shells.default.treefmt.build.wrapper;

        shells.default.imports = [./nix/devshell.nix];
      };
    };
}
