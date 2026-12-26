# Version history

Newest first. Screenshots live in `docs/history/<version>/`.

## v0.2: into the garden, in 3D (26 December 2026, on the `3d` branch)

The match, now drawn in real-time 3D.

- A walled back garden with pop-up goals, ivy, a patio and a washing line
- Jointed bobblehead characters built in code, standing in until the final models arrive
- Two new teams, the Hedge Hoppers and the Gate Crashers, replace the original four
- Smaller goals and no fixed keepers: the first player into their own box goes in goal, with keeper kit and gloves
- Characters sculpted to match their design sheets: hair, faces, kits and boots
- Optional Mixamo movement (local builds only): each player has their own run and celebration, shots differ from passes,
  and falls depend on which side the hit came from
- Keepers hold the ball in their gloves and throw it out
- Animated running, kicking, shoulder charges, falls, dives and celebrations

| | |
|---|---|
| ![Title screen with both garden teams in front of the wall](docs/history/v0.2/title.jpg) | ![Stilts scores for the Gate Crashers](docs/history/v0.2/goal.jpg) |
| ![Gravy chases a rebound out of the box while Scruff takes over in goal](docs/history/v0.2/rush-goalie.jpg) | |
| ![Stilts fires a Comet Curl past frozen opponents](docs/history/v0.2/star-shot.jpg) | ![The Hedge Hoppers win 3-2](docs/history/v0.2/result.jpg) |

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
