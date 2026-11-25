import Phaser from 'phaser';
import { BASE_HEIGHT, BASE_WIDTH, DEBUG, PALETTE, RENDER_SCALE } from './config';
import { BootScene } from './scenes/BootScene';
import { HomeScene } from './scenes/HomeScene';
import { GameScene } from './scenes/GameScene';
import { GameOverScene } from './scenes/GameOverScene';
import { PauseScene } from './scenes/PauseScene';
import { SettingsScene } from './scenes/SettingsScene';
import { LeaderboardScene } from './scenes/LeaderboardScene';
import { audio } from './audio/AudioEngine';
import { hex } from './utils/color';

export function createGame(parent: string): Phaser.Game {
  const game = new Phaser.Game({
    // WebGL when available, Canvas otherwise. `?debug=1&renderer=canvas` forces Canvas for testing.
    type: DEBUG && new URLSearchParams(window.location.search).get('renderer') === 'canvas' ? Phaser.CANVAS : Phaser.AUTO,
    parent,
    backgroundColor: hex(PALETTE.sky),
    banner: false,
    disableContextMenu: true,
    scale: {
      // EXPAND keeps at least BASE_WIDTH x BASE_HEIGHT visible and grows the other side to fill
      // the screen: taller on portrait phones, wider on desktop and landscape.
      mode: Phaser.Scale.EXPAND,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      // Rendered at RENDER_SCALE; every scene camera zooms back to world units (src/ui/view.ts).
      width: BASE_WIDTH * RENDER_SCALE,
      height: BASE_HEIGHT * RENDER_SCALE,
    },
    input: {
      activePointers: 3,
    },
    render: {
      antialias: true,
    },
    // Sound is synthesized by our own Web Audio engine (src/audio), so Phaser's is not needed.
    audio: {
      noAudio: true,
    },
    // Order matters: later scenes render on top (GameOver overlays Game).
    scene: [BootScene, HomeScene, GameScene, GameOverScene, PauseScene, SettingsScene, LeaderboardScene],
  });

  if (DEBUG || import.meta.env.DEV) {
    const w = window as unknown as { __game?: Phaser.Game; __audio?: typeof audio };
    w.__game = game;
    w.__audio = audio;
  }

  return game;
}
