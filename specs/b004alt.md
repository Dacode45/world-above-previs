# Studio spec: B004 First emergence, Alternate A (head house, lines on the move) (`b004alt`)

Status: Alternate A from the end of design/sections/b004-first-emergence.md (2026-12-01). Same route as b004, plus a head house over the hatch; L1-L2 on the overlook, L3-L5 on the walk to the relay bridge. Units: metres, Y up. Same world as B002 and B003: shaft axis at (-5, 5), shaft top (roof) y 28.9. Starts where B003 ends, on the hatch deck (y 24.9). Perfect run: 31.33 s.
Checker: **0 errors, 0 warnings**. Numbers from `calibration.json` (CALIBRATION.md as of 2026-11-30 (03B repeat pass)).

## Traversal sentence

`Run F → Jump F → Catch F → Climb F [cam:exterior] → Dismount F → Mantle F [cam:exterior] → Run F [cam:follow] → Run R90 → Jump F → Rotate R90 → Transfer F [cam:exterior] → Rotate L90 → Transfer F → Rotate L90 → Dismount F [cam:follow] → Walk L90 → Pipe F → Walk F [cam:vista] → Walk R90 → Wait F → Walk L90 [cam:follow] → Walk R90`

## Beats

| Beat | Name | Chapter | Starts (s) |
| --- | --- | --- | --- |
| B004.1 | Rise into light | First emergence | 0.00 |
| B004.2 | Pipes over the sky | First emergence | 2.80 |
| B004.3 | Stillness | First emergence | 11.98 |
| B004.4 | The goal and the slip | First emergence | 22.38 |

## Geometry

Box: centre and full size. Yaw turns about +Y; pitch then tilts the long (local Z) axis down. Shell: open cylinder wall, base centre. Pipe: axis from A to B.

