import { version } from '../../package.json';
import { ONLINE } from '../config';
import { LANG, t, type TextKey } from '../i18n';
import {
  REVIEW_NAME_MAX,
  REVIEW_TEXT_MAX,
  REVIEW_URL,
  reviewBody,
  reviewOutcome,
  type ReviewBody,
  type ReviewDraft,
  type ReviewOutcome,
} from '../online/review';
import { save } from '../systems/saveData';
import { audio } from '../audio/AudioEngine';

const PROBLEM_TEXT: Record<Exclude<ReviewOutcome, 'sent'>, TextKey> = {
  busy: 'reviewBusy',
  failed: 'reviewFailed',
  offline: 'reviewOffline',
};

let open = false;
/** What the player typed when sending failed, so reopening the form in this session keeps it. */
let unsent: ReviewDraft | null = null;

export function isReviewDialogOpen(): boolean {
  return open;
}

/** False only when the browser knows it has no connection. */
function online(): boolean {
  return navigator.onLine !== false;
}

/** Posts the review to the owner's report site. Never throws. */
async function send(body: ReviewBody): Promise<ReviewOutcome> {
  if (!ONLINE.enabled || !online()) return 'offline';
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), ONLINE.timeoutMs);
  try {
    // Plain text keeps it a simple request (no CORS preflight); the server parses the JSON.
    const res = await fetch(REVIEW_URL, {
      method: 'POST',
      mode: 'cors',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    return reviewOutcome(res.status);
  } catch {
    return reviewOutcome(null, online());
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * The review form (owner request 2026-12-02), opened from Settings only: a score from 1 to 10,
 * optional text, and a name or anonymous. A plain HTML dialog like the name dialog, so phones get
 * a real keyboard; key presses never reach the game while it is open. Resolves when it closes.
 */
export function askReview(): Promise<void> {
  if (open) return Promise.resolve();
  open = true;
  return new Promise((resolve) => {
    const last = save.review;
    const draft: ReviewDraft = unsent ?? {
      score: last?.score ?? null,
      text: last?.text ?? '',
      name: last?.name || save.name || '',
      anonymous: last?.anonymous ?? false,
    };
    let sending = false;

    const root = document.createElement('div');
    root.className = 'name-dialog review-dialog';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'review-dialog-title');

    const form = document.createElement('form');
    form.className = 'name-card review-card';
    form.noValidate = true;

    const title = document.createElement('h1');
    title.id = 'review-dialog-title';
    title.textContent = t('reviewTitle');

    const fields = document.createElement('div');
    fields.className = 'review-fields';

    // Score: native radios, so arrow keys, Tab and screen readers work as a group.
    const scoreSet = document.createElement('fieldset');
    scoreSet.className = 'review-score';
    const legend = document.createElement('legend');
    legend.className = 'review-label';
    legend.textContent = t('reviewScore');
    const grid = document.createElement('div');
    grid.className = 'review-score-grid';
    const radios: HTMLInputElement[] = [];
    for (let n = 1; n <= 10; n++) {
      const option = document.createElement('label');
      option.className = 'review-score-option';
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'review-score';
      radio.value = String(n);
      radio.checked = draft.score === n;
      const face = document.createElement('span');
      face.textContent = String(n);
      option.append(radio, face);
      grid.append(option);
      radios.push(radio);
    }
    scoreSet.append(legend, grid);

    const textLabel = document.createElement('label');
    textLabel.className = 'review-label';
    textLabel.htmlFor = 'review-text';
    textLabel.textContent = t('reviewText');
    const textArea = document.createElement('textarea');
    textArea.id = 'review-text';
    textArea.className = 'review-text';
    textArea.maxLength = REVIEW_TEXT_MAX;
    textArea.rows = 4;
    textArea.placeholder = t('reviewTextPlaceholder');
    textArea.value = draft.text;

    const nameLabel = document.createElement('label');
    nameLabel.className = 'review-label';
    nameLabel.htmlFor = 'review-name';
    nameLabel.textContent = t('reviewName');
    const nameRow = document.createElement('div');
    nameRow.className = 'name-row';
    const nameInput = document.createElement('input');
    nameInput.id = 'review-name';
    nameInput.type = 'text';
    nameInput.maxLength = REVIEW_NAME_MAX;
    nameInput.placeholder = t('reviewNamePlaceholder');
    nameInput.setAttribute('autocomplete', 'nickname');
    nameInput.spellcheck = false;
    nameInput.setAttribute('autocapitalize', 'words');
    nameInput.setAttribute('enterkeyhint', 'send');
    nameInput.value = draft.name;
    nameRow.append(nameInput);

    const anonLabel = document.createElement('label');
    anonLabel.className = 'review-anon';
    const anon = document.createElement('input');
    anon.id = 'review-anonymous';
    anon.type = 'checkbox';
    anon.checked = draft.anonymous;
    const anonText = document.createElement('span');
    anonText.textContent = t('reviewAnonymous');
    anonLabel.append(anon, anonText);
    nameInput.disabled = anon.checked;
    anon.addEventListener('change', () => {
      nameInput.disabled = anon.checked;
    });

    // Honeypot: hidden from people and screen readers; a bot that fills it is ignored by the server.
    const trap = document.createElement('div');
    trap.className = 'review-honeypot';
    trap.setAttribute('aria-hidden', 'true');
    const website = document.createElement('input');
    website.type = 'text';
    website.name = 'website';
    website.tabIndex = -1;
    website.setAttribute('autocomplete', 'off');
    trap.append(website);

    fields.append(scoreSet, textLabel, textArea, nameLabel, nameRow, anonLabel, trap);

    const message = document.createElement('p');
    message.id = 'review-message';
    message.className = 'name-error review-message';
    message.setAttribute('aria-live', 'polite');

    const actions = document.createElement('div');
    actions.className = 'name-actions';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'name-cancel review-cancel';
    cancel.textContent = t('reviewCancel');
    cancel.addEventListener('click', () => finish());
    const sendButton = document.createElement('button');
    sendButton.type = 'submit';
    sendButton.className = 'name-ok review-send';
    sendButton.textContent = t('reviewSend');
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'name-ok review-close';
    close.textContent = t('close');
    close.hidden = true;
    close.addEventListener('click', () => finish());
    actions.append(cancel, sendButton, close);

    const note = document.createElement('p');
    note.className = 'name-note review-note';
    note.textContent = t('reviewNote');

    form.append(title, fields, message, actions, note);
    root.append(form);
    document.body.append(root);

    const current = (): ReviewDraft => {
      const picked = radios.find((radio) => radio.checked);
      return {
        score: picked ? Number(picked.value) : null,
        text: textArea.value,
        name: nameInput.value,
        anonymous: anon.checked,
      };
    };

    // Keys typed here are for the form, not for the game (Space plays, D starts the daily).
    const swallow = (event: KeyboardEvent): void => {
      event.stopPropagation();
      if (event.key === 'Escape' && !sending) finish();
    };
    root.addEventListener('keydown', swallow);
    root.addEventListener('keyup', swallow);
    // Phaser also listens for presses on the window (to track presses that start off the canvas),
    // so a tap on this form would press the Settings button under it (SEND sat on TRAKTEER).
    // Stopping them here keeps every tap on the form; the fields still focus and click normally.
    for (const type of ['mousedown', 'mouseup', 'touchstart', 'touchend', 'touchcancel'] as const) {
      root.addEventListener(type, (event) => event.stopPropagation());
    }

    form.addEventListener('input', () => {
      if (!sending) message.textContent = '';
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (sending || !close.hidden) return;
      const body = reviewBody(current(), { device: save.deviceId, version, lang: LANG, website: website.value });
      if (!body) {
        message.textContent = t('reviewNoScore');
        radios[0]?.focus();
        return;
      }
      audio.play('tap');
      void submit(body);
    });

    async function submit(body: ReviewBody): Promise<void> {
      sending = true;
      sendButton.disabled = true;
      cancel.disabled = true;
      message.textContent = '';
      const outcome = await send(body);
      sending = false;
      sendButton.disabled = false;
      cancel.disabled = false;
      if (!open) return;
      if (outcome !== 'sent') {
        // Everything the player typed stays in the form (and for the next open in this session).
        unsent = current();
        message.textContent = t(PROBLEM_TEXT[outcome]);
        sendButton.focus({ preventScroll: true });
        return;
      }
      unsent = null;
      save.review = { score: body.score, text: body.text, name: body.name, anonymous: body.anonymous };
      fields.hidden = true;
      note.hidden = true;
      cancel.hidden = true;
      sendButton.hidden = true;
      close.hidden = false;
      message.classList.add('review-sent');
      message.textContent = t('reviewThanks');
      close.focus({ preventScroll: true });
    }

    // Phones: keep the dialog inside the part of the screen the keyboard leaves free, and keep the
    // focused field in view when the keyboard opens.
    const viewport = window.visualViewport;
    const place = (): void => {
      if (!viewport) return;
      root.style.top = `${viewport.offsetTop}px`;
      root.style.bottom = 'auto';
      root.style.height = `${viewport.height}px`;
    };
    const fit = (): void => {
      place();
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && form.contains(focused)) focused.scrollIntoView({ block: 'nearest' });
    };
    viewport?.addEventListener('resize', fit);
    viewport?.addEventListener('scroll', place);
    place();

    function finish(): void {
      if (!open || sending) return;
      open = false;
      // Cancelled after a failed send: keep the latest text for the next open in this session.
      if (unsent) unsent = current();
      viewport?.removeEventListener('resize', fit);
      viewport?.removeEventListener('scroll', place);
      root.remove();
      resolve();
    }

    // Start on the score (keyboard users pick it with the arrow keys). No phone keyboard yet.
    window.setTimeout(() => (radios.find((radio) => radio.checked) ?? radios[0])?.focus({ preventScroll: true }), 50);
  });
}
