# Battle Ball: Star Skillz

Arcade 3-on-3 football in a walled garden. No referee, no throw-ins, big hits, bent shots and daft power-ups.

## Play

**In the browser:** https://rbeefrz.github.io/Battle-Ball-Star-Skillz/

Every push to `main` runs the tests and, if they pass, publishes `release/index.html` there. To update the public game, run
`npm run release` and commit the result.

**On your machine:** needs Node 22.18 or newer.

```sh
npm install
npm run dev      # http://localhost:5173, refresh the page to rebuild
npm run build    # one self-contained page in dist/index.html
npm run release  # the same page, saved in release/ for publishing
```

| Action | Player 1 (QWERTY / AZERTY) | Player 2 (QWERTY / AZERTY) | Gamepad |
|---|---|---|---|
| Move | WASD / ZQSD | Arrows | Left stick or d-pad |
| Pass, or switch player | F | `,` / `;` | A / Cross |
| Shoot (hold to charge), or hit | G | `.` / `:` | B or X / Circle or Square |
| Use item | H | `/` / `!` | Y / Triangle |
| Turbo | Left Shift | Right Shift | RB or RT / R1 or R2 |

On a phone or tablet, held sideways, drag your left thumb to move (push further for turbo) and use the buttons on the right.
Touch play is for one person.

With one player, both key sets work. `Esc` pauses. **How to play**, in the team select and pause menus, explains the controls,
moves, items and star shots, and short tips appear the first time each one is useful. `M` mutes.

- **Going in goal:** there is no fixed keeper. The first player into their own box puts on the gloves and keeps them until they leave it. While you are in goal, the hit button dives. You can hold the ball for four seconds.
- **Tackling:** the hit button is a quick shoulder barge. Hold turbo as you press it for a slide tackle: it goes much further and hits harder, but a miss leaves you on the grass.
- **Bend it:** keep steering just after you shoot. Pull away from the goal to lift the ball, push towards it to dip.
- **One-timers:** hold shoot while a pass is on its way, release when it arrives. Harder to save.
- **Star shots:** hits, passes, shots and saves fill the star meter. When it is full, a fully charged shot becomes that character's star shot.

See how the game has changed in the [version history](VERSION_HISTORY.md).

## How the code fits together

| Folder | Job |
|---|---|
| `src/sim` | The match itself: rules, physics, AI. Runs at a fixed 60 steps a second, is seeded, and never touches the browser. |
| `src/sim/tuning.ts` | Every number that affects feel or balance. |
| `src/scene` | The 3D world (three.js): garden, jointed characters, animation, camera. It only reads the match. |
| `tools/bakeMotion.mjs` | Turns Mixamo downloads into movement for our characters. See below. |
| `src/render`, `src/audio` | Text, icons, particles and sound, driven by `match.events`. |
| `src/input`, `src/ui` | Keyboard, gamepads and menus. |
| `src/data/teams.ts` | Teams, characters, stats. |
| `art/` | Optional `logo` and `icons` pictures that replace the built-in ones, and the [image brief](art/concepts/IMAGE_BRIEF.md). |

### Recorded movement

The game has its own simple animation. To use Mixamo movement on your computer instead, download the clips listed in
`tools/bakeMotion.mjs` as FBX (binary, without skin, 30 fps) into `art/source/`, run `npm run motion`, and refresh.
Neither the downloads nor the converted file belong in this public repository, so git ignores both. The movement only
ships inside the finished game, which is why the release is built on a computer that has the clips.

```sh
npm test           # behaviour tests
npm run typecheck
npm run balance    # 180 CPU v CPU matches, prints pacing figures per difficulty
```

### Credits

The lettering is [Lilita One](https://fonts.google.com/specimen/Lilita+One) by Juan Montoreano, used under the SIL Open
Font License. Its licence is published next to the game in `release/lettering-licence.txt`.
