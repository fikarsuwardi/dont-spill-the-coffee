/**
 * Player-facing text that follows the device language (approved by the owner on 2026-11-24):
 * Indonesian on devices set to Indonesian, English everywhere else. Only newer text (name entry,
 * leaderboard, coaching) goes through here; the original 1.0 text stays English.
 */

export type Lang = 'en' | 'id';

/** Picks the language from a list of BCP 47 tags (navigator.languages). */
export function pickLang(tags: readonly string[]): Lang {
  const first = (tags[0] ?? '').toLowerCase();
  // "in" is the old code for Indonesian that some Android versions still report.
  return first.startsWith('id') || first.startsWith('in') ? 'id' : 'en';
}

function deviceTags(): string[] {
  if (typeof navigator === 'undefined') return [];
  if (navigator.languages && navigator.languages.length > 0) return [...navigator.languages];
  return navigator.language ? [navigator.language] : [];
}

/** `?lang=id` or `?lang=en` overrides the device language (testing). */
function overrideLang(): Lang | null {
  if (typeof window === 'undefined') return null;
  const value = new URLSearchParams(window.location.search).get('lang');
  return value === 'id' || value === 'en' ? value : null;
}

export const LANG: Lang = overrideLang() ?? pickLang(deviceTags());

const EN = {
  // Name entry.
  nameTitle: 'WHAT’S YOUR NAME?',
  nameBody: 'It shows on the top scorer board for everyone.',
  namePlaceholder: 'Your name',
  nameOk: 'LET’S GO',
  nameCancel: 'CANCEL',
  nameTooShort: 'At least 2 letters.',
  nameBadChars: 'Letters, numbers, space . _ - only.',
  nameBlocked: 'Please pick a different name.',
  // Visit log notice (name dialog and Settings).
  dataNotice: 'This game records your device type and approximate city for statistics, and your rough location (about 1 km) only if you allow it.',
  // Location card (first Game Over of a page load, see src/ui/LocationCard.ts).
  locationAsk: 'Mind telling us roughly where you are? Only for player statistics, stored roughly to about 1 km.',
  locationYes: 'SURE',
  locationNo: 'NO',
  // Leaderboard.
  topScorers: 'TOP SCORERS',
  tabAllTime: 'ALL TIME',
  tabToday: 'TODAY',
  topScorerLine: 'TOP SCORER {name} {score} m',
  topScorerShort: '#1 {name} {score} m',
  youAreTop: 'YOU ARE #1!',
  youAreTopToday: 'YOU ARE #1 TODAY!',
  yourRank: 'YOUR RANK #{rank}',
  yourRankToday: 'TODAY’S RANK #{rank}',
  you: 'YOU',
  loading: 'Loading…',
  offline: 'Offline: your best is saved on this phone.',
  boardEmpty: 'No scores yet. Be the first!',
  leaderboard: 'TOP 10',
  close: 'CLOSE',
  newTopScorer: 'NEW TOP SCORER!',
  beatTop: 'Beat {name}: {score} m',
  nameSetting: 'NAME: {name}',
  // Coaching. "now" texts are short and huge; "ready" texts explain once.
  holdLeft: 'HOLD LEFT!',
  holdRight: 'HOLD RIGHT!',
  dogReady: 'A dog will jump at the cup!',
  dogReadyHow: 'When it jumps: HOLD LEFT',
  dogNow: 'lift the cup away',
  doorReady: 'A van door is opening!',
  doorReadyHow: 'HOLD RIGHT to duck under it',
  doorNow: 'keep holding until you pass',
  birdReady: 'A bird wants to sit on the cup!',
  birdReadyHow: 'It pulls the cup: hold the other side',
  birdNow: 'push against the bird',
  dogMiss: 'Hold LEFT when the dog jumps!',
  birdMiss: 'Hold the side away from the bird!',
  // Game Over tips by cause.
  tipCarDoor: 'Tip: when the van door opens, HOLD RIGHT to duck until you are past it.',
  tipManhole: 'Tip: keep the cup level when you land after the big jump.',
  tipDog: 'Tip: when the dog jumps, HOLD LEFT to lift the cup away.',
  tipBird: 'Tip: a bird on the cup pulls it over. Hold the other side.',
  tipSpill: 'Tip: tap against the lean. Holding one side too long spills.',
  // Player review (Settings, after the first run).
  reviewWrite: 'WRITE A REVIEW',
  reviewEdit: 'EDIT REVIEW',
  reviewTitle: 'YOUR REVIEW',
  reviewScore: 'Score (1 to 10)',
  reviewText: 'Your review (optional)',
  reviewTextPlaceholder: 'What did you like? What could be better?',
  reviewName: 'Name',
  reviewNamePlaceholder: 'Your name',
  reviewAnonymous: 'Send anonymously',
  reviewNote: 'Only the developer reads reviews. They are not shown publicly. Sending again replaces your earlier review.',
  reviewSend: 'SEND',
  reviewCancel: 'CANCEL',
  reviewNoScore: 'Pick a score from 1 to 10.',
  reviewOffline: 'You are offline. Connect to the internet and try again.',
  reviewFailed: 'Could not send your review. Please try again later.',
  reviewBusy: 'Too many reviews right now. Please try again later.',
  reviewThanks: 'Thank you! Your review was sent.',
  // Player count on Home (rounded milestone, see src/online/players.ts).
  playedBy: 'Played by {count}+ people',
  playedByTimes: 'Played by {count}+ people, {times}+ times',
  playedTimes: 'Played {times}+ times',
  // Christmas theme (1 December to 6 January, see src/systems/christmas.ts).
  merryChristmas: 'MERRY CHRISTMAS',
  christmasOn: 'CHRISTMAS ON',
  christmasOff: 'CHRISTMAS OFF',
} as const;

