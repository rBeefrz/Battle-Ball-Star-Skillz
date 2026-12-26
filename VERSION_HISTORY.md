# Version history

Newest first. Screenshots live in `docs/history/<version>/`.

## v0.2: into the garden, in 3D (26 December 2026)

The match, now drawn in real-time 3D.

- A walled back garden with pop-up goals, ivy, a patio and a washing line
- Six jointed characters built in code to match their design sheets: hair, faces, kits, boots and accessories
- Two new teams, the Hedge Hoppers and the Gate Crashers, replace the original four
- Smaller goals and no fixed keepers: the first player into their own box goes in goal, with keeper kit and gloves
- Mixamo movement: each player has their own run and celebration, shots differ from passes,
  and falls depend on which side the hit came from
- Keepers hold the ball in their gloves and throw it out
- Two tackles: a quick shoulder barge, or a long, risky slide with turbo held
- Wily limps for a moment after a knock
- A closer camera that zooms with the action, and players who watch the ball
- Glossy arcade lettering, scoreboard, menus and item icons in place of the pixel ones
- Solid bodies: players jostle and slip past each other instead of running through
- Big, bounding strides, with a different amount of bounce for each player
- Creased cotton shirts with stitching, blotchy skin, ribbed socks and strands in the hair, instead of one glossy plastic
- Faces that react: gritted teeth, grins, long faces and crossed-out eyes; and a number on every back
- In two-player games the camera pulls back to keep both people in the picture
- A How to play screen, a proper pause menu, and short tips the first time each one is useful
- Phones and tablets: a thumb stick, touch buttons, bigger menus and automatic pausing
- New sound: punchier kicks and tackles that carry on phone speakers, cheering voices, clapping and birdsong
- A lower wall on the near side, so it no longer hides legs or the ball

| | |
|---|---|
| ![Title screen with both garden teams in front of the wall](docs/history/v0.2/title.jpg) | ![Team selection with the six players](docs/history/v0.2/teams.jpg) |
| ![Gravy dives in goal as the Gate Crashers score](docs/history/v0.2/dive.jpg) | ![Scruff is flattened outside the box](docs/history/v0.2/tackle.jpg) |

## v0.1: the pixel version (26 December 2026)

The first playable game, with every picture and sound generated in code.

- 3-on-3 plus keepers in a walled cage, with bendable shots, one-timers and big hits
- Four teams, 12 outfield characters, seven items and five star shots
- One player, two-player versus, two-player co-op and CPU v CPU, at three difficulty levels
- Keyboard (QWERTY and AZERTY) and gamepad controls

| | |
|---|---|
| ![Title screen with all 12 characters lined up](docs/history/v0.1/title.png) | ![Team selection with character stats](docs/history/v0.1/teams.png) |
| ![A Titan-sized player celebrates a goal](docs/history/v0.1/goal.png) | ![Moth launches a Triple Take past shrunken opponents](docs/history/v0.1/star-shot.png) |

To play this exact version later:

```sh
git switch --detach 345b722
npm install
npm run dev
```

Then `git switch main` to come back.
