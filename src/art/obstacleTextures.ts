import Phaser from 'phaser';
import { ART, FONT_FAMILY, OUTLINE, PALETTE } from '../config';
import { hex, rgba } from '../utils/color';
import { INK, fillAndOutline, makeTexture, roundRectPath, type Ctx } from './canvasKit';

/**
 * Placeholder art for the 8 obstacles, drawn with Canvas 2D. Every texture has a matching origin in
 * `OB_ORIGIN` so that local x = 0 is the obstacle start (its `atM`) and y sits on the road.
 * 60 px = 1 m.
 */
export const OB = {
  bump: 'ob-bump',
  pothole: 'ob-pothole',
  manhole: 'ob-manhole',
  manholeCover: 'ob-manhole-cover',
  puddle: 'ob-puddle',
  dog: 'ob-dog',
  cone: 'ob-cone',
  car: 'ob-car',
  bird: 'ob-bird',
  birdWing: 'ob-bird-wing',
  alert: 'ob-alert',
} as const;

export const OB_ORIGIN = {
  bump: { x: 6 / 108, y: 38 / 44 },
  pothole: { x: 6 / 108, y: 0.5 },
  manhole: { x: 6 / 120, y: 0.5 },
  manholeCover: { x: 0.5, y: 76 / 80 },
  puddle: { x: 6 / 168, y: 0.5 },
  dog: { x: 0.5, y: 86 / 92 },
  cone: { x: 0.5, y: 66 / 70 },
  car: { x: 6 / 276, y: 296 / 302 },
  bird: { x: 0.5, y: 0.5 },
  birdWing: { x: 0.8, y: 0.55 },
  alert: { x: 0.5, y: 1 },
} as const;

/**
 * The van's upper cab door (window part) relative to the van origin, 1.4 m to 2.4 m along the van.
 * When it swings open its free edge reaches Milo's lane just above his ducked head.
 */
export const CAR_DOOR = { x: 84, top: -250, bottom: -190, width: 60 } as const;

