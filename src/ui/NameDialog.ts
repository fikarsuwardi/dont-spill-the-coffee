import { t } from '../i18n';
import { NAME_MAX, cleanName, nameProblem, randomName, type NameProblem } from '../systems/playerName';
import { audio } from '../audio/AudioEngine';

const PROBLEM_TEXT: Record<NameProblem, Parameters<typeof t>[0]> = {
  tooShort: 'nameTooShort',
  badChars: 'nameBadChars',
  blocked: 'nameBlocked',
};

export interface NameDialogOptions {
  /** Prefilled name (when changing it). */
  initial?: string;
  /** Show a CANCEL button (Settings). The first-time dialog cannot be skipped. */
  cancellable?: boolean;
}

let open = false;

export function isNameDialogOpen(): boolean {
  return open;
}

/**
 * Asks for the player's name in a plain HTML dialog over the game (a real text field brings up
 * the phone keyboard and handles typing in every language). Resolves with the cleaned, valid name,
 * or null when cancelled. Key presses never reach the game while it is open.
 */
export function askName(options: NameDialogOptions = {}): Promise<string | null> {
  if (open) return Promise.resolve(null);
  open = true;
  return new Promise((resolve) => {
    const root = document.createElement('div');
    root.className = 'name-dialog';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'name-dialog-title');

    const form = document.createElement('form');
    form.className = 'name-card';
    form.noValidate = true;

    const title = document.createElement('h1');
    title.id = 'name-dialog-title';
    title.textContent = t('nameTitle');

    const body = document.createElement('p');
    body.className = 'name-body';
    body.textContent = t('nameBody');

    const row = document.createElement('div');
    row.className = 'name-row';
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = NAME_MAX;
    input.placeholder = t('namePlaceholder');
    input.setAttribute('autocomplete', 'nickname');
    input.spellcheck = false;
    input.setAttribute('autocapitalize', 'words');
    input.setAttribute('enterkeyhint', 'go');
    input.setAttribute('aria-label', t('namePlaceholder'));
    input.value = options.initial ?? '';
    const random = document.createElement('button');
    random.type = 'button';
    random.className = 'name-random';
    random.textContent = t('nameRandom');
    row.append(input, random);

    const error = document.createElement('p');
    error.className = 'name-error';
    error.setAttribute('aria-live', 'polite');

    const actions = document.createElement('div');
    actions.className = 'name-actions';
    const ok = document.createElement('button');
    ok.type = 'submit';
    ok.className = 'name-ok';
    ok.textContent = t('nameOk');
    if (options.cancellable) {
      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.className = 'name-cancel';
      cancel.textContent = t('nameCancel');
      cancel.addEventListener('click', () => finish(null));
      actions.append(cancel);
    }
    actions.append(ok);

    form.append(title, body, row, error, actions);
    root.append(form);
    document.body.append(root);

    // Keys typed here are for the text field, not for the game (Space plays, D starts the daily).
    const swallow = (event: KeyboardEvent): void => {
      event.stopPropagation();
      if (event.key === 'Escape' && options.cancellable) finish(null);
    };
    root.addEventListener('keydown', swallow);
    root.addEventListener('keyup', swallow);

    random.addEventListener('click', () => {
      audio.play('tap');
      input.value = randomName();
      error.textContent = '';
      input.focus();
    });
    input.addEventListener('input', () => {
      error.textContent = '';
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const name = cleanName(input.value);
      const problem = nameProblem(name);
      if (problem) {
        error.textContent = t(PROBLEM_TEXT[problem]);
        input.focus();
        return;
      }
      audio.play('tap');
      finish(name);
    });

    function finish(name: string | null): void {
      if (!open) return;
      open = false;
      root.remove();
      resolve(name);
    }

    // Desktop: type right away. Phones open the keyboard only after a tap, which is fine.
    window.setTimeout(() => input.focus({ preventScroll: true }), 50);
  });
}