| ID | Name | Type | Position | Size / shape | Rotation | Top Y | Tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| S_shell | Intake shaft (top lowered to the hatch roof, y 28.9) (B003) | shell | (-5.00, -20.00, 5.00) | r 23, h 48.9 |  | 28.90 | stone |
| S_floor | Shaft floor (far below) (B002) | box | (-5.00, -20.50, 5.00) | (46.00, 1.00, 46.00) |  | -20.00 | stone |
| S_start | Start deck (CP1) (B002) | box | (-1.72, 11.50, 4.94) | (3.00, 1.00, 9.70) |  | 12.00 | stone |
| S_turbine | Turbine housing (face 1 west, 90 deg outside corner, face 2 north) (B002) | box | (0.08, 12.50, 13.84) | (2.70, 7.00, 6.90) |  | 16.00 | stone |
| S_ledgeA | Corner landing ledge (CP2) (B002) | box | (4.46, 9.50, 18.20) | (4.92, 1.00, 4.00) |  | 10.00 | stone |
| S_scramble | Scramble wall (5.5 m, not mantle-able) (B002) | box | (7.22, 12.75, 18.20) | (0.60, 5.50, 4.00) |  | 15.50 | stone |
| S_back | Back-jump deck (4.5 x 4 m) (B002) | box | (0.32, 16.80, 17.74) | (4.50, 1.00, 4.00) |  | 17.30 | stone |
| W_backEast | Mantle face of S_back (wall kind, no collider) (B002) | box | (2.52, 16.80, 17.74) | (0.10, 1.00, 4.00) |  | 17.30 | decor |
| S_land | Hard-landing deck (CP3) (B002) | box | (-12.50, 8.30, 18.05) | (13.00, 1.00, 4.90) |  | 8.80 | stone |
| S_chute | Chute (16 m, 6 m drop) (B002) | box | (-16.74, 5.48, 8.32) | (3.00, 0.60, 16.40) | yaw 0°, pitch -22.02° | 5.80 | stone |
| S_chuteL | Chute side wall (B002) | box | (-15.14, 6.07, 8.32) | (0.20, 0.50, 16.40) | yaw 0°, pitch -22.02° | 6.34 | stone |
| S_chuteR | Chute side wall (B002) | box | (-18.34, 6.07, 8.32) | (0.20, 0.50, 16.40) | yaw 0°, pitch -22.02° | 6.34 | stone |
| S_pad | Launch landing pad (B002) | box | (-17.30, 2.30, -7.55) | (4.40, 1.00, 6.90) |  | 2.80 | stone |
| S_cable | Vertical cable (8.6 m) (B002) | pipe | A (-14.10, 2.00, -9.05) | B (-14.10, 10.60, -9.05), r 0.35 |  | 10.95 | pipe |
| S_top | Top ledge (B002) | box | (-10.05, 10.75, -9.00) | (5.10, 1.50, 5.00) |  | 11.50 | stone |
| W_topWest | Mantle face of S_top (wall kind, no collider) (B002) | box | (-12.55, 10.75, -9.00) | (0.10, 1.50, 5.00) |  | 11.50 | decor |
| S_pipeShear | Sheared pipe (brittle fixture) (B002) | pipe | A (1.68, 14.50, 11.09) | B (1.68, 14.50, 14.79), r 0.25 |  | 14.75 | decor |
| S_flake | Flaking housing panel (B002) | box | (-0.72, 15.60, 16.39) | (1.10, 0.80, 1.60) | yaw 12°, pitch 0° | 16.00 | decor |
| G0 | Gantry approach deck (joins S_top) (B003) | box | (-7.90, 10.75, -4.40) | (3.00, 1.50, 4.20) |  | 11.50 | stone |
| W1 | Gantry wall W1 (box, wall-run face west of the line) (B003) | box | (-8.60, 12.25, 3.45) | (0.50, 6.50, 8.50) |  | 15.50 | stone |
| W1_patch | Welded patch plate on W1 (B003) | box | (-8.90, 12.25, 2.80) | (0.10, 1.50, 1.60) |  | 13.00 | decor |
| C1 | Catwalk C1 (B003) | box | (1.75, 13.05, 7.45) | (4.50, 0.50, 5.10) |  | 13.30 | stone |
| C1_grate | Chimney floor grate (CP2); the plate breaks through it (B003) | box | (6.50, 13.05, 7.45) | (5.00, 0.50, 5.10) |  | 13.30 | grate |
| Ch_A | Chimney wall A (north) (B003) | box | (6.50, 20.90, 9.19) | (5.00, 15.20, 0.50) |  | 28.50 | stone |
| Ch_B_low | Chimney wall B (south), below the exit gap (B003) | box | (6.50, 17.85, 5.69) | (5.00, 9.10, 0.50) |  | 22.40 | stone |
| Ch_B_high | Chimney wall B, above the exit gap (B003) | box | (6.50, 27.35, 5.69) | (5.00, 2.30, 0.50) |  | 28.50 | stone |
| Ch_B_west | Chimney wall B, west of the exit gap (B003) | box | (4.50, 24.30, 5.69) | (1.00, 3.80, 0.50) |  | 26.20 | stone |
| Ch_B_east | Chimney wall B, east of the exit gap (B003) | box | (8.45, 24.30, 5.69) | (1.10, 3.80, 0.50) |  | 26.20 | stone |
| Ch_roof | Chimney ceiling (dark) (B003) | box | (6.50, 28.80, 7.44) | (5.00, 0.60, 4.00) |  | 29.10 | dark |
| L_gapTop | Exit gap light (top) (B003) | box | (6.45, 26.15, 5.69) | (2.90, 0.10, 0.58) |  | 26.20 | lamp |
| L_gapSill | Exit gap light (sill) (B003) | box | (6.45, 22.45, 5.69) | (2.90, 0.10, 0.58) |  | 22.50 | lamp |
| R1 | Exit ledge R1 (CP3, exhale) (B003) | box | (2.80, 21.00, -3.20) | (10.40, 1.00, 8.00) |  | 21.50 | stone |
| W2 | Hatch wall W2 (B003) | box | (-6.80, 22.25, -4.87) | (7.00, 5.50, 0.50) |  | 25.00 | stone |
| D_hatch | Hatch deck (B003 end, B004 start) | box | (-8.80, 24.40, -10.09) | (3.60, 1.00, 4.23) |  | 24.90 | stone |
| W_hatchN | Mantle face of D_hatch (wall kind, no collider) (B003) | box | (-8.80, 24.40, -8.03) | (3.60, 1.00, 0.10) |  | 24.90 | decor |
| H_roofN | Roof slab north of the hatch (B003) | box | (-9.50, 28.60, -9.95) | (9.00, 0.60, 1.90) |  | 28.90 | stone |
| H_roofS | Roof slab south of the hatch (runs over the shaft rim) (B003) | box | (-9.50, 28.60, -17.08) | (9.00, 0.60, 4.85) |  | 28.90 | stone |
| W_roofSN | Mantle face of H_roofS (wall kind, no collider) (B003) | box | (-9.55, 28.60, -14.70) | (1.90, 0.60, 0.10) |  | 28.90 | decor |
| H_roofW | Roof slab west of the hatch (B003) | box | (-12.25, 28.60, -12.78) | (3.50, 0.60, 3.75) |  | 28.90 | stone |
| H_roofE | Roof slab east of the hatch (B003) | box | (-6.80, 28.60, -12.78) | (3.60, 0.60, 3.75) |  | 28.90 | stone |
| L_seams | Daylight through the hatch seams (B003) | box | (-9.55, 28.35, -11.97) | (1.90, 0.06, 2.15) |  | 28.38 | lamp |
| H_pipe | Hatch climb pipe (B004) | pipe | A (-9.56, 23.00, -13.10) | B (-9.56, 27.90, -13.10), r 0.35 |  | 28.25 | pipe |
| H_lidOpen | Hatch lid (open) | box | (-9.55, 29.88, -10.75) | (1.70, 1.95, 0.30) |  | 30.85 | decor |
| HH_N | Head house north wall (Alternate A) | box | (-9.50, 30.45, -9.20) | (5.80, 3.10, 0.40) |  | 32.00 | stone |
| HH_W | Head house west wall | box | (-12.20, 30.45, -12.35) | (0.40, 3.10, 6.70) |  | 32.00 | stone |
| HH_E | Head house east wall | box | (-6.80, 30.45, -12.35) | (0.40, 3.10, 6.70) |  | 32.00 | stone |
| HH_roof | Head house roof (open side faces south, toward the exterior ledge) | box | (-9.50, 32.20, -12.35) | (5.80, 0.40, 6.70) |  | 32.40 | stone |
| E1 | Exterior ledge E1 (outside the shaft tower) | box | (0.80, 28.60, -19.30) | (11.60, 0.60, 2.00) |  | 28.90 | stone |
| P1 | Pipe P1 | pipe | A (8.64, 27.50, -18.80) | B (8.64, 32.50, -18.80), r 0.35 |  | 32.85 | pipe |
| P2 | Pipe P2 (the line turns 90 deg here) | pipe | A (8.64, 27.80, -23.20) | B (8.64, 32.80, -23.20), r 0.35 |  | 33.15 | pipe |
| P3 | Pipe P3 | pipe | A (13.04, 28.10, -23.20) | B (13.04, 33.10, -23.20), r 0.35 |  | 33.45 | pipe |
| R_deck | Roof deck (CP2) | box | (13.50, 29.40, -17.00) | (7.00, 1.00, 6.00) |  | 29.90 | stone |
| H1 | Horizontal pipe H1 (pipe walk) | pipe | A (16.80, 29.55, -17.72) | B (23.20, 29.55, -17.72), r 0.35 |  | 29.90 | pipe |
| SD | Safe deck 2 m under H1 (until the pipe walk is measured) | box | (20.00, 27.65, -17.70) | (6.00, 0.50, 4.00) |  | 27.90 | stone |
| O | Overlook (CP3), north edge | box | (28.50, 29.40, -17.00) | (11.00, 1.00, 10.00) |  | 29.90 | stone |
| B5_bridge | Relay bridge deck, open air (widened) (B005) | box | (32.00, 29.70, -7.50) | (6.10, 0.40, 9.00) |  | 29.90 | stone |
| B5_doorS | Hall door frame (open) (B005) | box | (32.00, 34.10, -3.00) | (6.10, 0.60, 0.40) |  | 34.40 | stone |
| B5_F1 | Hall floor grates (B005) | box | (32.00, 29.70, 7.00) | (5.50, 0.40, 20.00) |  | 29.90 | grate |
| B5_F2 | Hall floor grates (CP1 landing side) (B005) | box | (32.00, 29.70, 25.00) | (5.50, 0.40, 10.00) |  | 29.90 | grate |
| B5_F3 | Hall floor under the debris heap (B005) | box | (31.40, 29.70, 34.00) | (4.30, 0.40, 8.00) |  | 29.90 | grate |
| B5_F4 | Hall floor grates, stress zone (over the cistern roof) (B005) | box | (32.00, 29.70, 44.25) | (5.50, 0.40, 12.50) |  | 29.90 | grate |
| B5_panel | Collapse panel (drops 0.15 s after trigger B, tilts into the chute) (B005) | box | (32.00, 29.70, 56.75) | (5.50, 0.40, 12.50) |  | 29.90 | collapse |
| B5_doorN | Far hall door (shut, dark) and the wall under it; the chute exits below (B005) | box | (32.00, 29.44, 63.20) | (5.50, 8.92, 0.40) |  | 33.90 | dark |
| B5_glassR1 | Glass wall, right (B005) | box | (29.10, 31.90, 13.50) | (0.30, 4.00, 33.00) |  | 33.90 | glass |
| B5_glassL1 | Glass wall, left (B005) | box | (34.90, 31.90, 13.50) | (0.30, 4.00, 33.00) |  | 33.90 | glass |
| B5_glassLrun | Glass wall, left: wall-run face past the heap (8 m) (B005) | box | (34.90, 31.90, 34.00) | (0.30, 4.00, 8.00) |  | 33.90 | glass |
| B5_glassR2 | Glass wall, right (B005) | box | (29.10, 31.90, 34.00) | (0.30, 4.00, 8.00) |  | 33.90 | glass |
| B5_glassL3 | Glass wall, left (stress zone) (B005) | box | (34.90, 31.90, 50.50) | (0.30, 4.00, 25.00) |  | 33.90 | glass |
| B5_glassR3 | Glass wall, right (stress zone) (B005) | box | (29.10, 31.90, 50.50) | (0.30, 4.00, 25.00) |  | 33.90 | glass |
| B5_beam | Fallen beam (underside 1.2 m, 1.5 m deep): slide under (B005) | box | (32.00, 31.35, 8.25) | (5.50, 0.50, 1.50) |  | 31.60 | stone |
| B5_heap | Debris heap: dead relay terminals and cable spools (2.8 m, above mantle reach) (B005) | box | (31.40, 31.30, 34.00) | (4.30, 2.80, 8.00) |  | 32.70 | stone |
| B5_dust | Dust shaking from the roof beams (trigger A) (B005) | box | (32.00, 33.50, 45.00) | (5.00, 0.60, 3.00) |  | 33.80 | decor |
| B5_cistern | Cistern building under the hall end (B005) | box | (32.00, 22.75, 42.55) | (20.00, 12.70, 9.10) |  | 29.10 | stone |
| B5_brace1 | Cross-bracing under the hall (cracked) (B005) | box | (32.00, 27.70, 18.50) | (0.40, 0.40, 9.00) | yaw 0°, pitch 25° | 27.92 | decor |
| B5_brace2 | Cross-bracing under the hall (B005) | box | (32.00, 27.70, 18.50) | (0.40, 0.40, 9.00) | yaw 0°, pitch -25° | 27.92 | decor |
| B5_patch1 | Crude welded patch (B005) | box | (30.60, 29.30, 18.20) | (1.40, 0.15, 1.20) |  | 29.38 | decor |
| B5_patch2 | Crude welded patch (B005) | box | (33.30, 29.30, 19.20) | (1.00, 0.15, 0.90) |  | 29.38 | decor |
| B5_crack | Stress crack in the bracing (B005) | box | (32.00, 28.30, 18.90) | (3.20, 0.06, 0.12) |  | 28.33 | decor |
| B5_roof1 | Roof beam (B005) | box | (32.00, 34.10, 1.00) | (6.10, 0.40, 0.40) |  | 34.30 | stone |
| B5_roof5 | Roof beam (B005) | box | (32.00, 34.10, 5.00) | (6.10, 0.40, 0.40) |  | 34.30 | stone |
| B5_roof9 | Roof beam (B005) | box | (32.00, 34.10, 9.00) | (6.10, 0.40, 0.40) |  | 34.30 | stone |
| B5_roof13 | Roof beam (B005) | box | (32.00, 34.10, 13.00) | (6.10, 0.40, 0.40) |  | 34.30 | stone |
| B5_roof17 | Roof beam (B005) | box | (32.00, 34.10, 17.00) | (6.10, 0.40, 0.40) |  | 34.30 | stone |
| B5_roof21 | Roof beam (B005) | box | (32.00, 34.10, 21.00) | (6.10, 0.40, 0.40) |  | 34.30 | stone |
| B5_roof25 | Roof beam (B005) | box | (32.00, 34.10, 25.00) | (6.10, 0.40, 0.40) |  | 34.30 | stone |
| B5_roof29 | Roof beam (B005) | box | (32.00, 34.10, 29.00) | (6.10, 0.40, 0.40) |  | 34.30 | stone |
| B5_roof33 | Roof beam (B005) | box | (32.00, 34.10, 33.00) | (6.10, 0.40, 0.40) |  | 34.30 | stone |
| B5_roof37 | Roof beam (B005) | box | (32.00, 34.10, 37.00) | (6.10, 0.40, 0.40) |  | 34.30 | stone |
| B5_roof41 | Roof beam (B005) | box | (32.00, 34.10, 41.00) | (6.10, 0.40, 0.40) |  | 34.30 | stone |
| B5_roof45 | Roof beam (B005) | box | (32.00, 34.10, 45.00) | (6.10, 0.40, 0.40) |  | 34.30 | stone |
| B5_roof49 | Roof beam (B005) | box | (32.00, 34.10, 49.00) | (6.10, 0.40, 0.40) |  | 34.30 | stone |
| B5_roof53 | Roof beam (B005) | box | (32.00, 34.10, 53.00) | (6.10, 0.40, 0.40) |  | 34.30 | stone |
| B5_roof57 | Roof beam (B005) | box | (32.00, 34.10, 57.00) | (6.10, 0.40, 0.40) |  | 34.30 | stone |
| B5_roof61 | Roof beam (B005) | box | (32.00, 34.10, 61.00) | (6.10, 0.40, 0.40) |  | 34.30 | stone |
| B6_chute | Chute: the collapse panel at rest, tilted 30 deg (B006) | box | (32.00, 26.12, 56.65) | (5.50, 0.40, 14.43) | yaw 0°, pitch 30° | 26.35 | collapse |
| B6_chuteL | Chute side wall, left (B006) | box | (34.90, 25.84, 56.75) | (0.30, 7.32, 12.50) |  | 29.50 | stone |
| B6_chuteR | Chute side wall, right (B006) | box | (29.10, 25.84, 56.75) | (0.30, 7.32, 12.50) |  | 29.50 | stone |
| B6_floor | Chamber floor (B006) | box | (32.00, 15.90, 62.25) | (20.00, 1.00, 29.50) |  | 16.40 | dark |
| B6_pile | Insulation pile, soft (CP1) (B006) | box | (32.30, 17.20, 67.00) | (10.00, 1.60, 14.00) |  | 18.00 | stone |
| B6_wallW | Chamber wall west, oil-stained steel (B006) | box | (21.80, 22.95, 62.25) | (0.40, 13.10, 29.50) |  | 29.50 | slick |
| B6_wallE | Chamber wall east, oil-stained steel (B006) | box | (42.20, 22.95, 58.00) | (0.40, 13.10, 21.00) |  | 29.50 | slick |
| B6_wallEN | Chamber wall east, north of the shutter (B006) | box | (42.20, 22.95, 74.25) | (0.40, 13.10, 5.50) |  | 29.50 | slick |
| B6_shaftL | Drop shaft wall, left: the chute side walls continue down to 2 m above the pile (B006) | box | (34.90, 24.65, 67.00) | (0.30, 8.90, 8.00) |  | 29.10 | slick |
| B6_shaftR | Drop shaft wall, right (B006) | box | (29.10, 24.65, 67.00) | (0.30, 8.90, 8.00) |  | 29.10 | slick |
| B6_shaftS | Drop shaft wall under the chute exit (B006) | box | (32.00, 21.25, 62.85) | (6.10, 2.10, 0.30) |  | 22.30 | slick |
| B6_shaftN | Drop shaft wall, far end (B006) | box | (32.00, 24.65, 71.15) | (6.10, 8.90, 0.30) |  | 29.10 | slick |
| B6_wallS | Chamber wall south (B006) | box | (32.00, 22.95, 47.30) | (20.80, 13.10, 0.40) |  | 29.50 | slick |
| B6_wallN | Chamber wall north (B006) | box | (32.00, 22.95, 77.20) | (20.80, 13.10, 0.40) |  | 29.50 | slick |
| B6_shutter | Jammed shutter, 1.2 m gap under it (B006 exit to B007) | box | (42.20, 23.55, 70.00) | (0.40, 11.90, 3.00) |  | 29.50 | slick |
| B6_conduit | Hanging conduit (tears loose after 0.8 s) (B006) | pipe | A (32.66, 20.60, 64.20) | B (32.66, 23.60, 64.20), r 0.12 |  | 23.72 | pipe |
| B6_lift | Service lift door (B006) | box | (41.85, 18.40, 53.50) | (0.30, 4.00, 3.00) |  | 20.40 | slick |
| B6_ibeam | I-beam welded across the lift door (B006) | box | (41.60, 18.40, 53.50) | (0.30, 0.45, 4.20) |  | 18.63 | decor |
| B6_mach1 | Humming machinery (B006) | box | (25.50, 17.60, 51.50) | (3.00, 2.40, 4.00) |  | 18.80 | stone |
| B6_mach2 | Humming machinery (B006) | box | (25.00, 17.90, 74.50) | (3.00, 3.00, 3.00) |  | 19.40 | stone |
| B6_shreds | Shredded insulation (B006) | box | (24.50, 16.55, 58.50) | (3.00, 0.30, 2.00) |  | 16.70 | decor |
| B6_ceilW | Cistern roof (chamber ceiling), west (B006) | box | (25.60, 29.30, 62.25) | (7.30, 0.40, 29.50) |  | 29.50 | dark |
| B6_ceilE | Cistern roof (chamber ceiling), east (B006) | box | (38.40, 29.30, 62.25) | (7.30, 0.40, 29.50) |  | 29.50 | dark |
| B6_ceilN | Cistern roof north of the breach, under the shut door (B006) | box | (32.00, 29.50, 70.00) | (5.50, 0.80, 14.00) |  | 29.90 | dark |
| X_spire | Far white spire (north, ~800 m) | box | (25.00, 127.00, 805.00) | (26.00, 266.00, 30.00) |  | 260.00 | distant |
| X_viaduct1 | Viaduct (cool steel) | box | (-20.00, 17.00, 254.00) | (280.00, 6.00, 8.00) |  | 20.00 | distant |
| X_viaduct2 | Viaduct (cool steel) | box | (180.00, 32.50, 423.50) | (240.00, 5.00, 7.00) |  | 35.00 | distant |
| X_tower1 | Cooling tower | shell | (170.00, -6.00, 330.00) | r 28, h 90 |  | 84.00 | distant |
| X_tower2 | Cooling tower | shell | (-190.00, -6.00, 470.00) | r 34, h 110 |  | 104.00 | distant |