export function drawObstacleTextures(scene: Phaser.Scene): void {
  // 1. Speed bump: striped hump, 96 px (1.6 m) wide.
  makeTexture(scene, OB.bump, 108, 44, (ctx) => {
    const hump = () => {
      ctx.beginPath();
      ctx.moveTo(6, 38);
      ctx.bezierCurveTo(22, 6, 86, 6, 102, 38);
      ctx.closePath();
    };
    hump();
    ctx.fillStyle = hex(ART.bump);
    ctx.fill();
    ctx.save();
    hump();
    ctx.clip();
    ctx.fillStyle = INK;
    for (let x = -20; x < 120; x += 26) {
      ctx.beginPath();
      ctx.moveTo(x, 40);
      ctx.lineTo(x + 12, 40);
      ctx.lineTo(x + 30, 0);
      ctx.lineTo(x + 18, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    hump();
    ctx.lineWidth = OUTLINE;
    ctx.strokeStyle = INK;
    ctx.stroke();
  });

  // 2. Pothole: cracked dark hole, 96 px wide.
  makeTexture(scene, OB.pothole, 108, 36, (ctx) => {
    ctx.beginPath();
    ctx.ellipse(54, 18, 48, 13, 0, 0, Math.PI * 2);
    fillAndOutline(ctx, hex(ART.potholeRim), 5);
    ctx.beginPath();
    ctx.ellipse(54, 20, 38, 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = hex(ART.potholeHole);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    const cracks: Array<[number, number, number, number]> = [
      [10, 14, 2, 10],
      [96, 22, 106, 26],
      [70, 6, 76, 1],
    ];
    for (const [x1, y1, x2, y2] of cracks) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  });

  // 3. Open manhole: 108 px (1.8 m) hole plus its cover leaning nearby.
  makeTexture(scene, OB.manhole, 120, 40, (ctx) => {
    ctx.beginPath();
    ctx.ellipse(60, 20, 54, 15, 0, 0, Math.PI * 2);
    fillAndOutline(ctx, hex(ART.manholeRim), 5);
    ctx.beginPath();
    ctx.ellipse(60, 22, 44, 10, 0, 0, Math.PI * 2);
    ctx.fillStyle = hex(ART.manholeHole);
    ctx.fill();
    ctx.fillStyle = rgba(ART.white, 0.12);
    ctx.beginPath();
    ctx.ellipse(60, 19, 40, 4, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  });
  makeTexture(scene, OB.manholeCover, 44, 80, (ctx) => {
    ctx.beginPath();
    ctx.ellipse(22, 40, 15, 35, 0, 0, Math.PI * 2);
    fillAndOutline(ctx, hex(ART.manholeCover), 5);
    ctx.beginPath();
    ctx.ellipse(22, 40, 9, 25, 0, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(ART.ink, 0.45);
    ctx.lineWidth = 3;
    ctx.stroke();
    for (const y of [28, 40, 52]) {
      ctx.beginPath();
      ctx.moveTo(15, y);
      ctx.lineTo(29, y);
      ctx.stroke();
    }
  });

  // 4. Puddle: 156 px (2.6 m) wide, glossy.
  makeTexture(scene, OB.puddle, 168, 34, (ctx) => {
    ctx.beginPath();
    ctx.ellipse(84, 17, 78, 12, 0, 0, Math.PI * 2);
    fillAndOutline(ctx, rgba(ART.puddle, 0.9), 4, hex(ART.puddleShade));
    ctx.fillStyle = rgba(ART.white, 0.75);
    ctx.beginPath();
    ctx.ellipse(56, 13, 22, 3, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(112, 20, 12, 2.5, -0.05, 0, Math.PI * 2);
    ctx.fill();
  });

  // 5. Dog, side view facing left.
  makeTexture(scene, OB.dog, 120, 92, (ctx) => drawDog(ctx));

  // 6. Construction cone.
  makeTexture(scene, OB.cone, 52, 70, (ctx) => {
    roundRectPath(ctx, 4, 58, 44, 10, 3);
    fillAndOutline(ctx, hex(ART.wheel), 4);
    const body = () => {
      ctx.beginPath();
      ctx.moveTo(21, 6);
      ctx.lineTo(31, 6);
      ctx.lineTo(44, 60);
      ctx.lineTo(8, 60);
      ctx.closePath();
    };
    body();
    ctx.fillStyle = hex(ART.cone);
    ctx.fill();
    ctx.save();
    body();
    ctx.clip();
    ctx.fillStyle = hex(ART.white);
    ctx.fillRect(0, 22, 52, 9);
    ctx.fillRect(0, 41, 52, 9);
    ctx.restore();
    body();
    ctx.lineWidth = OUTLINE - 1;
    ctx.strokeStyle = INK;
    ctx.stroke();
  });

  // 7. Tall parked van, 264 px (4.4 m). The opening door is drawn live in CarDoor.
  makeTexture(scene, OB.car, 276, 302, (ctx) => drawVan(ctx));

  // 8. Pigeon facing left, with a separate wing for flapping.
  makeTexture(scene, OB.bird, 84, 56, (ctx) => {
    ctx.beginPath();
    ctx.moveTo(60, 28);
    ctx.lineTo(80, 18);
    ctx.lineTo(80, 38);
    ctx.closePath();
    fillAndOutline(ctx, hex(ART.birdShade), 4);
    ctx.beginPath();
    ctx.ellipse(46, 30, 24, 15, 0, 0, Math.PI * 2);
    fillAndOutline(ctx, hex(ART.bird), 4);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(46, 30, 22, 13, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = hex(ART.birdBelly);
    ctx.beginPath();
    ctx.ellipse(40, 40, 18, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(22, 20, 12, 0, Math.PI * 2);
    fillAndOutline(ctx, hex(ART.bird), 4);
    ctx.beginPath();
    ctx.moveTo(3, 22);
    ctx.lineTo(12, 17);
    ctx.lineTo(12, 26);
    ctx.closePath();
    fillAndOutline(ctx, hex(ART.beak), 3);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(19, 17, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hex(ART.white);
    ctx.beginPath();
    ctx.arc(20, 16, 1.2, 0, Math.PI * 2);
    ctx.fill();
  });
  makeTexture(scene, OB.birdWing, 50, 30, (ctx) => {
    ctx.beginPath();
    ctx.ellipse(26, 15, 21, 10, -0.15, 0, Math.PI * 2);
    fillAndOutline(ctx, hex(ART.birdShade), 4);
    ctx.strokeStyle = rgba(ART.ink, 0.4);
    ctx.lineWidth = 2;
    for (const x of [16, 24, 32]) {
      ctx.beginPath();
      ctx.moveTo(x, 10);
      ctx.lineTo(x - 4, 20);
      ctx.stroke();
    }
  });

  // Telegraph bubble.
  makeTexture(scene, OB.alert, 52, 60, (ctx) => {
    ctx.beginPath();
    ctx.moveTo(18, 40);
    ctx.lineTo(32, 40);
    ctx.lineTo(22, 56);
    ctx.closePath();
    fillAndOutline(ctx, hex(ART.white), 5);
    roundRectPath(ctx, 4, 4, 44, 40, 14);
    fillAndOutline(ctx, hex(ART.white), 5);
    ctx.fillStyle = hex(ART.white);
    ctx.fillRect(19, 36, 14, 8);
    ctx.fillStyle = hex(PALETTE.danger);
    ctx.font = `700 32px "${FONT_FAMILY}"`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 26, 26);
  });
}

function drawDog(ctx: Ctx): void {
  const fur = hex(ART.dog);
  const shade = hex(ART.dogShade);
  // Tail: outline stroke first, then fur on top.
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(96, 44);
  ctx.quadraticCurveTo(112, 36, 110, 14);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 16;
  ctx.stroke();
  ctx.strokeStyle = fur;
  ctx.lineWidth = 8;
  ctx.stroke();
  // Far legs (shaded), then near legs.
  for (const [x, color] of [
    [46, shade],
    [88, shade],
    [36, fur],
    [78, fur],
  ] as Array<[number, string]>) {
    roundRectPath(ctx, x, 52, 14, 34, 7);
    fillAndOutline(ctx, color, 5);
  }
  // Body.
  ctx.beginPath();
  ctx.ellipse(68, 48, 34, 20, 0, 0, Math.PI * 2);
  fillAndOutline(ctx, fur);
  // Collar.
  roundRectPath(ctx, 44, 36, 10, 26, 4);
  fillAndOutline(ctx, hex(ART.collar), 4);
  // Head and snout.
  ctx.beginPath();
  ctx.arc(32, 34, 22, 0, Math.PI * 2);
  fillAndOutline(ctx, fur);
  ctx.beginPath();
  ctx.ellipse(15, 42, 13, 10, 0, 0, Math.PI * 2);
  fillAndOutline(ctx, '#e8b57a', 5);
  ctx.beginPath();
  ctx.ellipse(5, 38, 5, 4, 0, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
  // Ear.
  ctx.save();
  ctx.translate(42, 24);
  ctx.rotate(0.45);
  ctx.beginPath();
  ctx.ellipse(0, 0, 9, 17, 0, 0, Math.PI * 2);
  fillAndOutline(ctx, shade, 5);
  ctx.restore();
  // Eye.
  ctx.beginPath();
  ctx.arc(26, 29, 6, 0, Math.PI * 2);
  fillAndOutline(ctx, hex(ART.white), 3);
  ctx.beginPath();
  ctx.arc(24, 30, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
}

function drawVan(ctx: Ctx): void {
  const paint = hex(ART.car);
  // Body.
  roundRectPath(ctx, 6, 36, 264, 236, 28);
  fillAndOutline(ctx, paint);
  ctx.fillStyle = hex(ART.carShade);
  ctx.fillRect(14, 226, 248, 12);
  // Windshield (front is on the left).
  ctx.beginPath();
  ctx.moveTo(12, 150);
  ctx.lineTo(26, 54);
  ctx.lineTo(80, 48);
  ctx.lineTo(80, 150);
  ctx.closePath();
  fillAndOutline(ctx, hex(ART.glass), 4);
  // Cab door, 1.4 m to 2.4 m from the van start (texture x 90 to 150). Window at y 46 to 106.
  roundRectPath(ctx, 96, 52, 48, 48, 8);
  fillAndOutline(ctx, hex(ART.glass), 4);
  ctx.strokeStyle = rgba(ART.ink, 0.6);
  ctx.lineWidth = 3;
  for (const x of [90, 150]) {
    ctx.beginPath();
    ctx.moveTo(x, 44);
    ctx.lineTo(x, 254);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(90, 106);
  ctx.lineTo(150, 106);
  ctx.stroke();
  roundRectPath(ctx, 126, 160, 18, 7, 3.5);
  ctx.fillStyle = INK;
  ctx.fill();
  // Cargo side stripe.
  ctx.fillStyle = hex(ART.white);
  ctx.fillRect(156, 168, 110, 16);
  ctx.strokeStyle = rgba(ART.ink, 0.35);
  ctx.strokeRect(156, 168, 110, 16);
  // Bumper and lights.
  roundRectPath(ctx, 2, 246, 272, 16, 8);
  fillAndOutline(ctx, hex(ART.wheel), 4);
  ctx.beginPath();
  ctx.ellipse(16, 206, 7, 10, 0, 0, Math.PI * 2);
  fillAndOutline(ctx, hex(ART.bump), 3);
  ctx.beginPath();
  ctx.ellipse(262, 206, 5, 10, 0, 0, Math.PI * 2);
  fillAndOutline(ctx, hex(PALETTE.danger), 3);
  // Wheels.
  for (const x of [64, 212]) {
    ctx.beginPath();
    ctx.arc(x, 268, 28, 0, Math.PI * 2);
    fillAndOutline(ctx, hex(ART.wheel));
    ctx.beginPath();
    ctx.arc(x, 268, 11, 0, Math.PI * 2);
    fillAndOutline(ctx, hex(ART.hub), 3);
  }
}
