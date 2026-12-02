# Studio spec: Twin cylinders: the opening (tool demo) (`twin`)

Status: draft: tool demo, not an approved section. Units: metres, Y up. Tower A axis at (0, 0), tower B axis at (41.5, -11.7). Perfect run: 31.35 s.
Checker: **0 errors, 1 warnings**. Numbers from `calibration.json` (CALIBRATION.md as of 2026-11-30 (03B repeat pass)).

## Traversal sentence

`Sprint F → Jump F → Wallrun F [wall:L] → Corner L90 → Drop F → Pipe F → Jump F → Scramble F → Walljump B/U [cam:reveal] → Run R90 [cam:follow] → Jump F → Climb F [cam:exterior] → Rotate R90 → Dismount F [cam:follow] → Run F → Jump F → Scramble F [cam:exterior] → Walljump B/U → Zigzag B/U → Zigzag B/U → Zigzag B/U → Mantle F [cam:follow] → Run F → Walk R90 [cam:vista] → Sprint F [cam:follow] → Run F → Walk F → Drop F [cam:reveal] → Chute F [cam:follow] → Run L90 → Walk F [cam:close] → Equip F`

## Beats

| Beat | Name | Chapter | Starts (s) |
| --- | --- | --- | --- |
| B001 | Awakening | Intake | 0.00 |
| B002 | Intake ascent | Intake | 0.69 |
| B003 | Emergency transfer | Intake | 10.38 |
| B004 | Vista | Roof | 16.14 |
| B005 | Relay bridge | Roof | 17.94 |
| B006 | Collapse | Second cylinder | 21.19 |
| B007 | Maintenance bay | Second cylinder | 29.04 |

## Geometry

Box: centre and full size. Yaw turns about +Y; pitch then tilts the long (local Z) axis down. Shell: open cylinder wall, base centre. Pipe: axis from A to B.

| ID | Name | Type | Position | Size / shape | Rotation | Top Y | Tag |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A_shell | Intake cylinder | shell | (0.00, 0.00, 0.00) | r 12, h 32 |  | 32.00 | stone |
| A_floor | Intake floor | box | (0.00, -0.50, 0.00) | (24.00, 1.00, 24.00) |  | 0.00 | stone |
| A_gantry | Start gantry | box | (-6.00, 3.50, -7.50) | (3.00, 1.00, 6.00) |  | 4.00 | stone |
| A_turbine | Turbine housing (wallrun wall) | box | (-5.15, 3.50, 1.20) | (1.00, 7.00, 9.40) |  | 7.00 | stone |
| A_pipe1 | Lower pipe | pipe | A (-3.50, 0.65, 7.36) | B (6.00, 0.65, 7.36), r 0.35 |  | 1.00 | pipe |
| A_baffle | Scramble baffle | box | (6.97, 4.50, 7.36) | (0.70, 9.00, 2.40) |  | 9.00 | stone |
| A_deck | Receiving deck | box | (-2.30, 7.25, 5.88) | (8.00, 0.50, 5.04) |  | 7.50 | stone |
| A_cable | Vertical cable | pipe | A (-4.98, 7.00, 1.46) | B (-4.98, 31.00, 1.46), r 0.35 |  | 31.35 | pipe |
| A_ledge | Emergency ledge | box | (-4.75, 15.75, -6.13) | (2.50, 0.50, 5.25) |  | 16.00 | stone |
| A_slotN | Upper baffle (slot, north) | box | (-4.95, 25.75, -4.45) | (1.90, 11.50, 0.60) |  | 31.50 | glass |
| A_slotS | Tall wall (slot, south) | box | (-4.95, 24.50, -9.05) | (1.90, 17.00, 0.60) |  | 33.00 | stone |
| A_roof | Roof deck | box | (1.00, 32.75, -11.68) | (16.00, 0.50, 4.65) |  | 33.00 | stone |
| R_bridge | Relay bridge | box | (18.75, 32.75, -11.70) | (19.50, 0.50, 3.00) |  | 33.00 | stone |
| B_shell | Second cylinder | shell | (41.50, 0.00, -11.70) | r 13, h 32 |  | 32.00 | stone |
| B_collapse | Collapse floor | box | (30.50, 32.75, -11.70) | (4.00, 0.50, 3.00) |  | 33.00 | collapse |
| B_duct | Downhill duct | box | (41.32, 19.22, -11.70) | (3.00, 0.60, 18.00) | yaw 90°, pitch 26.48° | 19.56 | stone |
| B_bay | Maintenance bay deck | box | (48.25, 15.50, -14.75) | (4.50, 1.00, 10.50) |  | 16.00 | stone |
| B_locker | Crushed locker | box | (48.46, 17.00, -20.40) | (1.40, 2.00, 0.60) |  | 18.00 | decor |
| B_floor | Bay floor | box | (41.50, -0.50, -11.70) | (26.00, 1.00, 26.00) |  | 0.00 | stone |
| X_spire | White Spire (distant) | box | (140.00, 30.00, -150.00) | (12.00, 140.00, 12.00) |  | 100.00 | distant |
| X_tower1 | Cooling tower (distant) | shell | (90.00, -20.00, 60.00) | r 18, h 50 |  | 30.00 | distant |
| X_viaduct | Viaduct (distant) | box | (60.00, 10.00, -90.00) | (160.00, 3.00, 5.00) |  | 11.50 | distant |

