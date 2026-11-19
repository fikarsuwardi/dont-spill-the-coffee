/**
 * The 8 obstacle types as pure data: size, when they unlock, how often they appear and their hit
 * zones. Phaser visuals live in `src/objects/obstacles/`. See GAME_DESIGN.md section 6.
 */

export type ObstacleType =
  | 'speedBump'
  | 'pothole'
  | 'manhole'
  | 'puddle'
  | 'dog'
  | 'cones'
  | 'carDoor'
  | 'bird'
  | 'refill';

/** Which of Milo's hit zones a zone is tested against. */
export type ZoneTarget = 'body' | 'cup';

export interface ZoneSpec {
  id: string;
  /** Meters from the obstacle start. */
  from: number;
  to: number;
  target: ZoneTarget;
}

export interface ObstacleSpec {
  type: ObstacleType;
  /** Footprint on the road, meters. Used for spacing. */
  lengthM: number;
  /** First distance at which this type may appear, meters. */
  unlockM: number;
  /** Relative pick weight once introduced. */
  weight: number;
  /** Major obstacles can end the run instantly. */
  major: boolean;
  /** Pickups (coffee refill) are placed by the waves, not picked like obstacles. */
  pickup?: boolean;
  zones: ZoneSpec[];
}

export const OBSTACLES: Record<ObstacleType, ObstacleSpec> = {
  speedBump: {
    type: 'speedBump',
    lengthM: 1.6,
    unlockM: 0,
    weight: 3,
    major: false,
    zones: [{ id: 'bump', from: 0, to: 1.6, target: 'body' }],
  },
  pothole: {
    type: 'pothole',
    lengthM: 1.6,
    unlockM: 0,
    weight: 3,
    major: false,
    zones: [{ id: 'hole', from: 0, to: 1.6, target: 'body' }],
  },
  cones: {
    type: 'cones',
    lengthM: 3.6,
    unlockM: 60,
    weight: 2,
    major: false,
    zones: [
      { id: 'cone0', from: 0.4, to: 0.8, target: 'body' },
      { id: 'cone1', from: 1.6, to: 2.0, target: 'body' },
      { id: 'cone2', from: 2.8, to: 3.2, target: 'body' },
    ],
  },
  puddle: {
    type: 'puddle',
    lengthM: 2.6,
    unlockM: 120,
    weight: 2,
    major: false,
    zones: [{ id: 'puddle', from: 0, to: 2.6, target: 'body' }],
  },
  bird: {
    type: 'bird',
    lengthM: 1.2,
    unlockM: 180,
    weight: 2,
    major: false,
    zones: [{ id: 'bird', from: 0, to: 1.0, target: 'cup' }],
  },
  dog: {
    type: 'dog',
    lengthM: 1.6,
    unlockM: 240,
    weight: 2,
    major: false,
    // Narrow zone: the cup reaches it right at the top of the dog's jump.
    zones: [{ id: 'dog', from: 0.6, to: 1.0, target: 'cup' }],
  },
  manhole: {
    type: 'manhole',
    lengthM: 2.9,
    unlockM: 300,
    weight: 1.5,
    major: true,
    // Milo leaps from just before the hole to just after it. Exit = landing.
    zones: [{ id: 'leap', from: -0.9, to: 2.7, target: 'body' }],
  },
  carDoor: {
    type: 'carDoor',
    lengthM: 4.4,
    unlockM: 360,
    weight: 1.5,
    major: true,
    zones: [{ id: 'door', from: 1.4, to: 2.4, target: 'body' }],
  },
  refill: {
    type: 'refill',
    lengthM: 2.4,
    unlockM: Infinity,
    weight: 0,
    major: false,
    pickup: true,
    // A cafe awning drips coffee where the cup passes: catch it level.
    zones: [{ id: 'drip', from: 0.9, to: 1.5, target: 'cup' }],
  },
};

/** All obstacle types (no pickups), in unlock order. */
export const OBSTACLE_TYPES: ObstacleType[] = (Object.keys(OBSTACLES) as ObstacleType[])
  .filter((t) => !OBSTACLES[t].pickup)
  .sort((a, b) => OBSTACLES[a].unlockM - OBSTACLES[b].unlockM);

export function isObstacleType(value: unknown): value is ObstacleType {
  return typeof value === 'string' && value in OBSTACLES;
}
