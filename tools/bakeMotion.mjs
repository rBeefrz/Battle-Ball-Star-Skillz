/**
 * Turns Mixamo downloads into joint turns for our own figures: `npm run motion`.
 * Reads every FBX under art/source and writes art/source/motion.json. Both stay out of git.
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { AnimationMixer, Quaternion, Vector3 } from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

const SOURCE = 'art/source';
const OUTPUT = `${SOURCE}/motion.json`;
const FRAMES_PER_SECOND = 30;

/**
 * Which download plays which part. `travels` clips lose their sideways movement, because the match moves the player.
 * `sway` below 1 calms the rocking of the body, which big heads exaggerate.
 */
const CLIPS = {
  jog: { file: 'Jog Forward', travels: true },
  run: { file: 'Running', travels: true },
  sprint: { file: 'Fast Run', travels: true },
  plod: { file: 'Slow Run', travels: true },
  hobble: { file: 'Injured Run', travels: true, sway: 0.3 },
  swagger: { file: 'Drunk Run Forward', travels: true },
  pass: { file: 'Soccer Pass', travels: false },
  strike: { file: 'Strike Foward Jog', travels: true },
  slide: { file: 'Soccer Slide Tackle', travels: true },
  heavySlide: { file: 'Soccer Tackle 2', travels: true },
  flattened: { file: 'Soccer Tackle', travels: true },
  faceplant: { file: 'Fall Flat', travels: true },
  trip: { file: 'Soccer Trip', travels: true },
  keeperIdle: { file: 'Goalkeeper Idle', travels: false },
  catch: { file: 'Goalkeeper Catch', travels: true },
  throw: { file: 'Throw In', travels: true },
  dive: { file: 'Goalkeeper Diving Save', travels: true },
  cheer: { file: 'Victory Idle', travels: false },
  backflip: { file: 'Backflip', travels: false },
  chickenDance: { file: 'Chicken Dance', travels: false },
  hipHop: { file: 'Step Hip Hop Dance', travels: true },
};

/** Our joints in the order they are stored. `points` names the bone's far end, for limbs that hang down at rest. */
const JOINTS = [
  { bone: 'Hips' },
  { bone: 'Spine2', parent: 'Hips' },
  { bone: 'Head', parent: 'Spine2' },
  ...['Right', 'Left'].flatMap((side) => [
    { bone: `${side}Arm`, points: `${side}ForeArm`, parent: 'Spine2' },
    { bone: `${side}ForeArm`, points: `${side}Hand`, parent: `${side}Arm` },
  ]),
  ...['Right', 'Left'].flatMap((side) => [
    { bone: `${side}UpLeg`, points: `${side}Leg`, parent: 'Hips' },
    { bone: `${side}Leg`, points: `${side}Foot`, parent: `${side}UpLeg` },
  ]),
];

const DOWN = new Vector3(0, -1, 0);
const round = (value) => Math.round(value * 1000) / 1000;

function boneFinder(skeleton) {
  return (name) => {
    const bone = skeleton.getObjectByName(`mixamorig${name}`);
    if (!bone) throw new Error(`This download has no ${name} bone; was it made with a Mixamo character?`);
    return bone;
  };
}

/** For each joint, the turn that takes our resting figure to Mixamo's T-pose, undone from the bone's own axes. */
function measureRest(bone) {
  return new Map(JOINTS.map(({ bone: name, points }) => {
    const undoRest = bone(name).getWorldQuaternion(new Quaternion()).invert();
    if (!points) return [name, undoRest];
    const direction = bone(points).getWorldPosition(new Vector3()).sub(bone(name).getWorldPosition(new Vector3())).normalize();
    return [name, undoRest.multiply(new Quaternion().setFromUnitVectors(DOWN, direction))];
  }));
}

function sampleJoints(bone, rest) {
  const turns = new Map(JOINTS.map(({ bone: name }) =>
    [name, bone(name).getWorldQuaternion(new Quaternion()).multiply(rest.get(name))]));
  return JOINTS.flatMap(({ bone: name, parent }) => {
    const turn = turns.get(name).clone();
    if (parent) turn.premultiply(turns.get(parent).clone().invert());
    return turn.toArray().map(round);
  });
}

/** Draws the pelvis and spine towards their average turn over the whole clip. */
function calmBody(frames, sway) {
  for (const first of [0, 4]) {
    const turns = frames.map((frame) => new Quaternion().fromArray(frame.turns, first));
    const sum = turns.reduce((total, turn) => {
      const sign = Math.sign(turn.dot(turns[0])) || 1;
      return total.map((value, index) => value + sign * turn.toArray()[index]);
    }, [0, 0, 0, 0]);
    const average = new Quaternion(...sum).normalize();
    frames.forEach((frame, index) => frame.turns.splice(first, 4, ...average.clone().slerp(turns[index], sway).toArray().map(round)));
  }
}

async function bake({ file, travels, sway = 1 }, path) {
  const bytes = await readFile(path);
  const skeleton = new FBXLoader().parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '');
  const [animation] = skeleton.animations;
  if (!animation) throw new Error(`${file} holds no animation`);
  skeleton.updateMatrixWorld(true);
  const bone = boneFinder(skeleton);
  const rest = measureRest(bone);
  const hipHeight = bone('Hips').getWorldPosition(new Vector3()).y;
  const mixer = new AnimationMixer(skeleton);
  mixer.clipAction(animation).play();

  const frameCount = Math.round(animation.duration * FRAMES_PER_SECOND);
  const frames = Array.from({ length: frameCount + 1 }, (_, index) => {
    mixer.setTime(Math.min(index / FRAMES_PER_SECOND, animation.duration - 0.0001));
    skeleton.updateMatrixWorld(true);
    const hips = bone('Hips').getWorldPosition(new Vector3()).divideScalar(hipHeight);
    return { hips: [travels ? 0 : hips.x, hips.y, travels ? 0 : hips.z].map(round), turns: sampleJoints(bone, rest) };
  });
  if (sway < 1) calmBody(frames, sway);
  return { duration: animation.duration, frames };
}

const files = (await readdir(SOURCE, { recursive: true })).filter((file) => file.endsWith('.fbx'));
const motion = {};
for (const [name, clip] of Object.entries(CLIPS)) {
  const found = files.find((file) => file.endsWith(`/${clip.file}.fbx`));
  if (found) motion[name] = await bake(clip, `${SOURCE}/${found}`);
  console.log(found ? `${name}: ${found}, ${motion[name].duration.toFixed(2)}s` : `${name}: "${clip.file}.fbx" is missing, so the built-in animation is used`);
}
await writeFile(OUTPUT, JSON.stringify(motion));