Scripted breaks:
- `B_collapse` falls away at t = 22.48 s (step 27).

## Route (the perfect run)

| # | Beat | Verb | Dir | Start (s) | Time (s) | From | To | Speed in → out (m/s) | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | B001 | SPRINT | F | 0.00 | 0.53 | (-6.00, 4.00, -8.00) | (-6.00, 4.00, -4.50) | 0.0 → 9.4 |  |
| 1 | B001 | JUMP | F | 0.53 | 0.16 | (-6.00, 4.00, -4.50) | (-6.00, 4.48, -3.00) | 9.4 → 9.4 | gap 1.5 m |
| 2 | B002 | WALLRUN | F | 0.69 | 1.00 | (-6.00, 4.48, -3.00) | (-6.00, 3.52, 5.86) | 9.4 → 8.0 | wall L; on A_turbine; 8.86 m, drop 0.96 m |
| 3 | B002 | CORNER | L90 | 1.69 | 0.30 | (-6.00, 3.52, 5.86) | (-4.50, 2.53, 7.36) | 8.0 → 8.0 |  |
| 4 | B002 | DROP | F | 1.98 | 0.29 | (-4.50, 2.53, 7.36) | (-2.23, 1.00, 7.36) | 8.0 → 8.0 | land A_pipe1 |
| 5 | B002 | PIPE | F | 2.27 | 0.94 | (-2.23, 1.00, 7.36) | (5.27, 1.00, 7.36) | 8.0 → 8.0 |  |
| 6 | B002 | JUMP | F | 3.21 | 0.13 | (5.27, 1.00, 7.36) | (6.27, 1.39, 7.36) | 8.0 → 8.0 | gap 1 m |
| 7 | B002 | SCRAMBLE | F | 3.34 | 0.89 | (6.27, 1.39, 7.36) | (6.27, 4.14, 7.36) | 8.0 → 0.0 | on A_baffle |
| 8 | B002 | WALLJUMP | B/U | 4.22 | 1.73 | (6.27, 4.14, 7.36) | (-4.98, 7.50, 7.36) | 0.0 → 6.5 | land A_deck |
| 9 | B002 | RUN | R90 | 5.95 | 0.46 | (-4.98, 7.50, 7.36) | (-4.98, 7.50, 3.36) | 6.5 → 9.8 |  |
| 10 | B002 | JUMP | F | 6.41 | 0.12 | (-4.98, 7.50, 3.36) | (-4.98, 7.89, 2.16) | 9.8 → 9.8 | gap 1.2 m |
| 11 | B002 | CLIMB | F | 6.54 | 3.85 | (-4.98, 7.89, 2.16) | (-4.98, 17.89, 2.16) | 9.8 → 0.0 | pipe A_cable |
| 12 | B003 | ROTATE | R90 | 10.38 | 0.44 | (-4.98, 17.89, 2.16) | (-4.98, 17.89, 0.76) | 0.0 → 0.0 | pipe A_cable |
| 13 | B003 | DISMOUNT | F | 10.82 | 1.13 | (-4.98, 17.89, 0.76) | (-4.98, 16.00, -6.60) | 0.0 → 6.5 | land A_ledge |
| 14 | B003 | RUN | F | 11.96 | 0.13 | (-4.98, 16.00, -6.60) | (-4.98, 16.00, -7.60) | 6.5 → 8.3 |  |
| 15 | B003 | JUMP | F | 12.09 | 0.10 | (-4.98, 16.00, -7.60) | (-4.98, 16.31, -8.40) | 8.3 → 8.3 | gap 0.8 m |
| 16 | B003 | SCRAMBLE | F | 12.19 | 0.89 | (-4.98, 16.31, -8.40) | (-4.98, 19.06, -8.40) | 8.3 → 0.0 | on A_slotS |
| 17 | B003 | WALLJUMP | B/U | 13.07 | 0.51 | (-4.98, 19.06, -8.40) | (-4.98, 22.22, -5.10) | 0.0 → 6.5 | gap 3.3 m |
| 18 | B003 | ZIGZAG | B/U | 13.58 | 0.51 | (-4.98, 22.22, -5.10) | (-4.98, 25.38, -8.40) | 6.5 → 6.5 | gap 3.3 m |
| 19 | B003 | ZIGZAG | B/U | 14.09 | 0.51 | (-4.98, 25.38, -8.40) | (-4.98, 28.54, -5.10) | 6.5 → 6.5 | gap 3.3 m |
| 20 | B003 | ZIGZAG | B/U | 14.59 | 0.51 | (-4.98, 28.54, -5.10) | (-4.98, 31.70, -8.40) | 6.5 → 6.5 | gap 3.3 m |
| 21 | B003 | MANTLE | F | 15.10 | 0.70 | (-4.98, 31.70, -8.40) | (-4.98, 33.00, -9.20) | 6.5 → 4.5 | ledge A_slotS; mantle 1.30 m (chest) |
| 22 | B003 | RUN | F | 15.80 | 0.34 | (-4.98, 33.00, -9.20) | (-4.98, 33.00, -11.70) | 4.5 → 9.1 |  |
| 23 | B004 | WALK | R90 | 16.14 | 1.81 | (-4.98, 33.00, -11.70) | (0.02, 33.00, -11.70) | 9.1 → 2.0 |  |
| 24 | B005 | SPRINT | F | 17.94 | 2.53 | (0.02, 33.00, -11.70) | (24.02, 33.00, -11.70) | 2.0 → 10.1 |  |
| 25 | B005 | RUN | F | 20.48 | 0.71 | (24.02, 33.00, -11.70) | (28.02, 33.00, -11.70) | 10.1 → 4.2 |  |
| 26 | B006 | WALK | F | 21.19 | 1.29 | (28.02, 33.00, -11.70) | (31.02, 33.00, -11.70) | 4.2 → 2.0 |  |
| 27 | B006 | DROP | F | 22.48 | 1.69 | (31.02, 33.00, -11.70) | (34.41, 23.00, -11.70) | 2.0 → 2.0 | land 23 |
| 28 | B006 | CHUTE | F | 24.17 | 3.71 | (34.41, 23.00, -11.70) | (48.46, 16.00, -11.70) | 2.0 → 5.8 |  |
| 29 | B006 | RUN | L90 | 27.88 | 1.16 | (48.46, 16.00, -11.70) | (48.46, 16.00, -16.70) | 5.8 → 4.0 |  |
| 30 | B007 | WALK | F | 29.04 | 0.81 | (48.46, 16.00, -16.70) | (48.46, 16.00, -18.70) | 4.0 → 2.0 |  |
| 31 | B007 | EQUIP | F | 29.85 | 1.50 | (48.46, 16.00, -18.70) | (48.46, 16.00, -18.70) | 2.0 → 0.0 |  |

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
| wallrun.limit | 2.2 s | measured | P02 full run 2.20 s; 03A max 2.2 s |
| wallrun.decayK | 0.55  | measured | 03A speed(t)=v0*(1-k*(t/T)^p); fades to ~45% (03B) |
| wallrun.decayP | 1.6  | provisional | 03A configured exponent; 03B speeds 9.6/9.2/8.3/6.9/4.1 fit within ~1 m/s |
| wallrun.releaseSpeed | 3 m/s | measured | 03A released below 3.0 ('too slow' at ~2.1 s) |
| wallrun.gravityStart | 1.2 m/s2 | measured | gravity ramp 1.2->6 m/s2 (configured, unchanged P02-03B) |
| wallrun.gravityEnd | 6 m/s2 | measured | same |
| wallrun.maxFall | 6 m/s | measured | exit vertical -6.0 m/s in every long run |
| wallrun.minEntry | 6 m/s | provisional | P02 '>=6 m/s'; 03B removed the entry floor |
| walljump.out | 6.5 m/s | provisional | configured 6.5 out / 8 up |
| walljump.up | 8 m/s | provisional | configured; chamber chain 10->22.8 m agrees with gravity 7 |
| walljump.buffer | 0.2 s | measured | 03A wallJumpBuffer |
| walljump.contactDist | 0.6 m | measured | fires within 0.6 m of the wall |
| scramble.up | 6.2 m/s | provisional | configured; P02 peaks +2.9..+3.35 m agree with gravity 7 |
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
| chute.accel | 1.2 m/s2 | provisional | configured slope gravity; P02 duct |
| chute.maxSpeed | 16.7 m/s | measured | P02 duct peak 16.7 |
| chute.slideFrom | 30 deg | provisional | planner 2026-12-02: a 30 deg chute is a slope the player slides off, not walkable up. Not measured |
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
| CP1 | B001 | (-6.00, 4.00, -8.00) | 0 | 0.00 |
| CP2 | B003 | (-4.98, 17.89, 2.16) | 180 | 10.38 |
| CP3 | B003 | (-4.98, 33.00, -9.20) | 180 | 15.80 |
| CP4 | B006 | (48.46, 16.00, -11.70) | 90 | 27.88 |

