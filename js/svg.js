'use strict';
const SVGNS = 'http://www.w3.org/2000/svg';
function el(tag, attrs, parent) {
  const e = document.createElementNS(SVGNS, tag);
  if (attrs) for (const k in attrs) {
    if (k === 'text') e.textContent = attrs[k];
    else if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
  }
  if (parent) parent.appendChild(e);
  return e;
}
function txt(g, x, y, text, cls, extra) {
  return el('text', Object.assign({ x, y, class: cls || 'clbl', 'text-anchor': 'middle', text }, extra || {}), g);
}
function polar(m, deg) { const r = deg * Math.PI / 180; return [m * Math.cos(r), m * Math.sin(r)]; }
