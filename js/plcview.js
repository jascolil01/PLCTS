'use strict';
/* PLC "laptop" online view: live ladder logic + I/O table */
const PlcView = (function () {
  const CW = 120, RH = 74;
  function layout(n) {
    if (n.t === 'no' || n.t === 'nc') return { w: CW, h: RH, n };
    const kids = n.items.map(layout);
    if (n.t === 'ser') return { w: kids.reduce((a, k) => a + k.w, 0), h: Math.max(...kids.map(k => k.h)), n, kids };
    return { w: Math.max(...kids.map(k => k.w)) + 20, h: kids.reduce((a, k) => a + k.h, 0), n, kids };
  }
  function draw(svg, lo, x, y, refs, tags) {
    const n = lo.n;
    if (n.t === 'no' || n.t === 'nc') {
      const g = el('g', { class: 'lc' }, svg);
      el('line', { x1: x, y1: y, x2: x + 45, y2: y, class: 'lw' }, g);
      el('line', { x1: x + 75, y1: y, x2: x + CW, y2: y, class: 'lw' }, g);
      el('line', { x1: x + 48, y1: y - 13, x2: x + 48, y2: y + 13, class: 'lsym' }, g);
      el('line', { x1: x + 72, y1: y - 13, x2: x + 72, y2: y + 13, class: 'lsym' }, g);
      if (n.t === 'nc') el('line', { x1: x + 44, y1: y + 13, x2: x + 76, y2: y - 13, class: 'lsym' }, g);
      el('text', { x: x + 60, y: y - 20, class: 'ltag', 'text-anchor': 'middle', text: n.tag }, g);
      el('text', { x: x + 60, y: y + 28, class: 'ldesc', 'text-anchor': 'middle', text: (tags[n.tag] || '').replace(/_/g, ' ') }, g);
      const hl = el('rect', { x: x + 46, y: y - 15, width: 28, height: 30, class: 'lhl' }, g);
      refs.push({ hl, n });
      return;
    }
    if (n.t === 'ser') {
      let cx = x;
      lo.kids.forEach(k => { draw(svg, k, cx, y, refs, tags); cx += k.w; });
      return;
    }
    let cy = y;
    lo.kids.forEach(k => {
      draw(svg, k, x + 10, cy, refs, tags);
      el('line', { x1: x, y1: cy, x2: x + 10, y2: cy, class: 'lw' }, svg);
      if (k.w + 10 < lo.w) el('line', { x1: x + 10 + k.w, y1: cy, x2: x + lo.w, y2: cy, class: 'lw' }, svg);
      cy += k.h;
    });
    const last = y + lo.h - lo.kids[lo.kids.length - 1].h;
    el('line', { x1: x, y1: y, x2: x, y2: last, class: 'lw' }, svg);
    el('line', { x1: x + lo.w, y1: y, x2: x + lo.w, y2: last, class: 'lw' }, svg);
  }

  function build(container, program, tagNames) {
    container.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'plc-head';
    head.innerHTML = '<div class="plc-status" id="plc-status"></div><div class="plc-io" id="plc-io"></div>';
    container.appendChild(head);
    const svg = el('svg', { class: 'ladder' });
    container.appendChild(svg);
    const W = 980;
    let y = 30;
    const refs = [], outs = [];
    program.forEach((r, i) => {
      const lo = layout(r.logic);
      el('text', { x: 50, y: y - 4, class: 'lcmt', text: `Rung ${i}: ${r.cmt}` }, svg);
      y += 22;
      el('text', { x: 14, y: y + 5, class: 'lnum', text: String(i) }, svg);
      draw(svg, lo, 40, y + 14, refs, tagNames);
      const ox = 40 + lo.w;
      const oy = y + 14;
      el('line', { x1: ox, y1: oy, x2: W - 170, y2: oy, class: 'lw' }, svg);
      let o;
      if (r.out.t === 'coil') {
        o = el('g', {}, svg);
        el('path', { d: `M${W - 160} ${oy - 15} a 18 18 0 0 0 0 30 M${W - 120} ${oy - 15} a 18 18 0 0 1 0 30`, class: 'lsym', fill: 'none' }, o);
        el('line', { x1: W - 170, y1: oy, x2: W - 162, y2: oy, class: 'lw' }, o);
        el('line', { x1: W - 118, y1: oy, x2: W - 40, y2: oy, class: 'lw' }, o);
        el('text', { x: W - 140, y: oy - 22, class: 'ltag', 'text-anchor': 'middle', text: r.out.tag }, o);
        el('text', { x: W - 140, y: oy + 32, class: 'ldesc', 'text-anchor': 'middle', text: (tagNames[r.out.tag] || '').replace(/_/g, ' ') }, o);
        const hl = el('rect', { x: W - 163, y: oy - 17, width: 46, height: 34, class: 'lhl' }, o);
        outs.push({ hl, tag: r.out.tag });
      } else {
        o = el('g', {}, svg);
        el('rect', { x: W - 200, y: oy - 26, width: 150, height: 58, class: 'lbox' }, o);
        el('text', { x: W - 125, y: oy - 10, class: 'ltag', 'text-anchor': 'middle', text: `TON  ${r.out.tag}` }, o);
        const acc = el('text', { x: W - 125, y: oy + 6, class: 'ldesc', 'text-anchor': 'middle', text: '' }, o);
        const st = el('text', { x: W - 125, y: oy + 22, class: 'ldesc', 'text-anchor': 'middle', text: '' }, o);
        el('line', { x1: W - 50, y1: oy, x2: W - 40, y2: oy, class: 'lw' }, o);
        outs.push({ timer: r.out.tag, pre: r.out.pre, acc, st });
      }
      y += lo.h + 18;
    });
    el('line', { x1: 40, y1: 40, x2: 40, y2: y, class: 'lrail' }, svg);
    el('line', { x1: W - 40, y1: 40, x2: W - 40, y2: y, class: 'lrail' }, svg);
    svg.setAttribute('viewBox', `0 0 ${W} ${y + 10}`);
    return {
      update(plc) {
        const tags = plc.tags || {};
        const on = plc.powered;
        for (const r of refs) {
          const v = r.n.t === 'no' ? !!tags[r.n.tag] : !tags[r.n.tag];
          r.hl.setAttribute('class', 'lhl' + (on && v ? ' on' : ''));
        }
        for (const o of outs) {
          if (o.hl) o.hl.setAttribute('class', 'lhl' + (on && tags[o.tag] ? ' on' : ''));
          else {
            const tm = (plc.timers || {})[o.timer] || { acc: 0 };
            o.acc.textContent = `PRE ${o.pre.toFixed(1)} s   ACC ${tm.acc.toFixed(1)} s`;
            o.st.textContent = `EN ${tags[o.timer + '.EN'] ? 1 : 0}   DN ${tags[o.timer + '.DN'] ? 1 : 0}`;
          }
        }
        const s = document.getElementById('plc-status');
        if (s) s.innerHTML = on ? '<span class="dot on"></span> ONLINE — PLC1 in RUN mode' : '<span class="dot"></span> NO COMMUNICATION — PLC1 has no power';
        const io = document.getElementById('plc-io');
        if (io) {
          const cells = [];
          for (let i = 0; i < 6; i++) cells.push(`<div class="io ${on && tags['I0.' + i] ? 'on' : ''}"><b>I0.${i}</b><span>${tagNames['I0.' + i]}</span></div>`);
          for (let i = 0; i < 3; i++) cells.push(`<div class="io out ${on && tags['Q0.' + i] ? 'on' : ''}"><b>Q0.${i}</b><span>${tagNames['Q0.' + i]}</span></div>`);
          cells.push(`<div class="io bit ${on && tags.Run ? 'on' : ''}"><b>Run</b><span>internal bit</span></div>`);
          cells.push(`<div class="io bit ${on && tags.Fault ? 'on' : ''}"><b>Fault</b><span>internal bit</span></div>`);
          io.innerHTML = cells.join('');
        }
      },
    };
  }
  return { build };
})();