## Camera regions

Trigger volume = the player path during the region, padded 1.5 m.

| From (s) | To (s) | Rig | Settings | Trigger volume |
| --- | --- | --- | --- | --- |
| 0.00 | 4.22 | follow | defaults (arm 5 m, pitch 15°, FOV 60°) | center (0.14, 3.64, -0.32), size (15.27, 8.28, 18.36) |
| 4.22 | 5.95 | reveal | `{"look":"B","blend":0.6}` | center (0.75, 7.32, 7.36), size (14.05, 9.37, 3.00) |
| 5.95 | 6.54 | follow | defaults (arm 5 m, pitch 15°, FOV 60°) | center (-4.98, 8.55, 4.92), size (3.00, 5.10, 7.89) |
| 6.54 | 10.82 | exterior | `{"anchor":[0.5,0,-2],"dy":1}` | center (-5.33, 13.79, 1.46), size (3.70, 14.80, 4.40) |
| 10.82 | 12.19 | follow | `{"blend":1}` | center (-4.98, 18.03, -3.77), size (3.00, 7.06, 12.06) |
| 12.19 | 15.10 | exterior | `{"anchor":[1.5,0,-6.75],"dy":1.5}` | center (-4.98, 24.90, -6.76), size (3.00, 20.18, 6.28) |
| 15.10 | 16.14 | follow | `{"blend":1}` | center (-4.98, 33.23, -9.89), size (3.00, 6.14, 5.98) |
| 16.14 | 17.94 | vista | `{"pos":[-9,35.5,-15],"target":[30,29,-11],"fov":55,"drift":[0.8,0.1,0],"blend":1.2}` | center (-2.49, 33.90, -11.70), size (7.99, 4.80, 3.00) |
| 17.94 | 22.48 | follow | `{"blend":1.2}` | center (15.52, 33.90, -11.70), size (34.00, 4.80, 3.00) |
| 22.48 | 24.17 | reveal | `{"look":"F","pitch":50,"arm":5,"blend":0.4}` | center (32.67, 29.14, -11.70), size (6.30, 14.33, 3.00) |
| 24.17 | 29.04 | follow | `{"blend":0.8}` | center (41.43, 20.40, -14.20), size (17.05, 11.80, 8.00) |
| 29.04 | 31.35 | close | defaults (arm 5 m, pitch 15°, FOV 60°) | center (48.46, 16.90, -17.70), size (3.00, 4.80, 5.00) |

