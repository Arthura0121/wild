const icons = {
  play: '<path fill="currentColor" stroke="none" d="M5 3.9c0-1 1-1.5 1.9-1L21 11c.8.5.8 1.5 0 2L6.9 21.1c-.9.5-1.9 0-1.9-1Z"/>',
  arrow: '<path d="M3 12h18m-7-7 7 7-7 7"/>',
  load: '<path d="M2 18V6a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Zm0-8h20"/>',
  multi:
    '<circle cx="9" cy="8" r="4"/><path d="M2 20v-1c0-7 14-7 14 0v1M16 4a4 4 0 0 1 0 8m2 3q4 1 4 5"/>',
  settings:
    '<circle cx="12" cy="12" r="3.55"/><path d="M10 2h4l.65 2.7 2.15.95L19 4.3l2.7 3.5-1.8 2.2.2 2.6 2 1.6-1.9 4-2.7-.5-2 1.3-.3 2.65H9L8.5 19l-2-1.3-2.7.5-1.9-4 2-1.6.2-2.6-1.8-2.2L5 4.3l2.2 1.35 2.15-.95Z"/>',
  screen: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
  keys: '<rect x="1.5" y="5" width="21" height="14" rx="2"/><path d="M5 9h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M5 12h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M8 15.2h8"/>',
  sound:
    '<path d="M3 9v6h4l5 4V5L7 9Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute: '<path d="M3 9v6h4l5 4V5L7 9Zm13 0 6 6m-6 0 6-6"/>',
  pyramid:
    '<path d="M2 17 10 6l7 11H2Zm8-11 1 11m3-5 3-4 5 9h-5M5 19h14"/><circle cx="15" cy="5" r="1.5"/>',
  close: '<path d="M5 5 19 19M5 19 19 5"/>',
  pause: '<path stroke-width="3" d="M8 6v12m8-12v12"/>',
  sun: '<circle cx="12" cy="12" r="4.7"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2.2 2.2m11.6 11.6L20 20M4 20l2.2-2.2M17.8 6.2 20 4"/>',
};
export const icon = (key) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true">' + icons[key] + "</svg>";