## Route (the perfect run)

| # | Beat | Verb | Dir | Start (s) | Time (s) | From | To | Speed in → out (m/s) | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | B004.1 | RUN | F | 0.00 | 0.33 | (-9.56, 24.90, -9.37) | (-9.56, 24.90, -11.40) | 2.0 → 8.6 |  |
| 1 | B004.1 | JUMP | F | 0.33 | 0.12 | (-9.56, 24.90, -11.40) | (-9.56, 25.27, -12.40) | 8.6 → 8.6 | gap 1 m |
| 2 | B004.1 | CATCH | F | 0.44 | 0.50 | (-9.56, 25.27, -12.40) | (-9.56, 25.27, -14.10) | 8.6 → 0.0 | pipe H_pipe |
| 3 | B004.1 | CLIMB | F | 0.94 | 0.63 | (-9.56, 25.27, -14.10) | (-9.56, 26.90, -14.10) | 0.0 → 0.0 | pipe H_pipe |
| 4 | B004.1 | DISMOUNT | F | 1.57 | 0.03 | (-9.56, 26.90, -14.10) | (-9.56, 26.97, -14.30) | 0.0 → 6.5 | gap 0.2 m |
| 5 | B004.1 | MANTLE | F | 1.60 | 1.20 | (-9.56, 26.97, -14.30) | (-9.56, 28.90, -15.10) | 6.5 → 4.5 | ledge H_roofS; mantle 1.93 m (high) |
| 6 | B004.2 | RUN | F | 2.80 | 0.46 | (-9.56, 28.90, -15.10) | (-9.56, 28.90, -18.80) | 4.5 → 9.6 |  |
| 7 | B004.2 | RUN | R90 | 3.27 | 1.54 | (-9.56, 28.90, -18.80) | (5.94, 28.90, -18.80) | 9.6 → 10.1 |  |
| 8 | B004.2 | JUMP | F | 4.81 | 0.20 | (5.94, 28.90, -18.80) | (7.94, 29.47, -18.80) | 10.1 → 10.1 | gap 2 m |
| 9 | B004.2 | ROTATE | R90 | 5.01 | 0.22 | (7.94, 29.47, -18.80) | (8.64, 29.47, -19.50) | 10.1 → 0.0 | pipe P1 |
| 10 | B004.2 | TRANSFER | F | 5.23 | 0.46 | (8.64, 29.47, -19.50) | (8.64, 29.79, -22.50) | 0.0 → 6.5 | gap 3 m; pipe P2 |
| 11 | B004.2 | ROTATE | L90 | 5.69 | 0.22 | (8.64, 29.79, -22.50) | (9.34, 29.79, -23.20) | 6.5 → 0.0 | pipe P2 |
| 12 | B004.2 | TRANSFER | F | 5.91 | 0.46 | (9.34, 29.79, -23.20) | (12.34, 30.10, -23.20) | 0.0 → 6.5 | gap 3 m; pipe P3 |
| 13 | B004.2 | ROTATE | L90 | 6.37 | 0.22 | (12.34, 30.10, -23.20) | (13.04, 30.10, -22.50) | 6.5 → 0.0 | pipe P3 |
| 14 | B004.2 | DISMOUNT | F | 6.59 | 0.74 | (13.04, 30.10, -22.50) | (13.04, 29.90, -17.72) | 0.0 → 6.5 | land R_deck |
| 15 | B004.2 | WALK | L90 | 7.33 | 1.46 | (13.04, 29.90, -17.72) | (16.84, 29.90, -17.72) | 6.5 → 2.0 |  |
| 16 | B004.2 | PIPE | F | 8.79 | 3.20 | (16.84, 29.90, -17.72) | (23.24, 29.90, -17.72) | 2.0 → 2.0 | pipe H1 |
| 17 | B004.3 | WALK | F | 11.98 | 1.00 | (23.24, 29.90, -17.72) | (25.24, 29.90, -17.72) | 2.0 → 2.0 |  |
| 18 | B004.3 | WALK | R90 | 12.98 | 2.00 | (25.24, 29.90, -17.72) | (25.24, 29.90, -13.72) | 2.0 → 2.0 |  |
| 19 | B004.3 | WAIT | F | 14.98 | 7.40 | (25.24, 29.90, -13.72) | (25.24, 29.90, -13.72) | 2.0 → 0.0 |  |
| 20 | B004.4 | WALK | L90 | 22.38 | 3.45 | (25.24, 29.90, -13.72) | (31.74, 29.90, -13.72) | 0.0 → 2.0 |  |
| 21 | B004.4 | WALK | R90 | 25.83 | 5.50 | (31.74, 29.90, -13.72) | (31.74, 29.90, -2.72) | 2.0 → 2.0 |  |