## Dialogue triggers

Lines: placeholder lines written for the previs, not approved story.

| Time (s) | Beat | Player position | Line | Trigger volume |
| --- | --- | --- | --- | --- |
| 0.20 | B001 | (-6.00, 4.00, -7.24) | Handler: Morning. Wall on your left. Run it. | center (-6.00, 4.90, -6.01), size (4.00, 5.80, 6.47) |
| 4.22 | B002 | (6.27, 4.14, 7.36) | Handler: Push off. Deck's behind you. | center (5.30, 6.08, 7.36), size (5.95, 7.88, 4.00) |
| 6.54 | B002 | (-4.98, 7.89, 2.16) | Handler: Cable's sound. Climb. | center (-4.98, 9.18, 2.16), size (4.00, 6.58, 4.00) |
| 10.82 | B003 | (-4.98, 17.89, 0.76) | Handler: Plate's loose above you. Up the slot, fast. | center (-4.98, 18.97, -0.21), size (4.00, 6.18, 5.95) |
| 16.14 | B004 | (-4.98, 33.00, -11.70) | Runner: Okay. Worth the climb. | center (-4.14, 33.90, -11.70), size (5.69, 5.80, 4.00) |
| 18.34 | B005 | (2.68, 33.00, -11.70) | Handler: Bridge is old. Don't stop. | center (4.12, 33.90, -11.70), size (6.87, 5.80, 4.00) |
| 22.48 | B006 | (31.02, 33.00, -11.70) | Handler: Hey. Talk to me. | center (31.32, 33.74, -11.70), size (4.60, 6.12, 4.00) |
| 29.04 | B007 | (48.46, 16.00, -16.70) | Handler: Old-line clamps. Put them on. | center (48.46, 16.90, -17.16), size (4.00, 5.80, 4.91) |

Lines never replay on respawn. One blip per speaker.

## Checker findings

| Severity | Rule | Beat | Step | Verb | Time (s) | Geometry | Finding |
| --- | --- | --- | --- | --- | --- | --- | --- |
| warning | camera | B002 | 4 | DROP | 1.98 |  | camera cannot see the landing (blocked by A_turbine) |
