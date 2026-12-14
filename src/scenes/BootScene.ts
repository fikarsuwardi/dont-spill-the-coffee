import Phaser from 'phaser';
import { SCENES } from '../config';
import { generatePlaceholderTextures } from '../art/textures';
import { audio } from '../audio/AudioEngine';
import { christmasOn } from '../systems/christmas';
import { save } from '../systems/saveData';

/** Builds all placeholder textures once, then goes straight to Home. No loading screen needed. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.boot);
  }

  create(): void {
    generatePlaceholderTextures(this);
    const { sound, music } = save.settings;
    audio.setSfxEnabled(sound);
    audio.setMusicEnabled(music);
    audio.setChristmas(christmasOn());
    this.scene.start(SCENES.home);
  }
}
