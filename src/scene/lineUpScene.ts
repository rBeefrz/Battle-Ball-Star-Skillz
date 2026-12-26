import { Group, Vector3 } from 'three';
import type { Team } from '../data/teams.ts';
import { Bobblehead } from './bobblehead.ts';
import { applyPose } from './poser.ts';
import type { Stage } from './stage.ts';

const SPACING = 40;
const LINE_Z = -120;

/** The title picture: two teams posing in front of the garden wall. */
export class LineUpScene {
  private readonly stage: Stage;
  private readonly group = new Group();
  private readonly figures: readonly Bobblehead[];

  constructor(stage: Stage, teams: readonly Team[]) {
    this.stage = stage;
    const outfits = teams.flatMap((team) => team.squad.map((character) => ({ character, kit: team.kit, isKeeper: false })));
    this.figures = outfits.map((outfit, index) => {
      const figure = new Bobblehead(outfit);
      figure.root.position.set((index - (outfits.length - 1) / 2) * SPACING, 0, LINE_Z);
      figure.root.rotation.y = (outfits.length / 2 - index) * 0.06;
      this.group.add(figure.root);
      return figure;
    });
    stage.scene.add(this.group);
  }

  dispose(): void {
    this.stage.scene.remove(this.group);
  }

  update(time: number, seconds: number): void {
    this.figures.forEach((figure, index) => {
      const turnToCheer = Math.floor(time / 1.6) % this.figures.length === index;
      applyPose(figure, {
        stance: 'active', speed: 0, travelled: 0, charge: 0, sinceKick: Infinity, isReaching: false, diveSide: 0,
        isCelebrating: turnToCheer, time: time + index * 0.7,
      }, seconds);
    });
    const sway = Math.sin(time * 0.25) * 26;
    this.stage.look(new Vector3(sway, 74, 215), new Vector3(sway * 0.2, 53, LINE_Z));
  }
}
