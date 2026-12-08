import { DEBUG, ONLINE } from '../config';
import { t } from '../i18n';
import { GEO_OPTIONS, LOCATION_URL, locationBody, shouldAsk, shouldSendLocation, type LocationAnswer, type LocationBody } from '../online/location';
import { save } from '../systems/saveData';

/** Shown only after the Game Over card has popped in, so a tap meant for it never lands here. */
const SHOW_DELAY_MS = 700;
/** Width of the card in the top left corner, beside the result (CSS `.location-card.side`). */
export const LOCATION_CARD_SIDE_W = 260;

let tried = false;
let card: HTMLDivElement | null = null;
let timer = 0;
/** Game Over lays itself out again when the card appears or goes. */
let onChange: (() => void) | null = null;

/** Posts the position once. Never throws; nothing is read back. */
async function send(body: LocationBody): Promise<void> {
  try {
    // Plain text keeps it a simple request (no CORS preflight); the server parses the JSON.
    await fetch(LOCATION_URL, {
      method: 'POST',
      mode: 'cors',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(body),
      keepalive: true,
    });
  } catch {
    // The location is optional.
  }
}

/** After "Sure": the browser asks for its permission; a position goes out once (live site only). */
function locate(): void {
  try {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const body = locationBody(save.deviceId, position.coords);
        if (body && shouldSendLocation(location.hostname, ONLINE.enabled, DEBUG, import.meta.env.DEV)) void send(body);
      },
      () => undefined,
      GEO_OPTIONS,
    );
  } catch {
    // The location is optional.
  }
}

function answer(choice: LocationAnswer): void {
  save.locationAnswer = choice;
  const changed = onChange;
  hideLocationCard();
  changed?.();
  if (choice === 'yes') locate();
}

function show(): void {
  timer = 0;
  if (save.locationAnswer !== null) return;
  const root = document.createElement('div');
  root.className = 'location-card';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', t('locationAsk'));
  const text = document.createElement('p');
  text.textContent = t('locationAsk');
  const row = document.createElement('div');
  row.className = 'location-actions';
  const button = (label: string, choice: LocationAnswer, className: string) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = className;
    b.textContent = label;
    b.addEventListener('click', () => answer(choice));
    return b;
  };
  row.append(button(t('locationNo'), 'no', 'location-no'), button(t('locationYes'), 'yes', 'location-yes'));
  root.append(text, row);
  // Taps and keys on the card never reach the game behind it.
  for (const type of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'keydown']) {
    root.addEventListener(type, (event) => event.stopPropagation());
  }
  document.body.append(root);
  card = root;
  onChange?.();
}

/**
 * The small card asking for a rough location (see `src/online/location.ts`), on the first Game
 * Over of a page load until the player answers. Game Over places it (`placeLocationCard`) so it
 * never covers the result or the buttons; leaving Game Over without answering hides it until the
 * next page load. `changed` runs when the card appears or goes.
 */
export function offerLocationCard(changed: () => void): void {
  if (tried) return;
  tried = true;
  if (!shouldAsk(location.hostname, 'geolocation' in navigator, save.locationAnswer)) return;
  onChange = changed;
  timer = window.setTimeout(show, SHOW_DELAY_MS);
}

/** Removes the card (and a pending one) without telling Game Over. */
export function hideLocationCard(): void {
  if (timer) window.clearTimeout(timer);
  timer = 0;
  card?.remove();
  card = null;
  onChange = null;
}

export function locationCardShown(): boolean {
  return card !== null;
}

/**
 * `side`: a narrow card in the top left corner, beside the result. `top`: across the top, the
 * result goes below it. Returns how far down the screen the card reaches (CSS pixels, 0 beside).
 */
export function placeLocationCard(where: 'side' | 'top'): number {
  if (!card) return 0;
  card.classList.toggle('side', where === 'side');
  return where === 'side' ? 0 : card.getBoundingClientRect().bottom;
}
