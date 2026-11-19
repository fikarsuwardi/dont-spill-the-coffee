import Phaser from 'phaser';
import { DirectionStack, sideFromX, type Direction, type Side } from './DirectionStack';

const KEY_SIDES: Record<string, Side> = {
  ArrowLeft: -1,
  KeyA: -1,
  ArrowRight: 1,
  KeyD: 1,
};

/**
 * Binds touch, mouse and keyboard to the balance control.
 * Touch or click on the left half tilts left, right half tilts right. Arrows and A / D too.
 * Cleans itself up when the scene shuts down.
 */
export class BalanceInput {
  private readonly stack = new DirectionStack();
  private readonly scene: Phaser.Scene;
  private hasInput = false;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const input = scene.input;
    input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    input.on(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this);
    input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp, this);
    input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.onKeyDown, this);
    input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_UP, this.onKeyUp, this);
    scene.game.events.on(Phaser.Core.Events.BLUR, this.releaseAll, this);
    scene.game.events.on(Phaser.Core.Events.HIDDEN, this.releaseAll, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
  }

  /** -1 left, 0 neutral, 1 right. */
  get direction(): Direction {
    return this.stack.direction;
  }

  /** True once the player has pressed anything in this scene. */
  get touched(): boolean {
    return this.hasInput;
  }

  releaseAll(): void {
    this.stack.clear();
  }

  private onPointerDown(pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[] = []): void {
    // Presses on buttons (pause, debug END) are not balance input.
    if (over.length > 0) return;
    this.hasInput = true;
    this.stack.press(`p${pointer.id}`, sideFromX(pointer.x, this.scene.scale.width));
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    const id = `p${pointer.id}`;
    if (!pointer.isDown || !this.stack.isHeld(id)) return;
    this.stack.move(id, sideFromX(pointer.x, this.scene.scale.width));
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    this.stack.release(`p${pointer.id}`);
  }

  private onKeyDown(event: KeyboardEvent): void {
    const side = KEY_SIDES[event.code];
    if (side === undefined || event.repeat) return;
    this.hasInput = true;
    this.stack.press(`key:${event.code}`, side);
  }

  private onKeyUp(event: KeyboardEvent): void {
    if (KEY_SIDES[event.code] === undefined) return;
    this.stack.release(`key:${event.code}`);
  }

  private destroy(): void {
    const input = this.scene.input;
    input.off(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    input.off(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this);
    input.off(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp, this);
    input.keyboard?.off(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.onKeyDown, this);
    input.keyboard?.off(Phaser.Input.Keyboard.Events.ANY_KEY_UP, this.onKeyUp, this);
    this.scene.game.events.off(Phaser.Core.Events.BLUR, this.releaseAll, this);
    this.scene.game.events.off(Phaser.Core.Events.HIDDEN, this.releaseAll, this);
    this.stack.clear();
  }
}
