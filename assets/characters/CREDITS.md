# Character asset credits

All character assets under this directory are by **Quaternius**, dedicated to the
public domain under **CC0 1.0 Universal** (https://creativecommons.org/publicdomain/zero/1.0/).
Attribution is not legally required; this file records provenance.

## Universal Base Characters (Standard)
- Source: https://quaternius.itch.io/universal-base-characters
- Downloaded 2026-12-06 from the official itch.io page (free Standard tier).
- Source archive sha256: fdbf1804c90dfc1ea03e992bff7da2dfd1a79318e13270a660180f9308455f40
- License text: `LICENSE.txt` (this directory)
- Vendored as glTF 2.0 ("Godot - UE" export): male/female full-body meshes,
  8 "rigged to head bone" hairstyles, shared textures under `textures/`.
- Modifications: texture URIs repointed into `textures/`; broken `_png`-suffixed
  image references normalized; `T_Superhero_Male_Ligh.png` renamed to
  `T_Superhero_Male_Light.png`. Light/Dark base-color textures are both kept for
  runtime skin-tone selection.

## Universal Animation Library (Standard)
- Source: https://quaternius.itch.io/universal-animation-library
- Downloaded 2026-12-06 from the official itch.io page (free Standard tier).
- Source archive sha256: cc73fc4e495b82958207316596317a3f40b9fa38065bde1027937452da537724
- Vendored: `animations/UAL1_Standard.glb` — 43 animation clips, root motion
  disabled (the `_RM` root-motion variant and FBX exports were not vendored).
- The animation rig's 65 joints are identical to the base characters' skeleton,
  so clips play directly on the vendored meshes without retargeting.
