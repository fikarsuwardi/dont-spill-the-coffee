import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import './styles.css';
import { FONT_FAMILY } from './config';
import { audio } from './audio/AudioEngine';
import { createGame } from './game';

// Browsers only allow audio after a user gesture. Any tap, click or key unlocks it.
for (const type of ['pointerdown', 'touchend', 'keydown'] as const) {
  window.addEventListener(type, () => audio.unlock(), { passive: true });
}

/**
 * Phaser draws text into canvases, so the web font must be ready before the first scene
 * renders. The font is bundled locally, so this usually takes a few milliseconds. A timeout
 * keeps the game starting even if the font fails for some reason.
 */
async function waitForFonts(timeoutMs = 1500): Promise<void> {
  if (!('fonts' in document)) return;
  const load = Promise.all([
    document.fonts.load(`700 48px "${FONT_FAMILY}"`),
    document.fonts.load(`600 48px "${FONT_FAMILY}"`),
  ]).then(() => undefined);
  const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs));
  await Promise.race([load, timeout]).catch(() => undefined);
}

/** Plain HTML message for the rare cases the game itself cannot show anything. */
function showNotice(text: string): void {
  const notice = document.getElementById('notice');
  const label = document.getElementById('notice-text');
  if (!notice || !label) return;
  label.textContent = text;
  notice.hidden = false;
}

function hideNotice(): void {
  const notice = document.getElementById('notice');
  if (notice) notice.hidden = true;
}

document.getElementById('notice-reload')?.addEventListener('click', () => window.location.reload());

let booted = false;
window.addEventListener('error', () => {
  if (!booted) showNotice('The game could not start on this browser.');
});
window.addEventListener('unhandledrejection', () => {
  if (!booted) showNotice('The game could not start on this browser.');
});

void waitForFonts().then(() => {
  try {
    const game = createGame('game');
    booted = true;
    // Mobile GPUs can drop the WebGL context (memory pressure, long background). Phaser restores
    // it when the browser allows; if not, offer a reload instead of a frozen screen.
    game.canvas?.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      showNotice('The graphics stopped for a moment.');
    });
    game.canvas?.addEventListener('webglcontextrestored', () => hideNotice());
  } catch {
    showNotice('The game could not start on this browser.');
  }
});
