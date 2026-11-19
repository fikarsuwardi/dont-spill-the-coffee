import Phaser from 'phaser';
import type { ObstacleType } from '../../systems/obstacleCatalog';
import { Manhole, Pothole, Puddle, SpeedBump } from './groundObstacles';
import type { Obstacle } from './Obstacle';
import { Bird, CarDoor, Cones, Dog, Refill } from './streetObstacles';

export function createObstacle(scene: Phaser.Scene, type: ObstacleType, atM: number): Obstacle {
  switch (type) {
    case 'speedBump':
      return new SpeedBump(scene, atM);
    case 'pothole':
      return new Pothole(scene, atM);
    case 'manhole':
      return new Manhole(scene, atM);
    case 'puddle':
      return new Puddle(scene, atM);
    case 'dog':
      return new Dog(scene, atM);
    case 'cones':
      return new Cones(scene, atM);
    case 'carDoor':
      return new CarDoor(scene, atM);
    case 'bird':
      return new Bird(scene, atM);
    case 'refill':
      return new Refill(scene, atM);
  }
}
