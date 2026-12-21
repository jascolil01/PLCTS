'use strict';
/* Interface chrome shared by every screen: the light / dark theme switch and the line-icon set used in place of emoji */

const ICON_PATHS = {
  logo: '<rect x="2" y="2" width="20" height="20" rx="5"/><path d="M13 5.5 8 13h4l-1.5 5.5L16 11h-4z" fill="currentColor" stroke="none"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  arrow: '<path d="M5 12h13M13 6l6 6-6 6"/>',
  play: '<path d="M7 5l12 7-12 7z" fill="currentColor"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  dice: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8.5" cy="8.5" r="1.3" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/>',
  cap: '<path d="M2.5 9 12 4.5 21.5 9 12 13.5z"/><path d="M6.5 11v4.5c0 1.5 2.5 3 5.5 3s5.5-1.5 5.5-3V11M21.5 9v5"/>',
  repeat: '<path d="M4 11V9a3 3 0 0 1 3-3h12M16 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H5M8 21l-3-3 3-3"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  puzzle: '<path d="M10 4h4v3a1.5 1.5 0 0 0 3 0V4h3v6h-3a1.5 1.5 0 0 0 0 3h3v7h-6v-3a1.5 1.5 0 0 0-3 0v3H4v-7h3a1.5 1.5 0 0 0 0-3H4V4h6"/>',
  siren: '<path d="M6 18v-6a6 6 0 0 1 12 0v6M4 21h16M12 2v2M3.5 6.5 5 8M20.5 6.5 19 8"/><path d="M4 18h16"/>',
  ruler: '<path d="M3 17 17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>',
  book: '<path d="M4 4.5h6a2 2 0 0 1 2 2V20a1.5 1.5 0 0 0-1.5-1.5H4zM20 4.5h-6a2 2 0 0 0-2 2V20a1.5 1.5 0 0 1 1.5-1.5H20z"/>',
  flask: '<path d="M9 3h6M10 3v6l-5.5 9.5A1.6 1.6 0 0 0 6 21h12a1.6 1.6 0 0 0 1.4-2.5L14 9V3M7.5 15h9"/>',
  plug: '<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/>',
  hand: '<path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11M11 10.5V4a1.5 1.5 0 0 1 3 0v7M14 10.5V5.5a1.5 1.5 0 0 1 3 0V14c0 4-2.5 7-6 7-2.6 0-4.2-1.4-5.6-3.9L3.6 13a1.5 1.5 0 0 1 2.6-1.5L8 14"/>',
  meter: '<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><rect x="8" y="5.5" width="8" height="5" rx="1"/><circle cx="12" cy="15.5" r="2.5"/>',
  clamp: '<path d="M12 21v-6M8 21h8M12 15a6 6 0 1 1 4.2-10.3"/><path d="M16.5 3.5 14 6"/>',
  tick: '<path d="M14 4l6 6-9 9H5v-6z"/><path d="M3 21l2-2"/>',
  rotation: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 3.5v4h-4"/>',
  thermal: '<path d="M10 4a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0z"/><path d="M12 9v7"/>',
  pq: '<path d="M2 12h3l2.5-7 4 14 3-10 2 3H22"/>',
  cal: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M7 9h4M7 13h10M9 21h6"/>',
  clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/>',
  sound: '<path d="M4 9.5h4l5-4v13l-5-4H4z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>',
  mute: '<path d="M4 9.5h4l5-4v13l-5-4H4z"/><path d="M17 9.5l5 5M22 9.5l-5 5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17.2v.3"/>',
  bulb: '<path d="M9 18h6M10 21h4M8.5 14.5A6 6 0 1 1 15.5 14.5c-.8.7-1.5 1.6-1.5 2.5v1h-4v-1c0-.9-.7-1.8-1.5-2.5z"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.5h6V4M8.5 10h7M8.5 14h7M8.5 18h4"/>',
  log: '<path d="M5 4h14v16H5zM8.5 8h7M8.5 12h7M8.5 16h4"/>',
  factory: '<path d="M3 20V10l5 3V10l5 3V5h4v15zM3 20h18"/>',
  print: '<path d="M4 4h16v16H4zM4 9h16M9 9v11"/>',
  laptop: '<rect x="4.5" y="5" width="15" height="10" rx="1.5"/><path d="M2.5 19h19l-2-4h-15z"/>',
  bolt: '<path d="M13 3 6 13h5l-1 8 7-10h-5z"/>',
  chart: '<path d="M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6"/>',
  wrench: '<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5a4 4 0 0 1-2-2z"/>',
  snow: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 2 3-2M9 20l3-2 3 2"/>',
};
const ICON = (n, size = 20, cls = '') => `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICON_PATHS[n] || ''}</svg>`;

const Theme = {
  KEY: 'plcts.theme',
  get() { return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'; },
  set(t) {
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem(this.KEY, JSON.stringify(t)); } catch (e) { /* storage blocked */ }
    this.paint();
  },
  toggle() { this.set(this.get() === 'light' ? 'dark' : 'light'); },
  paint() {
    const light = this.get() === 'light';
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = light ? '#ffffff' : '#0b0e12';
    document.querySelectorAll('[data-theme-toggle]').forEach(b => {
      const label = light ? 'Switch to dark mode' : 'Switch to light mode';
      b.innerHTML = ICON(light ? 'moon' : 'sun', 18) + (b.dataset.themeToggle === 'text' ? `<span>${light ? 'Dark' : 'Light'}</span>` : '');
      b.setAttribute('aria-label', label); b.title = label;
    });
  },
  init() {
    document.addEventListener('click', (e) => { const b = e.target.closest('[data-theme-toggle]'); if (b) this.toggle(); });
    // follow the system setting until the person picks one
    try {
      const mq = matchMedia('(prefers-color-scheme: light)');
      mq.addEventListener('change', (e) => { if (localStorage.getItem(this.KEY) === null) { document.documentElement.dataset.theme = e.matches ? 'light' : 'dark'; this.paint(); } });
    } catch (e) { /* old browser */ }
    this.paint();
  },
};

/* swap the emoji in the static chrome for line icons */
function decorateChrome() {
  document.querySelectorAll('[data-ic]').forEach(e => { if (!e.querySelector('.ic')) e.insertAdjacentHTML('afterbegin', ICON(e.dataset.ic, +(e.dataset.icSize || 18))); });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { decorateChrome(); Theme.init(); });
else { decorateChrome(); Theme.init(); }
