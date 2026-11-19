import Phaser from 'phaser';
import { DEPTH, TUNING } from '../config';
import { WORLD_ORIGIN, WORLD_TEX } from '../art/worldTextures';
import { bodyText } from '../ui/textStyles';

/** A flag on the far sidewalk at every 100 m, with its number on the pennant. */
export class MilestoneFlag extends Phaser.GameObjects.Container {
  constructor(
    scene: Phaser.Scene,
    readonly atM: number,
  ) {
    super(scene, 0, 0);
    const flag = scene.add.image(0, 0, WORLD_TEX.flag).setOrigin(WORLD_ORIGIN.flag.x, WORLD_ORIGIN.flag.y);
    const label = scene.add
      .text(30, -104, `${atM}`, { ...bodyText(20, 0xffffff), fontStyle: '700' })
      .setOrigin(0.5);
    this.add([flag, label]);
    this.setDepth(DEPTH.parked);
    scene.add.existing(this);
  }

  sync(distanceM: number, miloX: number, walkFarTop: number): void {
    this.setPosition(miloX + (this.atM - distanceM) * TUNING.pxPerMeter, walkFarTop + 62);
  }
}
