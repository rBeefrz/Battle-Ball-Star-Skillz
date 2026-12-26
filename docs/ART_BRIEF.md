# Art brief

> **On hold:** the look is moving from pixel art to 3D bobbleheads. Use [art/concepts/IMAGE_BRIEF.md](../art/concepts/IMAGE_BRIEF.md) for new images.

The game draws everything in code until a picture replaces it. Save a file under the exact name below in `art/`, refresh, and it appears.
PNG, WebP and JPEG all work. **Pure magenta `#FF00FF` becomes transparent**, so ask for it as the background wherever the table says so.
Every picture is embedded in the page, so shrink files to roughly the sizes listed before adding them.

## Style block: paste at the start of every prompt

> 16-bit arcade pixel art, 1990s Amiga and Neo Geo sports game look, chunky big-headed cartoon footballers, thick dark purple outline (#180E26), flat bright colours with two-step shading, crisp hard pixel edges, no anti-aliasing, no gradients, no text, no watermark, no real brands, no real people.

## 1. First batch

| File | Save at | Background | Prompt (after the style block) |
|---|---|---|---|
| `logo.png` | about 640x240 | magenta | Drop "no text" from the style block. Game logo reading exactly "BATTLE BALL" in huge chunky yellow block capitals with red 3D extrusion, slightly arched, and "STAR SKILLZ" on a red ribbon beneath. A football with a star panel bursts through the second word. Flat solid #FF00FF background. |
| `title.png` | 640x360 | full picture | Wide title screen. Six big-headed footballers in red, blue, orange and purple kits charge towards the viewer across a floodlit caged pitch, flaming football in front, roaring crowd behind, orange sunburst sky. Keep the top 45% simple and uncluttered for a logo and the bottom 15% plain grass. |

## 2. Portraits

`art/portraits/<id>.png`, 124x124, square, full picture. Shared prompt, then the character line:

> Head-and-shoulders portrait, facing the viewer, huge head, strong attitude, plain flat background in the kit colour.

| File id | Character line |
|---|---|
| `brick` | Huge bald bruiser with tan skin, dented forehead, grim smile, red shirt with a cream chest stripe |
| `pepper` | Wiry grinning winger with light skin and an orange mohawk, red shirt with a cream chest stripe |
| `tugboat` | Stocky dark-skinned docker in a cream cap, toothpick in mouth, red shirt with a cream chest stripe |
| `zap` | Hyperactive kid with fair skin and spiky yellow hair, wide eyes, blue shirt with a yellow chest stripe |
| `ohmega` | Calm dark-skinned playmaker with a big black afro, one raised eyebrow, blue shirt with a yellow chest stripe |
| `static` | Aloof player with tan skin and long ice-blue hair, blue shirt with a yellow chest stripe |
| `magma` | Fierce brown-skinned striker with long flame-red hair, orange shirt with a maroon chest stripe |
| `spitz` | Cheeky fair-skinned player with a fluffy cream llama-like afro, cheeks puffed, orange shirt with a maroon chest stripe |
| `cinder` | Dark-skinned player with a glowing orange top bun, smouldering stare, orange shirt with a maroon chest stripe |
| `hex` | Sly trickster with tan skin and spiky mint-green hair, purple shirt with a mint chest stripe |
| `grim` | Pale hulking enforcer with black hair and a red headband, purple shirt with a mint chest stripe |
| `moth` | Quick dark-skinned player with a silver bun, sideways glance, purple shirt with a mint chest stripe |

## 3. Item icons

`art/icons/<id>.png`, 48x48, magenta background. Shared prompt: *Single game item icon, centred, bold silhouette readable at 24 pixels.*

`fireball` flaming football. `titan` flexing giant arm with a green up arrow. `shrink` purple ray gun with a down arrow. `freeze` ice crystal. `slick` spilled oil can. `magnet` red horseshoe magnet with sparks. `brick` small brick wall with a trowel.

## 4. Body animation

Image generators do not keep a character consistent across eight directions and many frames, so player bodies should come from 3D animation baked into sprites. Mixamo is the proposed source.

**Confirm first:** Mixamo's current terms, especially whether raw files may sit in a public repository. That is unverified, so `art/source/` and `*.fbx` are git-ignored.

Download one character with a big-headed or cartoon build, then these clips for it. Tick "In Place" wherever it is offered. Put the files in `art/source/`.

| Save as | Search Mixamo for | Used for |
|---|---|---|
| `character.fbx` | T-pose character, with skin | The body |
| `idle.fbx` | idle | Standing |
| `run.fbx` | running | Normal running |
| `sprint.fbx` | fast run, sprint | Turbo |
| `kick.fbx` | soccer kick, strike | Shots |
| `pass.fbx` | soccer pass | Passes |
| `hit.fbx` | shoulder charge, tackle | Hits |
| `fall.fbx` | knocked down, falling back | Being flattened |
| `getup.fbx` | getting up | Recovery |
| `dive.fbx` | goalkeeper dive | Keeper saves |
| `cheer.fbx` | victory, cheering | Goals |

The tool that bakes these into sprites is not written yet. It needs one real character and `run.fbx` to build against.
