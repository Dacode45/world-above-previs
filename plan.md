# Build the deterministic previs for The World Above

Read `C:\Users\miaay\Documents\GitHub\world-above\CHARTER.md` first. You build the tool the owner uses to see each section from the player's camera before the slow Horizon Studio AI builds it.

## What the owner asked for (the contract)
- **Deterministic, with seek.** A section plays as the perfect run. The owner can scrub to any moment, forward or back, and see exactly what the player sees. The same time always gives the same frame.
- **Not a second game.** Each traversal verb is a closed-form curve built from measured Horizon numbers: a jump arc, a wallrun, a walljump, a scramble, a mantle, a slide, a chute, pipe moves, and later the magnet verbs. A section is a traversal sentence (the grammar in `C:\Users\miaay\Documents\GitHub\claude-harness\meta-horizon-studio-job\CODEX_HANDOFF.md`, section 4). It compiles to a chain of curves, joined at each contact point. Position, velocity and pose are pure functions of time.
- **A rule checker that needs no play.** For each segment, check it against the measured limits: the 60–70% reach margin for required gaps and 85% for optional ones, ledge clearance, mantle height, landing support, the capsule against the geometry, and whether the camera can see the landing. Report each failure with the section, beat, segment, time and geometry ID. Show it in the UI as clickable markers on the timeline.
- **One calibration file** (`calibration.json`) holds every number. Take it from `C:\Users\miaay\Documents\GitHub\meta-studio-prototype\Docs\CALIBRATION.md` and mark each value as measured or provisional. When the Horizon tuning changes, only this file changes.
- **A cinematic camera.** Authored rigs: follow (about a 5 m arm, 15° pitch, 60° vertical FOV), reveal, exterior, vista and close. Use smooth blends (position lerp, quaternion slerp), and do occlusion fade with hysteresis. The camera is a pure function of time too.
- **Looks like the game.** three.js, with the charter's art direction: white stone and glass, deep fog, a minimal palette. Use a simple readable runner mannequin and the handler's drone. Subtitles show at their trigger times.
- **iPad first.** Use big touch controls: play/pause, a scrub bar, frame step, speed, chapter and beat jumps, a free-orbit overview, and a rule-check panel. It must open from one URL with no install and no build step (ES modules + an import map, three.js from a pinned CDN version).
- **A Studio spec export.** For each section, produce a Markdown spec the director pastes into the Studio: exact coordinates, dimensions, mechanics, checkpoints, camera regions and dialogue trigger points.

## Steps
1. Read `1-ParkourStudio-v0.8.zip` (in `meta-horizon-studio-job`) for ideas: the grammar, the beat IDs, `levels/twin.js` and the wallrun formula. Do not port its code. The owner judged it poorly written.
2. Set up this folder as a git repo, then create the **public** GitHub repo `Dacode45/world-above-previs` (the owner approved a public previs repo) and serve it with GitHub Pages from `main`. Add CI that runs the tests. Never commit the story bible or any file from `world-above/story/` except approved subtitle lines.
3. Build the curve library and the timeline, with unit tests. Determinism test: sample at t, then at other times, then at t again, and the result must be the same. Also test every verb's curve against the calibration numbers (for example: wallrun 2.2 s, about 14 m, about 6.4 m drop).
4. Build the rule checker, with tests. Use a fixture that must fail (a jump too far) and one that must pass.
5. Build the renderer, the camera rigs and the iPad UI. Check it in a real browser (Chrome tools) at iPad size. Take screenshots and save them to `.harness/progress/` with a caption.
6. First level: the twin-cylinder opening as a demo of the tool. Then build each section the director sends you (via `harness tell` notes) as a level file `levels/<id>.json`.
7. For each section the director sends: build it, run the checker, deploy, and reply with `harness tell --plan C:\Users\miaay\Documents\GitHub\world-above\director\plan.md "<section>: <URL>#<section>, checker: <N errors, M warnings>"`.

## Rules
- Report honestly. A numerical test does not prove that it looks good, so show screenshots. If Pages, the browser or a test fails, say so and push it with `harness notify`.
- Keep it small and readable. Use no framework beyond three.js.
- When you finish a step, write a short progress note with a screenshot. After step 6, wait for section requests: end turns with `STATUS: waiting`. This mission does not end. Do not emit `@DONE`.
