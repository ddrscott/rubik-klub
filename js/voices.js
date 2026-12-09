// Every sentence the app says, in three voices. Pure data, no DOM.
//
//   grown  plain and clear, with a little "why it works"
//   alpha  Morgan at 13 (the default)
//   z      Morgan's older cousin
//
// Gesture names (Righty, Lefty, Stash, Hug...) and step names are the same in
// every voice on purpose, so nobody gets lost switching.
// Each entry is [grown, alpha, z]. A missing voice falls back to grown.

export const VOICES = [
  { id: 'alpha', name: 'Gen Alpha' },
  { id: 'z', name: 'Gen Z' },
  { id: 'grown', name: 'Grown Up' },
];
export const DEFAULT_VOICE = 'alpha';
const COL = { grown: 0, alpha: 1, z: 2 };

export const STRINGS = {
  // ---- Chrome ----
  'voice.label': ['Voice', 'Voice', 'Voice'],
  'opt.sound.tip': ['Sound on or off', 'Sound on or off', 'Sound on or off'],
  'opt.volume.tip': ['Volume', 'Volume', 'Volume'],
  'opt.sound.on': ['Sound is on', 'Sound is on', 'Sound is on'],
  'opt.sound.off': ['Sound is off', 'Sound is off', 'Sound is off'],
  'foot': ['Yellow up, white down. Six Righties always come home.', 'Yellow up, white down. Six Righties = home. No cap.', 'Yellow up, white down. Six Righties always come home, bestie.'],
  'who': ['Morgan says', 'Morgan says', 'Morgan says'],

  // ---- Home ----
  'home.tag': ['After-school cube club', 'After-school cube club', 'After-school cube club'],
  'home.h1': ['Solve the cube with your hands, not your head.', 'Solve the cube with your hands. Brain stays on the bench.', 'Solve the cube with your hands. Overthinking is canceled.'],
  'home.lede': [
    'You only need a few hand moves with silly names like <b>Righty</b> and <b>Stash</b>. Watch one piece and ignore the rest. Once you trust that a Righty always comes back, the cube stops being scary.',
    'Chat, you only need like five hand moves, and they have goofy names like <b>Righty</b> and <b>Stash</b>. Lock in on ONE piece and ignore the rest. A Righty always comes back, so lowkey there is nothing to be scared of.',
    'Bestie, it is a handful of hand moves with silly names like <b>Righty</b> and <b>Stash</b>. One piece is the main character, everything else is background. A Righty always comes back, so no stress.',
  ],
  'home.cta1': ['Play with the Righty Toy', 'Play with the Righty Toy', 'Play with the Righty Toy'],
  'home.cta2': ['Start lesson 1', 'Start lesson 1', 'Start lesson 1'],
  'home.pic': ['Watch one piece. Ignore the rest.', 'Lock in on one piece.', 'One main character only.'],
  'home.moves.h': ['The moves', 'The moves', 'The moves'],
  'home.moves.sub': [
    "That's the whole vocabulary. Turn the cube with your finger, or tap a move and watch. Six of any move in a row brings you right back where you started.",
    "That's literally all of them. Drag the cube yourself, or tap one and watch. Do any move six times and the cube goes right back. Chat, is this real? Yes.",
    "That's the whole list. Drag the cube yourself, or tap one and watch. Six of the same move and you're back where you started. Bet.",
  ],
  'home.path.h': ['The path', 'The path', 'The path'],
  'home.path.sub': [
    'Seven stops. Each one goes: see the picture, spot the pattern, run the recipe, practice. Earn a gold star at every stop.',
    'Seven stops. Each one: see the pic, spot the pattern, run the recipe, practice. Every stop is a gold star. Aura farming.',
    'Seven stops. Picture, pattern, recipe, practice. Gold star at each one, because you understood the assignment.',
  ],
  'home.toy.small': ['Warm up. Build trust.', 'Warm up. Free aura.', 'Warm up. Low stakes.'],
  'home.solve.small': ['Your cube, start to finish.', 'Your actual cube. Full send.', 'Your cube, the whole thing.'],

  // ---- The moves ----
  'g.righty': ['Right hand up, top away, right hand down, top back. Four turns that always undo themselves after six rounds.', 'Right hand up, top away, right hand down, top back. That is the whole move. It carries.', 'Right hand up, top away, right hand down, top back. The move that lives in your hands rent free.'],
  'g.lefty': ['The mirror image of Righty, done with your left hand.', 'Righty but in the mirror, left hand.', 'Righty in the mirror. Left hand gets a turn.'],
  'g.stash-l': ['Slide the top layer. It parks a piece out of the way so the next move does not wreck it.', 'Slide the top. It parks a piece somewhere safe so it does not get cooked.', 'Slide the top. You are parking a piece somewhere safe for a sec.'],
  'g.cube-l': ['Spin the whole cube like a globe. Nothing actually changes, you just look at a different side. White stays down.', 'Spin the whole cube like a globe. Nothing moves, you just get a new view. White stays down.', 'Spin the whole cube like a globe. Same cube, new angle. White stays down.'],
  'g.hug': ['Turn the front, do a Righty, turn the front back. It is a Righty with a hug around it.', 'Front turn, Righty, front turn back. A Righty getting a hug.', 'Front turn, Righty, front turn back. A Righty in a hug, it is the wholesome for me.'],
  'g.big-righty': ['A Righty where the top keeps going the same way: up, slide, down, slide, up, slide-slide, down.', 'Righty but the top never turns back: up, slide, down, slide, up, slide-slide, down.', 'A Righty that commits: up, slide, down, slide, up, slide-slide, down.'],
  'g.big-lefty': ['Big Righty in the mirror, left hand.', 'Big Righty in the mirror.', 'Big Righty, mirror edition.'],
  'g.downy': ["Righty's downstairs twin, using the bottom layer instead of the top: right hand down, bottom away, right hand up, bottom back.", "Righty's downstairs twin: right hand down, bottom away, right hand up, bottom back.", "Righty's downstairs twin: right hand down, bottom away, right hand up, bottom back."],

  // ---- Stage ----
  'stage.spot': ['Spotlight', 'Spotlight', 'Spotlight'],
  'stage.spot.tip': ['Gray out everything except the piece you care about', 'Gray out everything that is not the main piece', 'Fade out the background characters'],
  'stage.under': ['Peek under', 'Peek under', 'Peek under'],
  'stage.under.tip': ['Tip the cube to see the bottom', 'Tilt it so you can see the bottom', 'Tilt it to check the bottom'],
  'stage.gizmo': ['look', 'look', 'look'],
  'stage.gizmo.tip': ['Drag this little cube to look around. Tap it to put the camera back.', 'Drag this lil cube to look around. Tap it to put the camera back.', 'Drag the mini cube to look around. Tap it to reset the camera.'],
  'stage.drag': ['Drag a row · twist a center · spin the ring', 'Drag a row · twist a center · spin the ring', 'Drag a row · twist a center · spin the ring'],
  'pad.or': ['or tap a move', 'or just tap a move', 'or tap a move'],

  // ---- Turning the cube by hand ----
  'hand.tip': [
    'Drag a row to turn it. Grab a center and twist to spin a face. Spin the ring underneath to turn the whole cube. Drag the little cube to look around.',
    'Drag a row to turn it. Grab a center and twist to spin a face. Spin the ring underneath to turn the whole cube. Drag the lil cube to look around. No buttons needed.',
    'Drag a row to turn it. Grab a center and twist to spin a face. Spin the ring underneath to turn the whole cube. Drag the mini cube to look around.',
  ],
  'hand.tip.ok': ['Got it', 'Bet', 'Got it'],
  'hand.pop': ['{name}!', '{name}!', '{name}!'],
  'hand.named': ['Your hands just did a {name}.', 'W. Your hands just did a {name}.', 'Your hands just did a {name}. Ate.'],
  'hand.named.small': ['That one is called {name}.', 'That one = {name}.', 'That one is called {name}.'],
  'hand.tipped': [
    'That middle slice carried the centers with it, so yellow is not on top any more. Follow the arrow to put it back.',
    'Whoa, that middle slice dragged the centers along, so yellow is not on top anymore. Follow the arrow to put it back.',
    'That middle slice moved the centers, so yellow left the top. Follow the arrow to put it back, no stress.',
  ],
  'stage.top': ['Top', 'Top', 'Top'],
  'stage.front': ['Facing you', 'Facing you', 'Facing you'],
  'stage.undo': ['Undo', 'Undo', 'Undo'],

  // ---- Righty Toy ----
  'toy.tag': ['Warm up', 'Warm up', 'Warm up'],
  'toy.h1': ['The Righty Toy', 'The Righty Toy', 'The Righty Toy'],
  'toy.lede': [
    'Do a <b>Righty</b> six times. The cube comes home, every time. Drag the cube where the arrow points, or tap the button. Keep your eye on the pink corner.',
    'Do a <b>Righty</b> six times. The cube comes back. Every. Single. Time. Drag the cube where the arrow points, or tap the button. Lock in on the pink corner.',
    'Do a <b>Righty</b> six times and the cube comes home, every time. Drag the cube where the arrow points, or tap the button. The pink corner is the main character.',
  ],
  'toy.messy': ['Start from a messy cube', 'Start from a messy cube', 'Start from a messy cube'],
  'toy.of': ['of 6', 'of 6', 'of 6'],
  'toy.film': ['The pink piece after 0, 1, 2 … rounds:', 'The pink piece after 0, 1, 2 … rounds:', 'The pink piece after 0, 1, 2 … rounds:'],
  'toy.start': ['Follow the arrow to do a <b>{name}</b>, or tap it. Watch the pink piece.', 'Follow the arrow to do a <b>{name}</b>, or tap it. Eyes on the pink piece.', 'Follow the arrow to do a <b>{name}</b>, or tap it. Watch the pink piece, bestie.'],
  'toy.home.clean': ['<b>Home again!</b> Six {names} and the cube is solved again.', '<b>Home again!</b> Six {names} and it is solved again. Aura +1000.', '<b>Home again!</b> Six {names} and it is solved. Slay.'],
  'toy.home.messy': ['<b>Home again!</b> Six {names} and you are back to the exact same mess. Nothing got lost.', '<b>Home again!</b> Six {names} and it is the exact same mess as before. Nothing lost, no cap.', '<b>Home again!</b> Six {names} and it is the same mess you started with. Nothing lost. Bet.'],
  'toy.odd.rl': ['The corner hopped to the other floor. One more brings it back.', 'The corner went to the other floor. One more and it is back.', 'The corner switched floors. One more brings it back.'],
  'toy.even.rl': ['Back in its own spot, but twisted one notch. Keep going.', 'Back in its spot but twisted one notch. Keep going.', 'Back in its spot, just twisted a notch. Keep going.'],
  'toy.odd.d': ['The corner dropped downstairs. One more brings it back up.', 'The corner went downstairs. One more and it is back up.', 'The corner went downstairs. One more brings it back.'],
  'toy.even.d': ['Back on top, twisted one notch. This is exactly how the last step works.', 'Back on top, twisted one notch. Lowkey this is the whole last step.', 'Back on top, twisted a notch. This is the entire last step, btw.'],
  'toy.n1': ['It looks scrambled. It is not.', 'It looks cooked. It is not cooked.', 'Looks like chaos. It is not.'],
  'toy.n2': ['Keep going.', 'Keep going.', 'Keep going.'],
  'toy.n3': ['Halfway home.', 'Halfway. Trust.', 'Halfway home.'],
  'toy.n4': ['Trust it.', 'Trust the process.', 'Trust the process.'],
  'toy.n5': ['One more.', 'One more. Lock in.', 'One more, bestie.'],

  // ---- Lesson page ----
  'lesson.tag': ['Lesson {n} of 7', 'Lesson {n} of 7', 'Lesson {n} of 7'],
  'lesson.goal.h': ['The goal', 'The goal', 'The goal'],
  'lesson.look.h': ['Look for', 'Look for', 'Look for'],
  'lesson.do.h': ['Then do', 'Then do', 'Then do'],
  'lesson.practice.h': ['Practice', 'Practice', 'Practice'],
  'lesson.practice.sub': [
    "A fresh scramble, already solved up to this step. Pink is the piece to watch. The dashed box is where it's headed.",
    "Fresh scramble, already solved up to this step. Pink = the piece to watch. Dashed box = where it's going.",
    "Fresh scramble, already solved up to this step. Pink is the main character. The dashed box is where it's headed.",
  ],
  'lesson.new': ['New scramble', 'New scramble', 'New scramble'],
  'lesson.coach.on': ['Coach: on', 'Coach: on', 'Coach: on'],
  'lesson.coach.off': ['Coach: off', 'Coach: off', 'Coach: off'],
  'lesson.doone': ['Do one for me', 'Do one for me', 'Do one for me'],
  'lesson.idle': ['Pink is the piece to watch. Try it yourself first. If you get stuck, turn the coach on.', 'Pink is the piece to watch. Try it yourself first. Stuck? Turn the coach on, no shame.', 'Pink is the one to watch. Try it yourself first. Stuck? Coach on. No judgment.'],
  'lesson.done': ['Done! That step is finished. Go again, or move on.', 'Done! You locked in. Go again or move on.', 'Done! You understood the assignment. Go again or move on.'],
  'lesson.done7': ['That is a solved cube. You did that.', 'Chat. That is a SOLVED CUBE. You did that. Aura +1000.', 'That is a solved cube and YOU did that. Main character moment.'],
  'lesson.earlier': ['An earlier step got bumped ({step}). Fix that first, or hit Undo.', 'Oof, an earlier step got bumped ({step}). Fix that first, or hit Undo.', 'Oop, an earlier step got bumped ({step}). Fix that first, or Undo.'],
  'lesson.win': ['Nailed it!', 'W!', 'Slay!'],
  'lesson.win7': ['Solved!', 'SOLVED!', 'Solved!'],
  'lesson.badge': ['You earned the {name} badge.', 'You got the {name} badge. Aura +1000.', 'The {name} badge is yours. Iconic.'],
  'lesson.badge.again': ['Another one in the bag.', 'Another W.', 'And another one.'],
  'lesson.again': ['Go again', 'Go again', 'Go again'],
  'lesson.next': ['Next: {name} →', 'Next: {name} →', 'Next: {name} →'],
  'lesson.tosolve': ['Solve a whole cube →', 'Solve a whole cube →', 'Solve a whole cube →'],
  'lesson.tosolve.short': ['Solve Along →', 'Solve Along →', 'Solve Along →'],

  // ---- Lesson 1: Daisy ----
  'l1.goal': ['Four white edges around the yellow center, like petals.', 'Four white edges around the yellow center. It is giving daisy.', 'Four white edges around the yellow center. A daisy. Cute.'],
  'l1.look1': ['White edge in the middle row: turn the side next to it and it swings up.', 'White edge in the middle row: turn the side next to it and it swings up top.', 'White edge in the middle row: turn the side next to it and up it goes.'],
  'l1.look2': ['White on the bottom (this picture is looking at the bottom): turn that side twice.', 'White on the bottom (this pic is looking at the bottom): turn that side twice.', 'White on the bottom (this pic is the bottom): turn that side twice.'],
  'l1.look3': ['White facing sideways: turn that side once. Now it is in the middle row, like the first picture.', 'White facing sideways: turn that side once. Now it is in the middle row, same as the first pic.', 'White facing sideways: turn that side once. Now it is the first picture.'],
  'l1.r1': ['Find a white edge', 'Find a white edge', 'Find a white edge'],
  'l1.r2': ['Slide the top so an empty petal spot is waiting', 'Slide the top so an empty petal spot is waiting', 'Slide the top so an empty petal spot is waiting'],
  'l1.r3': ['Turn the side to swing it up', 'Turn the side to swing it up', 'Turn the side to swing it up'],
  'l1.morgan': [
    'There is no recipe here. Get the white edges to the top one at a time, and before each turn slide the top so you are not knocking out a petal you already placed.',
    "Don't think. Just get the white edges up top. Slide the top first so you never yeet a petal you already have.",
    "No thoughts, just petals. Get the white edges up top, and slide the top first so you don't knock one out.",
  ],
  'l1.cheat': ['Find a white edge. Slide the top so an empty petal spot is waiting. Turn the side to swing it up.'],

  // ---- Lesson 2: White cross ----
  'l2.goal': ['A white cross on the bottom (shown from underneath), and every arm matches the center on its side.', 'A white cross on the bottom (pic is from underneath), and every arm matches its side.', 'A white cross on the bottom (shown from underneath), every arm matching its side.'],
  'l2.look1': ["The petal's side color doesn't match the center under it: slide the top.", "The petal's side color doesn't match the center under it: slide the top.", "The petal's side color doesn't match the center under it: slide the top."],
  'l2.look2': ['Colors match: turn that side twice. Down it goes.', 'Colors match: turn that side twice. Down it goes.', 'Colors match: turn that side twice. Down it goes.'],
  'l2.r1': ["Slide the top until a petal's side matches its center", "Slide the top until a petal's side matches its center", "Slide the top until a petal's side matches its center"],
  'l2.r2': ['Turn that side twice', 'Turn that side twice', 'Turn that side twice'],
  'l2.r3': ['Do it for all four petals', 'Do it for all four petals', 'Do it for all four petals'],
  'l2.morgan': [
    'Each petal has a second color on its side. Slide the top until that color sits over the matching center, then turn that face twice. A half turn carries the petal straight to the bottom without disturbing the others.',
    'Spin the petal till the colors match, then flip it down. Four times. Lowkey the easiest step.',
    'Spin the petal till the colors match, then flip it down. Four times. Bet.',
  ],
  'l2.cheat': ["Slide the top until a petal's side color matches its center. Turn that side twice. Four times."],

  // ---- Lesson 3: White corners ----
  'l3.goal': ['The whole white layer is done, and the side colors line up.', 'The whole white layer is done and the sides line up.', 'The whole white layer, done, sides matching.'],
  'l3.case': ['White faces {dir}: Righty ×{k}', 'White faces {dir}: Righty ×{k}', 'White faces {dir}: Righty ×{k}'],
  'l3.dir.up': ['up', 'up', 'up'],
  'l3.dir.front': ['toward you', 'toward you', 'toward you'],
  'l3.dir.right': ['right', 'right', 'right'],
  'l3.stuck': ['Stuck in the bottom? Hold it at front-right and Righty. It pops up, or twists into place.', 'Stuck in the bottom? Hold it at front-right and Righty. It pops up or twists in.', 'Stuck in the bottom? Hold it at front-right and Righty. It pops up or twists in.'],
  'l3.r1': ["Hold the corner's home at front-right", "Hold the corner's home at front-right", "Hold the corner's home at front-right"],
  'l3.r2': ['Stash the corner on top, right above its home', 'Stash the corner on top, right above its home', 'Stash the corner on top, right above its home'],
  'l3.r3': ['Righty until it drops in, white down', 'Righty until it drops in, white down', 'Righty until it drops in, white down'],
  'l3.morgan': [
    'Park the corner directly above its home, then repeat Righty. Every Righty swaps the corner between the top and its home and twists it one notch, so within five tries it lands white-side-down. You do not have to count. Just stop when it looks right.',
    "Stash the corner above its home, then Righty till it drops in. Could be 1, 3 or 5. Don't count. Just look.",
    "Stash the corner above its home, then Righty until it drops in. 1, 3 or 5 times. Don't count, just vibe check it.",
  ],
  'l3.cheat': ["Hold the corner's home at front-right. Stash the corner above it. Righty until it drops in (1, 3 or 5)."],

  // ---- Lesson 4: Middle edges ----
  'l4.goal': ['The bottom two layers are done.', 'Bottom two layers: done.', 'Bottom two layers, done.'],
  'l4.look1': ['Upside-down T, and the top color matches the RIGHT side: it goes right.', 'Upside-down T, and the top color matches the RIGHT side: it goes right.', 'Upside-down T, and the top color matches the RIGHT side: it goes right.'],
  'l4.look2': ['Top color matches the LEFT side: it goes left.', 'Top color matches the LEFT side: it goes left.', 'Top color matches the LEFT side: it goes left.'],
  'l4.t1': ['Goes right', 'Goes right', 'Goes right'],
  'l4.t2': ['Goes left', 'Goes left', 'Goes left'],
  'l4.r1': ['Stash it away, to the left', 'Stash it away, to the left', 'Stash it away, to the left'],
  'l4.r2': ['Stash it away, to the right', 'Stash it away, to the right', 'Stash it away, to the right'],
  'l4.morgan': [
    'Line the edge up over its matching center to make an upside-down T. Push it AWAY from the side it belongs on. The Righty lifts the corner below out to meet it, and after you turn the cube the Lefty drops the two back in as a pair.',
    'Make the T. Push the edge away from where it wants to go. Then Righty, turn, Lefty. Other side? Lefty, turn, Righty. It is giving teamwork.',
    'Make the T. Push the edge away from where it wants to go. Righty, turn, Lefty. Other side? Lefty, turn, Righty. The edge and corner are besties now.',
  ],
  'l4.cheat': ['Make the upside-down T. Goes right: Stash ←, Righty, Turn cube ←, Lefty. Goes left: Stash →, Lefty, Turn cube →, Righty.'],

  // ---- Lesson 5: Yellow cross ----
  'l5.goal': ['A yellow cross on top. The corners can be anything.', 'A yellow cross on top. Ignore the corners.', 'A yellow cross on top. Corners are not invited yet.'],
  'l5.look1': ['Dot: Hug three times, fixing the hold each time.', 'Dot: Hug three times (fix the hold each time).', 'Dot: Hug three times, fixing the hold each time.'],
  'l5.look2': ['L: put it in the back-left corner, then Hug twice.', 'L: put it in the back-left corner, then Hug twice.', 'L: back-left corner, then Hug twice.'],
  'l5.look3': ['Line: lay it flat, left to right, then Hug once.', 'Line: lay it flat, left to right, then Hug once.', 'Line: flat, left to right, then Hug once.'],
  'l5.r1': ['Slide the top: L to the back-left, or line flat', 'Slide the top: L to the back-left, or line flat', 'Slide the top: L to the back-left, or line flat'],
  'l5.r3': ['Look again', 'Look again', 'Look again'],
  'l5.morgan': [
    'Only look at the yellow edges on top. Each Hug moves you one stage along: dot, then L, then line, then cross. The Hug flips two edges at a time, which is why the L has to sit in the back-left and the line has to lie flat.',
    'Dot, L, line, cross. L goes in the back-left, line goes flat. Hug. That is it. That is the step.',
    'Dot, L, line, cross. L in the back-left, line flat. Hug. It is the simplicity for me.',
  ],
  'l5.cheat': ['L in the back-left, or line flat. Hug. Look again.'],

  // ---- Lesson 6: Everybody to their spot ----
  'l6.goal': ['Every yellow piece sits between its own colors. Corners can still be twisted.', 'Every yellow piece is between its own colors. Twisted corners are fine for now.', 'Every yellow piece between its own colors. Twisted corners are fine, we fix that next.'],
  'l6.look1': ['Edges first. Slide the top until exactly ONE edge matches its center. Hold that one at the back.', 'Edges first. Slide the top till exactly ONE edge matches its center. Hold that one at the back.', 'Edges first. Slide the top until exactly ONE edge matches. That one goes to the back.'],
  'l6.look2': ['Then corners. Find ONE corner that sits between its own colors (twisted is fine). Hold it at front-right.', 'Then corners. Find ONE corner sitting between its own colors (twisted is fine). Hold it at front-right.', 'Then corners. Find ONE corner between its own colors (twisted is fine). Front-right it goes.'],
  'l6.t1': ['Edge shuffle (good edge in back)', 'Edge shuffle (good edge in back)', 'Edge shuffle (good edge in back)'],
  'l6.t2': ['Corner shuffle (good corner front-right)', 'Corner shuffle (good corner front-right)', 'Corner shuffle (good corner front-right)'],
  'l6.morgan': [
    'Both shuffles leave one piece alone and rotate the other three, so park the piece that is already right (edge at the back, corner at front-right) and shuffle. If the three are still wrong, they just need one more trip around: park it again and repeat. If nothing is right yet, shuffle once from anywhere and something will be.',
    'One piece already right? Park it and shuffle the other three. Still wrong? Park it again, shuffle again. None right? Shuffle anyway, then look. Lowkey a carousel.',
    'One piece already right? Park it, shuffle the other three. Still wrong? Park and shuffle again. None right? Shuffle anyway and look. Bet.',
  ],
  'l6.cheat': ['Edges: one good edge at the back, then Big Righty, Turn cube ←, Big Lefty. Corners: one good corner at front-right, then Righty ×3, Turn cube ←, Lefty ×3.'],

  // ---- Lesson 7: Twist the corners ----
  'l7.goal': ['Solved.', 'Solved. That is the goal.', 'Solved. Period.'],
  'l7.look1': ['A corner with yellow on its side, at front-right: Downy until yellow faces up (2 or 4).', 'A corner with yellow on its side, at front-right: Downy till yellow faces up (2 or 4).', 'A corner with yellow on its side, at front-right: Downy until yellow is up (2 or 4).'],
  'l7.look2': ['Halfway through, the bottom looks wrecked. That is normal. It fixes itself.', 'Halfway through the bottom looks cooked. That is normal. It fixes itself.', 'Halfway through the bottom is a mess. Normal. It fixes itself.'],
  'l7.r1': ['until yellow faces up', 'until yellow faces up', 'until yellow faces up'],
  'l7.r2': ['Slide ONLY the top to bring the next twisted corner', 'Slide ONLY the top to bring the next twisted corner', 'Slide ONLY the top to bring the next twisted corner'],
  'l7.r3': ['Repeat. Then slide the top home', 'Repeat. Then slide the top home', 'Repeat. Then slide the top home'],
  'l7.x': ['2 or 4', '2 or 4', '2 or 4'],
  'l7.morgan': [
    'Two Downys twist the front-right corner one notch and scramble part of the bottom. Six Downys undo themselves, and the twists you owe always add up to a multiple of six, so the bottom comes back on its own as long as you only slide the top between corners. Never turn the whole cube in this step.',
    "It's gonna look cooked. Don't panic and don't turn the cube. Downy till yellow's up, slide the top, next corner. Then it just... fixes itself. Skibidi magic.",
    "It's going to look wrecked. Don't panic, don't turn the cube. Downy till yellow's up, slide the top, next corner. Then it fixes itself and you slay.",
  ],
  'l7.cheat': ['Twisted corner at front-right: Downy ×2 or ×4 until yellow is up. Slide ONLY the top to the next one. Repeat, then slide the top home.'],

  // ---- Solver narration ----
  'say.daisy.free': ['Slide the top until an empty petal spot is waiting, so you do not knock out a petal.', 'Slide the top till an empty petal spot is waiting. Protect the petals.', 'Slide the top until an empty petal spot is waiting. We protect the petals.'],
  'say.daisy.swing': ['Turn the {face} side so the white edge swings up into the daisy.', 'Turn the {face} side. The white edge swings up into the daisy. W.', 'Turn the {face} side and the white edge swings right into the daisy.'],
  'say.daisy.flip': ['Turn the {face} side twice. A half turn carries the white edge from the bottom straight to the top.', 'Turn the {face} side twice. White edge goes bottom to top, zoom.', 'Turn the {face} side twice. White edge goes from the bottom straight to the top.'],
  'say.daisy.side': ['White is facing sideways. Turn the {face} side once to bring the edge to the middle row, where one more turn can lift it.', 'White is facing sideways. Turn the {face} side once so it lands in the middle row.', 'White is facing sideways. Turn the {face} side once to drop it into the middle row.'],
  'say.cross.spin': ['Slide the top until the {c} petal sits above the {c} center.', 'Slide the top till the {c} petal is above the {c} center.', 'Slide the top until the {c} petal is over the {c} center.'],
  'say.cross.spin2': ['Slide the top twice so the {c} petal sits above the {c} center.', 'Slide the top twice. {c} petal over the {c} center.', 'Slide the top twice so the {c} petal is over the {c} center.'],
  'say.cross.drop': ['The colors match. Turn the {c} side twice and the petal drops to the bottom.', 'Colors match. Turn the {c} side twice and the petal drops down. Clean.', 'Colors match. Turn the {c} side twice and the petal drops. Slay.'],
  'say.corner.hold': ['This corner is white-{a}-{b}. Turn the cube so its home, between the {a} and {b} centers, is at front-right.', 'This corner is white-{a}-{b}. Turn the cube so its home (between the {a} and {b} centers) is at front-right.', 'This corner is white-{a}-{b}. Turn the cube so its home, between {a} and {b}, is at front-right.'],
  'say.corner.stash': ['Stash the corner on top, right above its home.', 'Stash the corner on top, right above its home.', 'Stash the corner on top, right above its home.'],
  'say.corner.righty': ['Righty ×{n}. Each Righty swaps the corner between the top and its home and twists it a notch. Stop when it is in with white facing down.', 'Righty ×{n}. Keep going till it drops in with white facing down. Lock in.', 'Righty ×{n}. Keep going until it drops in, white facing down.'],
  'say.corner.stuck': ['This white corner is stuck in the bottom. Turn the cube so it is at front-right.', 'This white corner is stuck in the bottom. Turn the cube so it is at front-right.', 'This white corner is stuck in the bottom. Turn the cube so it is at front-right.'],
  'say.corner.twisted': ['Right spot, but twisted. Righty ×{n} twists it in place until white faces down.', 'Right spot but twisted. Righty ×{n} till white faces down.', 'Right spot, wrong twist. Righty ×{n} until white faces down.'],
  'say.corner.pop': ['Wrong spot. One Righty pops it up to the top so you can place it properly.', 'Wrong spot. One Righty pops it up top. Then we fix it.', 'Wrong spot. One Righty pops it up top so we can redo it.'],
  'say.mid.t': ["Slide the top until the edge's side color sits on the {c} center. It makes an upside-down T.", "Slide the top till the edge's side color is on the {c} center. Upside-down T.", "Slide the top until the edge's side color is on the {c} center. That is your upside-down T."],
  'say.mid.t2': ["Slide the top twice so the edge's side color sits on the {c} center. It makes an upside-down T.", "Slide the top twice. Edge's side color on the {c} center. Upside-down T.", "Slide the top twice so the edge's side color is on the {c} center. Upside-down T."],
  'say.mid.face': ['Turn the cube so that T faces you.', 'Turn the cube so the T faces you.', 'Turn the cube so the T faces you.'],
  'say.mid.stashL': ['It belongs on the right, so stash it away to the left. That leaves room for its corner to come up.', 'It belongs on the right, so stash it away to the LEFT. Opposite day.', 'It belongs on the right, so stash it to the left. Opposites.'],
  'say.mid.stashR': ['It belongs on the left, so stash it away to the right. That leaves room for its corner to come up.', 'It belongs on the left, so stash it away to the RIGHT. Opposite day.', 'It belongs on the left, so stash it to the right. Opposites.'],
  'say.mid.righty1': ['Righty. This lifts the corner out of the bottom to meet the edge.', 'Righty.', 'Righty.'],
  'say.mid.lefty1': ['Lefty. This lifts the corner out of the bottom to meet the edge.', 'Lefty.', 'Lefty.'],
  'say.mid.turnL': ['Turn the cube so the right side faces you.', 'Turn the cube so the right side faces you.', 'Turn the cube so the right side faces you.'],
  'say.mid.turnR': ['Turn the cube so the left side faces you.', 'Turn the cube so the left side faces you.', 'Turn the cube so the left side faces you.'],
  'say.mid.lefty2': ['Lefty. The edge and its corner drop in together.', 'Lefty. Edge and corner drop in together. Duo queue.', 'Lefty. The edge and its corner drop in together. Besties.'],
  'say.mid.righty2': ['Righty. The edge and its corner drop in together.', 'Righty. Edge and corner drop in together. Duo queue.', 'Righty. The edge and its corner drop in together. Besties.'],
  'say.mid.stuck': ['This edge is stuck in the middle row. Turn the cube so it is at front-right.', 'This edge is stuck in the middle row. Turn the cube so it is at front-right.', 'This edge is stuck in the middle row. Turn the cube so it is at front-right.'],
  'say.mid.pop1': ['Run the recipe once to pop it out. Stash,', 'Run the recipe once to pop it out. Stash,', 'Run the recipe once to pop it out. Stash,'],
  'say.mid.pop2': ['Righty,', 'Righty,', 'Righty,'],
  'say.mid.pop3': ['turn the cube,', 'turn the cube,', 'turn the cube,'],
  'say.mid.pop4': ['Lefty. Now it is on top where you can use it.', 'Lefty. Now it is on top where we can use it.', 'Lefty. Now it is up top and ready.'],
  'say.yc.L': ['You have a yellow L. Slide the top until the L sits in the back-left corner.', 'You got a yellow L. Slide the top till the L is in the back-left corner.', 'You have a yellow L. Slide the top until it is in the back-left corner.'],
  'say.yc.line': ['You have a yellow line. Slide the top until the line goes left to right.', 'You got a yellow line. Slide the top till it goes left to right.', 'You have a yellow line. Slide the top until it goes left to right.'],
  'say.yc.hug.dot': ['Just a yellow dot. Hug. That flips two edges and gives you an L.', 'Just a yellow dot. Hug.', 'Just a yellow dot. Hug it out.'],
  'say.yc.hug.L': ['L in the back-left. Hug. That turns it into a line.', 'L in the back-left. Hug.', 'L in the back-left. Hug.'],
  'say.yc.hug.line': ['The line goes left to right. Hug, and the cross shows up.', 'Line goes left to right. Hug, and the cross shows up. It is giving progress.', 'Line goes left to right. Hug, and there is your cross. Slay.'],
  'say.pl.e.all': ['Slide the top until all four edges match their centers.', 'Slide the top till all four edges match their centers.', 'Slide the top until all four edges match their centers.'],
  'say.pl.e.none1': ['You can only get zero or two edges to match. Do the edge shuffle from anywhere, and afterward exactly one will match. Big Righty,', 'You can only get zero or two edges to match. Do the edge shuffle from anywhere: Big Righty,', 'You can only get zero or two edges to match. Edge shuffle from anywhere: Big Righty,'],
  'say.pl.turn': ['turn the cube,', 'turn the cube,', 'turn the cube,'],
  'say.pl.e.none3': ['Big Lefty. Now look again.', 'Big Lefty. Now look again.', 'Big Lefty. Now look again.'],
  'say.pl.e.one': ['Slide the top until exactly one edge matches its center.', 'Slide the top till exactly ONE edge matches its center.', 'Slide the top until exactly one edge matches its center.'],
  'say.pl.e.one2': ['Slide the top twice so exactly one edge matches its center.', 'Slide the top twice. Exactly ONE edge should match.', 'Slide the top twice so exactly one edge matches.'],
  'say.pl.e.back': ['Turn the cube so the matching edge is at the back. The shuffle leaves the back edge alone.', 'Turn the cube so the matching edge is at the back. It is safe there.', 'Turn the cube so the matching edge is at the back. It stays put there.'],
  'say.pl.e.go1': ['Keep that matching edge at the back. Edge shuffle: Big Righty,', 'Keep that matching edge at the back. Edge shuffle: Big Righty,', 'Matching edge stays at the back. Edge shuffle: Big Righty,'],
  'say.pl.e.go3': ['Big Lefty. The other three edges traded places.', 'Big Lefty. The other three edges just traded places. Musical chairs.', 'Big Lefty. The other three edges traded places.'],
  'say.pl.c.none1': ['No corner sits between its own colors yet. Do the corner shuffle from anywhere, and afterward one will. Righty ×3,', 'No corner is between its own colors yet. Corner shuffle from anywhere: Righty ×3,', 'No corner is between its own colors yet. Corner shuffle from anywhere: Righty ×3,'],
  'say.pl.c.none3': ['Lefty ×3. Now look again.', 'Lefty ×3. Now look again.', 'Lefty ×3. Now look again.'],
  'say.pl.c.hold': ['One corner already sits between its own colors (twisted is fine). Turn the cube so it is at front-right. The shuffle leaves that corner alone.', 'One corner is already between its own colors (twisted is fine). Turn the cube so it is at front-right.', 'One corner is already between its own colors (twisted is fine). Turn the cube so it is at front-right.'],
  'say.pl.c.go1': ['Keep that corner at front-right. Corner shuffle: Righty ×3,', 'Keep that corner at front-right. Corner shuffle: Righty ×3,', 'That corner stays at front-right. Corner shuffle: Righty ×3,'],
  'say.pl.c.go3': ['Lefty ×3. The other three corners traded places.', 'Lefty ×3. The other three corners traded places. Musical chairs again.', 'Lefty ×3. The other three corners traded places.'],
  'say.tw.finish': ['One more Downy to finish the pair. Downys only count in twos.', 'One more Downy to finish the pair.', 'One more Downy to finish the pair.'],
  'say.tw.first': ['Slide the top until a corner with yellow on its side is at front-right.', 'Slide the top till a corner with yellow on its side is at front-right.', 'Slide the top until a corner with yellow on its side is at front-right.'],
  'say.tw.next': ['Slide ONLY THE TOP to bring the next twisted corner to front-right. The bottom looks wrecked. Leave it alone; the remaining Downys will repair it.', 'Slide ONLY THE TOP to bring the next twisted corner to front-right. The bottom looks cooked. Do NOT touch it. Trust.', 'Slide ONLY THE TOP to bring the next twisted corner to front-right. The bottom is a mess. Leave it. Trust the process.'],
  'say.tw.downy': ["Downy ×{n}, until this corner's yellow faces up. Every two Downys twist it one notch.", "Downy ×{n}, till this corner's yellow faces up.", "Downy ×{n}, until this corner's yellow faces up."],
  'say.tw.last': ['Last move. Slide the top home.', 'Last move. Slide the top home. Chat, we did it.', 'Last move. Slide the top home. Ate that.'],

  // ---- Solve Along ----
  'solve.tag': ['The real thing', 'The real thing', 'The real thing'],
  'solve.h1': ['Solve Along', 'Solve Along', 'Solve Along'],
  'solve.lede': ['Scramble your real cube the same way, then follow along one move at a time.', 'Scramble your real cube the same way, then follow along one move at a time. Full send.', 'Scramble your real cube the same way, then follow along, one move at a time.'],
  'solve.s1.h': ['1. Scramble your cube like this', '1. Scramble your cube like this', '1. Scramble your cube like this'],
  'solve.s1.hold': ['Start solved. Hold it with {yellow} and {green}.', 'Start solved. Hold it with {yellow} and {green}.', 'Start solved. Hold it with {yellow} and {green}.'],
  'solve.yellow': ['yellow on top', 'yellow on top', 'yellow on top'],
  'solve.green': ['green facing you', 'green facing you', 'green facing you'],
  'solve.s1.legend': ['↑ ↓ are how the front of that side moves. ↻ is clockwise as you look at the front. Notation, if you like it:', '↑ ↓ = how the front of that side moves. ↻ = clockwise from the front. Nerd notation:', '↑ ↓ are how the front of that side moves. ↻ is clockwise from the front. Notation, if that is your thing:'],
  'solve.new': ['New scramble', 'New scramble', 'New scramble'],
  'solve.paintbtn': ['My cube is already scrambled', 'My cube is already cooked', 'My cube is already scrambled'],
  'solve.s2.h': ['2. Then follow along below', '2. Then follow along below', '2. Then follow along below'],
  'solve.back': ['← Back', '← Back', '← Back'],
  'solve.back.tip': ['Left arrow key', 'Left arrow key', 'Left arrow key'],
  'solve.play': ['Play', 'Play', 'Play'],
  'solve.pause': ['Pause', 'Pause', 'Pause'],
  'solve.play.tip': ['Space bar', 'Space bar', 'Space bar'],
  'solve.next': ['Next →', 'Next →', 'Next →'],
  'solve.next.tip': ['Right arrow key', 'Right arrow key', 'Right arrow key'],
  'solve.speed': ['Speed', 'Speed', 'Speed'],
  'solve.slow': ['Slow', 'Slow', 'Slow'],
  'solve.normal': ['Normal', 'Normal', 'Normal'],
  'solve.fast': ['Fast', 'Fast', 'Fast'],
  'solve.where': ['Move {i} of {n}', 'Move {i} of {n}', 'Move {i} of {n}'],
  'solve.step': ['Step {n}: {name}', 'Step {n}: {name}', 'Step {n}: {name}'],
  'solve.solved': ['<b>Solved!</b> Scramble it again. It gets faster every time.', '<b>SOLVED!</b> Aura +1000. Scramble it again, it gets faster every time.', '<b>Solved!</b> You ate that. Scramble it again, it gets faster every time.'],
  'solve.already': ['This cube is already solved. Hit New scramble.', 'This cube is already solved lol. Hit New scramble.', 'This cube is already solved. Hit New scramble.'],
  'solve.yours.h': ['Solving your cube', 'Solving your cube', 'Solving your cube'],
  'solve.yours.hold': ['Hold it with {yellow} and {green}, then follow along below.', 'Hold it with {yellow} and {green}, then follow along below.', 'Hold it with {yellow} and {green}, then follow along below.'],
  'solve.yours.new': ['New scramble instead', 'New scramble instead', 'New scramble instead'],
  'solve.yours.again': ['Paint again', 'Paint again', 'Paint again'],
  'paint.h': ['Paint your cube', 'Paint your cube', 'Paint your cube'],
  'paint.how': [
    'Hold it with the <b>yellow center on top</b> and the <b>green center facing you</b>. Pick a color, then tap stickers. For the back, turn the cube around like a globe and paint what you see.',
    'Hold it with the <b>yellow center on top</b> and the <b>green center facing you</b>. Pick a color, tap stickers. For the back, spin the cube around like a globe and paint what you see.',
    'Hold it with the <b>yellow center on top</b> and the <b>green center facing you</b>. Pick a color, tap stickers. For the back, spin it like a globe and paint what you see.',
  ],
  'paint.ok': ['Looks like a real cube. Good to go.', 'That is a real cube. We are so back.', 'That is a real cube. Bet.'],
  'paint.left': ['{n} stickers left to paint.', '{n} stickers left to paint.', '{n} stickers left to paint.'],
  'paint.go': ['Solve this cube', 'Solve this cube', 'Solve this cube'],
  'paint.clear': ['Clear', 'Clear', 'Clear'],
  'paint.cancel': ['Never mind', 'Never mind', 'Never mind'],
  'paint.count': ['There are {n} {color} stickers. There should be 9.', 'There are {n} {color} stickers. Should be 9. Sus.', 'There are {n} {color} stickers. It should be 9.'],
  'paint.centers': ['Two centers have the same color.', 'Two centers have the same color.', 'Two centers have the same color.'],
  'paint.noreal': ['No real {where} is {names}.', 'No real {where} is {names}. Double-check that one.', 'No real {where} is {names}. Double-check that one.'],
  'paint.twice': ['The {names} {where} shows up twice.', 'The {names} {where} shows up twice.', 'The {names} {where} shows up twice.'],
  'paint.mirror': ['The {names} corner is a mirror image. Check its colors.', 'The {names} corner is a mirror image. Check its colors.', 'The {names} corner is a mirror image. Check its colors.'],
  'paint.flip': ['One edge is flipped. Double-check the edges.', 'One edge is flipped. Double-check the edges.', 'One edge is flipped. Double-check the edges.'],
  'paint.twist': ['One corner is twisted. Double-check the corners.', 'One corner is twisted. Double-check the corners.', 'One corner is twisted. Double-check the corners.'],
  'paint.swap': ['Two pieces are swapped. Double-check what you entered.', 'Two pieces are swapped. Double-check what you put in.', 'Two pieces are swapped. Double-check what you entered.'],

  // ---- Cheat sheet ----
  'cheat.print': ['Print this', 'Print this', 'Print this'],
  'cheat.h1': ['Cheat sheet', 'Cheat sheet', 'Cheat sheet'],
  'cheat.lede': ['Yellow on top, white on the bottom, the whole way. Only spin the cube like a globe.', 'Yellow on top, white on the bottom, the whole time. Only spin the cube like a globe.', 'Yellow on top, white on the bottom, the whole way. Only spin the cube like a globe.'],
};

// Fill {vars} into a string for one voice.
export function render(key, vars = {}, voice = 'grown') {
  const row = STRINGS[key];
  if (!row) return key;
  const text = row[COL[voice] ?? 0] ?? row[0];
  return text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
}
