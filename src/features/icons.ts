export const icons = {
  compare:
    '<rect x="2.5" y="4" width="19" height="16" rx="2.5"/><path d="M12 2v20M8.5 10l-2 2 2 2m7-4 2 2-2 2"/>',
  overlap: '<circle cx="8.5" cy="12" r="6.5"/><circle cx="15.5" cy="12" r="6.5"/>',
  swap: '<path d="M3 8h17l-4-4m5 12H4l4 4"/>',
  capital:
    '<circle cx="12" cy="12" r="10" fill="#642630" stroke="#eca2a9"/><path d="m12 4 1.9 5.4 5.8.1-4.6 3.5 1.7 5.6-4.8-3.4-4.8 3.4L8.9 13 4.3 9.5l5.8-.1Z" fill="#ffe4e5" stroke="none"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  exit: '<path d="M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="M16 16l5 5"/>',
  book: '<path d="M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15"/>',
  layers: '<path d="M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4.3 2.7q-1.3.7-1.3 2.3m0 3h.01"/>',
  full: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  close: '<path d="M5 5l14 14M19 5 5 19"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  plus: '<path d="M4 12h16M12 4v16"/>',
  minus: '<path d="M4 12h16"/>',
  home: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3m14 0h3"/>',
  scroll:
    '<path d="M6 3h12a3 3 0 0 1 3 3v2h-4M6 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-2H9v2a3 3 0 0 1-3 3m11-5V6a3 3 0 0 1 1-3M7 8h6m-6 4h5"/>',
  play: '<path stroke="none" fill="currentColor" d="M6 4Q6 2 8 3l13 8q1.5 1 0 2L8 21Q6 22 6 20Z"/>',
  pause: '<path stroke-width="5" stroke-linecap="butt" d="M8 4v16m8-16v16"/>',
  prev: '<path fill="currentColor" d="M18 5v14l-10-7zM5 5v14"/>',
  next: '<path fill="currentColor" d="M6 5v14l10-7zM19 5v14"/>',
}
export const icon = (key: keyof typeof icons, size = 20) =>
  '<svg aria-hidden="true" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">' +
  icons[key] +
  '</svg>'