## Mechanics used (from calibration.json)

| Value | Number | Status | Source |
| --- | --- | --- | --- |
| run.topSpeed | 10.1 m/s | measured | 03B run 0->90%: peak 10.1 |
| run.accelTime90 | 0.45 s | measured | 03B accel 0.45 s 0->90% |
| run.walkSpeed | 2 m/s | provisional | not measured |
| air.jumpHeight | 0.91 m | measured | 03B ordinary jump 0.91 m every time |
| air.jumpAirtime | 1.02 s | measured | 03B 1.02 s air; distances 3.36/5.49/9.73 m at 3.3/5.4/9.6 m/s agree |
| air.gravity | 7 m/s2 | derived | 8*jumpHeight/airtime^2. Hard-landing row (8 m drop, -11.9 m/s) implies ~8.9: falls of many metres run ~10% slow |
| air.ctlGravity | 7 m/s2 | provisional | controller air (wall jump, scramble, pipe release). Code: gravity 9.81 (ParkourController.ts:156, space.csn defaults). Measured P02 scramble peaks and the chamber chain fit 7. Not settled: 010c T-27 measures it |
| air.speedHeld | 1 x | measured | 03B horizontal speed held 100% with a touch joystick |
| mantle.maxLedge | 2.3 m | provisional | planner 2026-12-02: Studio 036i sets CLIMB_SCRAMBLE_REACH back to 2.3 m (wall-continues 2.9 m); in code at 4fdd0f2 (bugs/4fdd0f2.md), not measured. 809d1ab had 3.8 |
| mantle.vaultMax | 1 m | measured | 036g: ledge 0.5-1.0 m over the feet is a waist-high vault |
| mantle.chestMax | 1.6 m | measured | 036g: ledge 1.0-1.6 m is chest-high (no scramble); higher is a high mantle. 036i (4fdd0f2 CLIMB_HIGH_H): a grounded run with no Jump climbs only up to here |
| mantle.vaultTime | 0.35 s | measured | measured 036g at 809d1ab (T-33/T-33b/T-33c x5, phases within 0.01 s); 036h keeps the phase times |
| mantle.catchBelow | 1.7 m | measured | 036g: high mantle scrambles the feet up to ledge top - 1.7 m, then catches |
| mantle.scrambleMin | 0.3 s | measured | 036g: scramble 0.30 s at rise <= 0.5 m, linear to 0.45 s at >= 1.5 m, ease-out. measured 036g at 809d1ab (T-33/T-33b/T-33c x5, phases within 0.01 s); 036h keeps the phase times |
| mantle.scrambleMax | 0.45 s | provisional | 036g configured; only the 0.30 s end measured (T-33 rise 1.3 m gave 0.303 s: check) |
| mantle.highCatch | 0.15 s | measured | measured 036g at 809d1ab (T-33/T-33b/T-33c x5, phases within 0.01 s); 036h keeps the phase times |
| mantle.highDip | 0.06 m | measured | 036g T-33 dip 0.059-0.060 m |
| mantle.highPull | 0.45 s | measured | measured 036g at 809d1ab (T-33/T-33b/T-33c x5, phases within 0.01 s); 036h keeps the phase times |
| mantle.highStep | 0.3 s | measured | 036g 0.312 s (target 0.30) |
| mantle.chestCatch | 0.1 s | measured | measured 036g at 809d1ab (T-33/T-33b/T-33c x5, phases within 0.01 s); 036h keeps the phase times |
| mantle.chestDip | 0.04 m | provisional | 036g asks 0.03-0.05 m; measured no dip (bug, 036h fixes it) |
| mantle.chestPull | 0.35 s | measured | measured 036g at 809d1ab (T-33/T-33b/T-33c x5, phases within 0.01 s); 036h keeps the phase times |
| mantle.chestStep | 0.25 s | measured | measured 036g at 809d1ab (T-33/T-33b/T-33c x5, phases within 0.01 s); 036h keeps the phase times |
| mantle.exitRatio | 0.7  | provisional | 036g configured exit = 0.7 x entry (036i: entry = horizontal speed on the climb start frame, the catch; provisional until 036i is verified); measured 0.85 (bug, 036h fixes it) |
| mantle.vaultExit | 0.85  | provisional | 036g configured 0.85 x entry; measured 0.99-1.00 (not applied yet) |
| mantle.exitMin | 2 m/s | provisional | 036g configured minimum exit speed |
| mantle.overDist | 0.8 m | provisional | not measured |
| pipe.climbSpeed | 2.6 m/s | configured | pipeClimbSpeed 2.6 (ParkourController.ts:172), not measured |
| pipe.hangRadius | 1 m | configured | pipe radius 0.35 + pipeOffset 0.35 + capsule 0.3, axis to body centre (ParkourController.ts:171,1176) |
| pipe.catchTime | 0.5 s | configured | PIPE_CATCH_TIME: the grab swings the body round the pipe to the far side from the approach (ParkourController.ts:120,1171-1197) |
| pipe.quarterTurn | 0.22 s | measured | 03B flick 0.22 s per quarter turn |
| pipe.releaseOut | 6.5 m/s | measured | configured 6.5 out |
| pipe.releaseUp | 2.3 m/s | derived | configured 5.5, but measured transfer 5.5 m with -0.55 m height change needs 2.3 at gravity 7 |
| pipe.topGap | 1 m | configured | ParkourController.ts:1247 (mirror 264befd): the climb stops with the feet 1.0 m under the pipe top; there is no mantle from a pipe (010c) |
| pipe.grabReach | 1 m | measured | grabbed at 0.88-0.97 m gap, reach 1.0 |
| pipe.transferReach | 5.34 m | measured | P02 pipe transfer 5.34 m, 5/5, stick released (03A: 0/2 with the stick held up) |
| pipe.radius | 0.35 m | provisional | visual |