export type TextKey = keyof typeof EN;

const ID: Record<TextKey, string> = {
  nameTitle: 'SIAPA NAMAMU?',
  nameBody: 'Namamu tampil di papan top scorer untuk semua pemain.',
  namePlaceholder: 'Namamu',
  nameOk: 'AYO MAIN',
  nameCancel: 'BATAL',
  nameTooShort: 'Minimal 2 huruf.',
  nameBadChars: 'Hanya huruf, angka, spasi . _ -',
  nameBlocked: 'Coba nama yang lain.',
  dataNotice: 'Game ini mencatat jenis perangkat dan perkiraan kota untuk statistik, serta lokasi kasar (sekitar 1 km) hanya kalau kamu izinkan.',
  locationAsk: 'Boleh tahu kira-kira lokasimu? Hanya untuk statistik pemain, disimpan kasar sekitar 1 km.',
  locationYes: 'BOLEH',
  locationNo: 'TIDAK',
  topScorers: 'TOP SCORER',
  tabAllTime: 'SEPANJANG MASA',
  tabToday: 'HARI INI',
  topScorerLine: 'TOP SCORER {name} {score} m',
  topScorerShort: '#1 {name} {score} m',
  youAreTop: 'KAMU #1!',
  youAreTopToday: 'KAMU #1 HARI INI!',
  yourRank: 'PERINGKATMU #{rank}',
  yourRankToday: 'PERINGKAT HARI INI #{rank}',
  you: 'KAMU',
  loading: 'Memuat…',
  offline: 'Offline: skor terbaikmu tersimpan di HP ini.',
  boardEmpty: 'Belum ada skor. Jadilah yang pertama!',
  leaderboard: 'TOP 10',
  close: 'TUTUP',
  newTopScorer: 'TOP SCORER BARU!',
  beatTop: 'Kalahkan {name}: {score} m',
  nameSetting: 'NAMA: {name}',
  holdLeft: 'TAHAN KIRI!',
  holdRight: 'TAHAN KANAN!',
  dogReady: 'Anjing mau melompat ke gelas!',
  dogReadyHow: 'Saat dia melompat: TAHAN KIRI',
  dogNow: 'angkat gelasnya',
  doorReady: 'Pintu van mau terbuka!',
  doorReadyHow: 'TAHAN KANAN untuk menunduk',
  doorNow: 'tahan terus sampai lewat',
  birdReady: 'Burung mau hinggap di gelas!',
  birdReadyHow: 'Dia menarik gelas: tahan sisi sebaliknya',
  birdNow: 'lawan tarikan burung',
  dogMiss: 'Tahan KIRI saat anjing melompat!',
  birdMiss: 'Tahan sisi yang jauh dari burung!',
  tipCarDoor: 'Tips: saat pintu van terbuka, TAHAN KANAN untuk menunduk sampai lewat.',
  tipManhole: 'Tips: jaga gelas tetap datar saat mendarat setelah lompatan.',
  tipDog: 'Tips: saat anjing melompat, TAHAN KIRI untuk mengangkat gelas.',
  tipBird: 'Tips: burung di gelas menariknya miring. Tahan sisi sebaliknya.',
  tipSpill: 'Tips: tekan sisi yang berlawanan dengan miringnya. Menahan terlalu lama bikin tumpah.',
  reviewWrite: 'TULIS REVIEW',
  reviewEdit: 'UBAH REVIEW',
  reviewTitle: 'REVIEW KAMU',
  reviewScore: 'Skor (1 sampai 10)',
  reviewText: 'Review (boleh kosong)',
  reviewTextPlaceholder: 'Apa yang kamu suka? Apa yang bisa lebih baik?',
  reviewName: 'Nama',
  reviewNamePlaceholder: 'Namamu',
  reviewAnonymous: 'Kirim sebagai anonim',
  reviewNote: 'Review hanya dibaca pembuat game dan tidak ditampilkan ke publik. Kalau dikirim lagi, review lamamu diganti.',
  reviewSend: 'KIRIM',
  reviewCancel: 'BATAL',
  reviewNoScore: 'Pilih skor 1 sampai 10.',
  reviewOffline: 'Kamu sedang offline. Sambungkan internet lalu coba lagi.',
  reviewFailed: 'Review gagal dikirim. Coba lagi nanti.',
  reviewBusy: 'Sedang terlalu banyak review. Coba lagi nanti.',
  reviewThanks: 'Terima kasih! Review kamu sudah terkirim.',
  playedBy: 'Sudah dimainkan {count}+ orang',
  playedByTimes: 'Dimainkan {count}+ orang, {times}+ kali',
  playedTimes: 'Sudah dimainkan {times}+ kali',
  merryChristmas: 'SELAMAT NATAL',
  christmasOn: 'TEMA NATAL NYALA',
  christmasOff: 'TEMA NATAL MATI',
};

const TABLES: Record<Lang, Record<TextKey, string>> = { en: EN, id: ID };

/** Text for a key in the current language, with `{name}` style placeholders filled in. */
export function t(key: TextKey, params: Record<string, string | number> = {}, lang: Lang = LANG): string {
  const template = TABLES[lang][key];
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}
