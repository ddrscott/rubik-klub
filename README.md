Live at https://askscottpierce.com/rubik-klub

# Stash & Righty

A Rubik's cube teacher for kids and for adult brains. It skips notation-first
teaching and teaches the way kids pass the cube around on the playground: a
handful of named hand gestures ("righty", "lefty") and little stories ("stash
it here, then righty until it's home").

## Why this exists

Sites like jperm.net are good but wordy. The adult analytical brain tries to
track every sticker as the layers turn, loses the thread, and gives up (the
same trap as the Wizard's Octagon puzzle). Kids who learn from friends never
try to track everything. They learn a few gestures, trust them, and only watch
the one piece they care about.

So the app's rules are:

1. **Watch one piece, ignore the rest.** Spotlight mode grays out every sticker
   that doesn't matter for the current step. The piece you care about glows,
   and its home slot shows as a ghost outline.
2. **Gestures, not notation.** The core vocabulary is a few named moves:
   - **Righty** `R U R' U'`: right hand up, top away, right hand down, top back.
   - **Lefty** `L' U' L U`: the mirror image.
   - **Stash** `U` / `U'`: turn the top to park a piece out of harm's way
     before a righty or lefty.
   - **Turn cube** `y` / `y'`: spin the whole cube like a globe.
   - **Hug** `F (righty) F'`: righty wrapped in a front turn (yellow cross).
   - **Big Righty** `R U R' U R U2 R'` and **Big Lefty** `L' U' L U' L' U2 L`:
     a righty where the top keeps going the same way (the edge shuffle).
   - **Downy** `R' D' R D`: righty's downstairs twin, using the bottom layer
     (the last step).
   Notation shows up small, for reference only. Every one of these comes back
   to where it started after six in a row.
3. **Trust the righty.** Six righties in a row put the cube back where it
   started. A corner sitting in its slot twists one notch every two righties.
   A toy page lets you see and feel this, because once you trust that a righty
   always comes back, you stop panicking.
4. **Hold the cube one way.** After the first step, white is always on the
   bottom and yellow on top. You only spin the whole cube around the up-down
   axis. The app always shows which face is toward you.
5. **Recognize a picture, then run a recipe.** Every step is: here's what it
   looks like when it's done, here's the pattern to look for, here's the
   stash-and-righty recipe, now practice.

## The steps (beginner layer method, retold)

| # | Step | Story |
|---|------|-------|
| 1 | Daisy | Put the four white edges around the yellow center like petals. |
| 2 | White cross | Spin a petal until its side color matches its center, then turn that face twice to send it to the bottom. |
| 3 | White corners | Stash the white corner on top, right above its home. Righty until it drops in white-side-down (1, 3 or 5 times). |
| 4 | Middle edges | Push the edge away from its home (stash), righty, turn the cube so the corner faces you, lefty. Mirror it for the other side. |
| 5 | Yellow cross | Hug: `F righty F'`. Dot, L-shape, line, cross. |
| 6 | Everybody to their spot | Edges: hold the one matching edge at the back, then Big Righty, turn cube, Big Lefty. Corners: hold the one good corner at front-right, then Righty x3, turn cube, Lefty x3. Twisted corners are fine here. |
| 7 | Twist the corners | Hold a twisted corner at front-right-top. Downy until its yellow faces up (2 or 4 times). Turn only the top to bring the next one over. Repeat. The cube looks broken in the middle of this. That's normal; it fixes itself. |

Two things here differ from the first draft of this plan, both because the
math said so:

- **The last two steps are swapped.** Nothing in the gesture vocabulary moves
  corners around without also twisting them, so pieces go to their spots first
  and the twisting is the finale.
- **The corner twist uses Downy, not Righty.** A righty at front-right-top
  disturbs more than one top corner. Downy only touches one, and the mess it
  makes in the bottom undoes itself as long as you only slide the top between
  corners.

Solves are long (about 220 turns on average, a bit over 300 at worst). That's
the price of using only a few recipes.

## Features

- 3D cube you turn with your hands, synced with an unrolled 2D net. See
  "Hands on the cube" below.
- Spotlight, ghost home slots, and path trails showing where a piece travels
  during a gesture.
- When your own drags spell out a named move, the app says so ("Righty!").
  That's the bridge from hands to vocabulary.
- Hints are arrows on the cube showing where to drag, not a button to find.
- Gesture buttons with hand cartoons, plus keyboard shortcuts. They sit under
  an "or tap a move" divider, as the backup to dragging.
- Practice: a fresh scramble, solved automatically up to the step you're on,
  so you only practice the step you're learning.
- Solve along: scramble your real cube with the app's scramble (or enter its
  colors), then the app walks you through it one step at a time using only the
  recipes above.
- Righty toy: a playground for seeing that gestures loop and come back.
- Printable cheat sheet.
- Gold-star club badges for the toy and each finished lesson.
- **Voices.** The picker in the upper right switches every word in the app
  between three voices: **Gen Alpha** (the default: Morgan the coach, age 13),
  **Gen Z**, and **Grown Up** (plain, with a little more about why each recipe
  works). Gesture and step names are the same in all three. Switching changes
  the text in place and never resets a practice round or a solve.
- **Sound**, on by default, with a mute button and volume slider next to the
  voice picker. Every face turn is a plastic click-clack timed to the
  animation, whole-cube turns are a soft whoosh, a piece landing home chimes,
  a finished step or badge gets a fanfare, and undo boops. It's all made with
  the Web Audio API, so there are no audio files. Sound starts on the first
  tap or key press, because browsers require that.

### Hands on the cube

A real cube doesn't have buttons, so the cube on screen works like one.

| Do this | And this happens |
|---------|------------------|
| Drag a sticker in a line | Its row or column turns. A middle sticker turns the middle slice (M, E, S). |
| Swirl around a face | That face spins. |
| Drag the ring under the cube | The whole cube turns (Turn cube, `y`). |
| Drag the little cube in the corner, or empty space, or two fingers anywhere | The camera moves. Nothing on the cube changes. Tap the little cube to put the camera back. |

Whatever you grab follows your finger, then snaps to the nearest quarter turn
when you let go, with the click landing as it seats. A dragged turn is a real
move: it goes through `Stage.do()` like a button press, so practice, undo, the
net, the spotlight and Solve Along all see it. The camera is kept apart from
Turn cube on purpose, because the lessons depend on "white on the bottom, the
face toward you is FRONT".

All the deciding happens in `js/dragmap.js`, which has no DOM and no three.js
in it (`tests/dragmap.test.js` feeds it made-up pointer paths). The numbers
live in `TUNING` at the top of that file:

- **Nothing happens** until the pointer has moved 8 px (mouse) or 12 px (touch).
- **Straight drag.** The drag is compared with the face's two directions as
  they look on screen, and the closer one wins. The axis is face normal x drag
  direction, and the cubie under the finger picks the layer. Two cubie-widths
  of drag is a quarter turn. Come back to where you started and it lets go, so
  you can push off another way.
- **Swirl.** A drag turns into a face spin once it has swept 40 degrees around
  the face's center, is at least 0.6 cubie-widths long, bulges away from the
  center, and is clearly not a line: either it strays 0.2 cubie-widths from its
  own chord, or it strays 0.08 and stays closer to a circle than to a line. A
  tidy swirl switches after about 45 degrees and a sloppy, off-center one after
  60 to 75. A line through the middle of a face sweeps 180 degrees without
  being a circle, so passing within 0.3 of the center starts the count over.
  Until the switch, the row under the finger follows along and then drops back.
- **Letting go.** It snaps to the nearest quarter turn, so less than half a
  quarter springs back. A flick (2.5 quarter turns a second or faster, with at
  least 0.12 of a turn made) is worth an extra 0.4, which is how a short quick
  swipe still turns the layer.

Two things worth knowing:

- Whole-cube turns can't be made by dragging a sticker, which is why the
  turntable ring exists. Without it a lesson can't be finished by hand.
- A middle slice (M or S) carries the centers off the up-down axis, and the
  solver only knows cubes with yellow on top. Lessons and Solve Along notice,
  say so, and point an arrow at the turn that puts it back.

The first visit shows a one-time tip about all this, remembered in
`rubik-drag-tip`.

### Keyboard

| Key | Move |
|-----|------|
| `I` / `E` | Righty / Lefty |
| `←` / `→` | Stash (in Solve Along: back / next) |
| `,` / `.` | Turn cube |
| `H` | Hug |
| `O` / `W` | Big Righty / Big Lefty |
| `N` | Downy |
| `F` `R` `L` `B` | Face turns in lessons 1 and 2 (Shift reverses) |
| `Z` or Backspace | Undo |
| Space | Play / pause in Solve Along |

## Tech

- Static site, no build step: plain HTML, CSS, and ES modules. Three.js
  0.160.0 is vendored in `vendor/` and mapped with an importmap. The only
  outside request is the Fredoka font from Google Fonts, which falls back to
  a rounded system font.
- All paths are relative so it can be served at a subpath
  (`askscottpierce.com/rubik-klub`).
- The cube model and solver are pure JS with no DOM, tested with `node --test`.
  So is the drag-to-move mapping. `tests/index.js` imports the test files so
  `node --test tests/` works on Node 22.
- Visual identity: an after-school cube club, not the usual terminal look.
  Warm cream paper, chunky rounded type (Fredoka), the six cube colors as the
  palette, sticker and badge labels, gold stars. Hot pink `#FF3DAE` marks the
  piece to watch because it isn't a cube color. Notation stays in small
  monospace. No single-edge colored rails on cards.
- Every word the app shows lives in `js/voices.js`, one row per string with a
  column per voice. The solver never writes sentences: each chunk carries a
  `sayKey` and `vars`, and the page turns that into words. A test checks that
  every line the solver can say exists in all three voices.
- localStorage keys all start with `rubik-`, because the site shares its
  origin with other apps: `rubik-voice`, `rubik-sound`, `rubik-stars`,
  `rubik-drag-tip`.

### Files

| File | What it is |
|------|------------|
| `js/cube.js` | Cube model: moves, parsing, pieces, scrambles, validation. No DOM. |
| `js/solver.js` | Beginner solver that only uses the lesson recipes. No DOM. |
| `js/gestures.js` | The named moves and their keys, and spotting them in turns made by hand. |
| `js/dragmap.js` | Pointer path to move: straight drag, swirl, turntable, and where hint arrows go. No DOM. |
| `js/voices.js` | The strings table, three voices. |
| `js/i18n.js` | Current voice, `t()`, and in-place refresh. |
| `js/sound.js` | Web Audio sound effects. |
| `js/cube3d.js` | Three.js cube: animated turns, dragging, hint arrows, turntable, spotlight, trails. |
| `js/pics.js`, `js/hands.js` | SVG cube pictures and hand cartoons. |
| `js/stage.js` | Cube + net + coach bubble + camera gizmo + gesture pad, used by every page. |
| `js/lessons.js` | The seven lessons. |
| `js/app.js` | Router and pages. |

## Run it

```sh
python3 -m http.server 5317   # then open http://localhost:5317/
node --test tests/   # cube model, solver and drag-mapping tests
```

## Phones

The renderer follows the recipe that fixed blank three.js canvases on Scott's
Android phone (Vivaldi): no MSAA and a default GPU request on touch devices, a
capped pixel ratio, a guard against 0 x 0 layout boxes, context-loss handling,
and `color-scheme: light dark` on the root so forced dark mode leaves the
canvas alone. Touch is a first-class input: everything is pointer events, and
`touch-action: none` is only on the canvas and the little camera cube, so a
swipe anywhere else still scrolls the page. If the cube still won't draw on a phone, open
`https://askscottpierce.com/rubik-klub/?diag=1` and screenshot the panel at
the bottom: GPU, canvas sizes, draw calls, and errors (`js/diag.js`).

## Deploy

It's an assets-only Cloudflare Worker named `rubik`, attached to the
`askscottpierce.com/rubik-klub` and `askscottpierce.com/rubik-klub/*` zone
routes, with no workers.dev URL. `scripts/deploy.sh` runs the tests, copies the site into
`.deploy/rubik-klub/` (so file path equals URL path), and runs `wrangler deploy`.

```sh
./scripts/deploy.sh
```

The `/rubik-klub` prefix is hard-coded in only two places: `wrangler.jsonc` and
`scripts/deploy.sh`. The app itself uses relative paths only. Its localStorage
keys start with `rubik-` because the origin is shared with other apps.
Analytics: Cloudflare Web Analytics is injected zone-wide, and Plausible is
tagged in `index.html`.

## License

MIT. See `LICENSE`.