## Checkpoints

| ID | Beat | Position | Facing yaw (°) | Time (s) |
| --- | --- | --- | --- | --- |
| CP1 | B004.2 | (-9.56, 28.90, -15.10) | 180 | 2.80 |
| CP2 | B004.2 | (13.04, 29.90, -17.72) | 0 | 7.33 |
| CP3 | B004.3 | (23.24, 29.90, -17.72) | 90 | 11.98 |

## Camera regions

Trigger volume = the player path during the region, padded 1.5 m.

| From (s) | To (s) | Rig | Settings | Trigger volume |
| --- | --- | --- | --- | --- |
| 0.00 | 0.94 | follow | defaults (arm 5 m, pitch 15°, FOV 60°) | center (-9.13, 25.98, -11.73), size (3.85, 5.17, 7.72) |
| 0.94 | 1.60 | exterior | `{"anchor":[-9.56,0,-11.1],"dy":0.6,"blend":0.4}` | center (-9.56, 27.01, -14.17), size (3.00, 6.48, 3.15) |
| 1.60 | 2.80 | exterior | `{"anchor":[-9.56,0,-11.1],"dy":1.4,"tilt":10,"blend":0.6}` | center (-9.56, 28.83, -14.70), size (3.00, 6.73, 3.80) |
| 2.80 | 5.23 | follow | `{"blend":0.9}` | center (-0.46, 30.08, -17.30), size (21.20, 5.37, 7.40) |
| 5.23 | 6.59 | exterior | `{"anchor":[16.5,0,-21],"dy":2.5,"fov":70,"blend":0.5}` | center (10.81, 30.72, -21.35), size (7.33, 5.49, 6.70) |
| 6.59 | 11.98 | follow | `{"blend":0.8}` | center (18.14, 31.08, -20.11), size (13.20, 5.37, 7.78) |
| 11.98 | 22.38 | vista | `{"pos":[25.2,32.2,-19.8],"target":[25,70,800],"fov":60,"drift":[0,0.06,-0.22],"blend":1.5}` | center (24.24, 30.80, -15.72), size (5.00, 4.80, 7.00) |
| 22.38 | 31.33 | follow | `{"blend":1.5}` | center (28.49, 30.80, -8.22), size (9.50, 4.80, 14.00) |

## Dialogue triggers

Lines: slots only (speaker and slot id); the text is not written yet.

| Time (s) | Beat | Player position | Line | Trigger volume |
| --- | --- | --- | --- | --- |
| 16.48 | B004.3 | (25.24, 29.90, -13.72) | VERA: L1 | center (25.24, 30.80, -13.72), size (4.00, 5.80, 4.00) |
| 19.28 | B004.3 | (25.24, 29.90, -13.72) | JUNE: L2 | center (25.24, 30.80, -13.72), size (4.00, 5.80, 4.00) |
| 22.68 | B004.4 | (25.53, 29.90, -13.72) | VERA: L3 | center (25.80, 30.80, -13.72), size (4.53, 5.80, 4.00) |
| 25.98 | B004.4 | (31.74, 29.90, -13.41) | JUNE: L4 | center (31.74, 30.80, -13.11), size (4.00, 5.80, 4.60) |
| 29.28 | B004.4 | (31.74, 29.90, -6.81) | JUNE: L5 | center (31.74, 30.80, -6.51), size (4.00, 5.80, 4.60) |

Lines never replay on respawn. One blip per speaker.

## Checker findings

None.
