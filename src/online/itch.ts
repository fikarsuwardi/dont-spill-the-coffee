/**
 * itch.io (the owner's request, 2026-12-02): the game is also published at ITCH_PAGE, where itch
 * runs this same build in an iframe on html-classic.itch.zone. That host has no `/api/visit`, so
 * the visit goes to the live site instead (marked " itch" in the version column), and the share
 * link points at the itch page rather than the iframe address.
 */
export const ITCH_HOST = 'html-classic.itch.zone';
export const ITCH_PAGE = 'https://fikarsuwardi.itch.io/dont-spill-the-coffee';
export const LIVE_VISIT_URL = 'https://dont-spill-the-coffee.pages.dev/api/visit';

/** True when this page is the build itch.io serves. */
export function onItch(host: string): boolean {
  return host === ITCH_HOST;
}

/** The version written to the visit log: " itch" added when played on itch.io. */
export function visitVersion(version: string, host: string): string {
  return onItch(host) ? `${version} itch` : version;
}
