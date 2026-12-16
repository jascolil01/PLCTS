'use strict';
/* PLC "laptop" online view: live ladder logic + I/O table */
const PlcView = (function () {
  const CW = 120, RH = 74;
  let B = null, TN = {};
  const ADDR = {
    ab: (t) => { let m; if (t === 'AI4') return 'RIO1:3:I.Ch0Data'; if ((m = /^I1\.(\d)$/.exec(t))) return `RIO1:1:I.Pt0${m[1]}.Data`; if ((m = /^Q1\.(\d)$/.exec(t))) return `RIO1:2:O.Pt0${m[1]}.Data`; if ((m = /^I0\.(\d)$/.exec(t))) return `Local:1:I.Data.${m[1]}`; if ((m = /^Q0\.(\d)$/.exec(t))) return `Local:2:O.Data.${m[1]}`; if ((m = /^AI(\d)$/.exec(t))) return `Local:3:I.Ch${m[1]}Data`; return ''; },
    s7: (t) => { let m; if (t === 'AI4') return '%IW256'; if ((m = /^I1\.(\d)$/.exec(t))) return `%I2.${m[1]}`; if ((m = /^Q1\.(\d)$/.exec(t))) return `%Q2.${m[1]}`; if ((m = /^I0\.(\d)$/.exec(t))) return `%I0.${m[1]}`; if ((m = /^Q0\.(\d)$/.exec(t))) return `%Q0.${m[1]}`; if ((m = /^AI(\d)$/.exec(t))) return `%IW${96 + 2 * m[1]}`; return ''; },
  };
  const addr = (t) => (B && ADDR[B] ? ADDR[B](t) : '') || t;
  const ident = (t) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(TN[t] || '');
  // top line of a contact/coil: the tag name as the programming software shows it
  const nm = (t) => !B ? t : B === 'ab' ? (ident(t) ? TN[t] : t) : `"${ident(t) ? TN[t] : t}"`;
  // bottom line: the alias / absolute address, or the description
  const ds = (t) => { if (!B) return (TN[t] || '').replace(/_/g, ' '); const a = ADDR[B](t); if (a) return B === 'ab' ? `<${a}>` : a; return ident(t) ? '' : (TN[t] || '').replace(/_/g, ' '); };
  function layout(n) {
    if (n.t === 'no' || n.t === 'nc') return { w: CW, h: RH, n };
    if (n.t === 'cmp') return { w: 140, h: RH, n };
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
      el('text', { x: x + 60, y: y - 20, class: 'ltag', 'text-anchor': 'middle', text: nm(n.tag) }, g);
      el('text', { x: x + 60, y: y + 28, class: 'ldesc', 'text-anchor': 'middle', text: ds(n.tag) }, g);
      const hl = el('rect', { x: x + 46, y: y - 15, width: 28, height: 30, class: 'lhl' }, g);
      refs.push({ hl, n });
      return;
    }
    if (n.t === 'cmp') {
      const g = el('g', {}, svg);
      el('line', { x1: x, y1: y, x2: x + 10, y2: y, class: 'lw' }, g);
      el('line', { x1: x + 130, y1: y, x2: x + 140, y2: y, class: 'lw' }, g);
      el('rect', { x: x + 10, y: y - 16, width: 120, height: 32, class: 'lbox' }, g);
      el('text', { x: x + 70, y: y - 2, class: 'ltag', 'text-anchor': 'middle', text: `${nm(n.tag)} ${n.op} ${n.v}` }, g);
      const val = el('text', { x: x + 70, y: y + 11, class: 'ldesc', 'text-anchor': 'middle', text: '' }, g);
      el('text', { x: x + 70, y: y + 30, class: 'ldesc', 'text-anchor': 'middle', text: ds(n.tag) }, g);
      const hl = el('rect', { x: x + 10, y: y - 16, width: 120, height: 32, class: 'lhl' }, g);
      refs.push({ hl, n, val });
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

  function build(container, program, tagNames, analog, brand) {
    B = brand || null; TN = tagNames || {};
    container.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'plc-head';
    head.innerHTML = '<div class="plc-status" id="plc-status"></div><div class="plc-io" id="plc-io"></div>' + (analog ? `<details class="plc-cfg"><summary>⚙ Analog input setup</summary>
      <div id="cfg-fields"></div><button class="btn small" id="cfg-save">Download to PLC</button></details>` : '');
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
        el('text', { x: W - 140, y: oy - 22, class: 'ltag', 'text-anchor': 'middle', text: nm(r.out.tag) }, o);
        el('text', { x: W - 140, y: oy + 32, class: 'ldesc', 'text-anchor': 'middle', text: ds(r.out.tag) }, o);
        const hl = el('rect', { x: W - 163, y: oy - 17, width: 46, height: 34, class: 'lhl' }, o);
        outs.push({ hl, tag: r.out.tag });
      } else if (r.out.t === 'ctu') {
        o = el('g', {}, svg);
        el('rect', { x: W - 200, y: oy - 26, width: 150, height: 52, class: 'lbox' }, o);
        el('text', { x: W - 125, y: oy - 6, class: 'ltag', 'text-anchor': 'middle', text: `CTU  ${nm(r.out.tag)}` }, o);
        const acc = el('text', { x: W - 125, y: oy + 12, class: 'ldesc', 'text-anchor': 'middle', text: '' }, o);
        el('line', { x1: W - 50, y1: oy, x2: W - 40, y2: oy, class: 'lw' }, o);
        outs.push({ ctu: r.out.tag, acc });
      } else {
        o = el('g', {}, svg);
        el('rect', { x: W - 200, y: oy - 26, width: 150, height: 58, class: 'lbox' }, o);
        el('text', { x: W - 125, y: oy - 10, class: 'ltag', 'text-anchor': 'middle', text: `TON  ${nm(r.out.tag)}` }, o);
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
    let cfgInit = false;
    return {
      update(plc) {
        const tags = plc.tags || {};
        if (analog && !cfgInit && document.getElementById('cfg-lo')) {
          cfgInit = true;
          const L = { ai0lo: 'AI0 4 mA =', ai0hi: 'AI0 20 mA =', ai1lo: 'AI1 4 mA =', ai1hi: 'AI1 20 mA =', ai1type: 'AI1 RTD type', tcType: 'TC type' };
          const OPT = { ai1type: ['PT100', 'PT1000'], tcType: ['J', 'K'] };
          document.getElementById('cfg-fields').innerHTML = Object.keys(plc.cfg).map(k => `<div><label>${L[k] || k} ${OPT[k] ? `<select data-cfg="${k}">${OPT[k].map(o => `<option ${plc.cfg[k] === o ? 'selected' : ''}>${o}</option>`).join('')}</select>` : `<input type="number" data-cfg="${k}" value="${plc.cfg[k]}">`}</label></div>`).join('');
          document.getElementById('cfg-save').onclick = () => { const cfg = {}; document.querySelectorAll('[data-cfg]').forEach(i => cfg[i.dataset.cfg] = OPT[i.dataset.cfg] ? i.value : +i.value); App.setPlcCfg(plc, cfg); };
        }
        const on = plc.powered;
        for (const r of refs) {
          const v = r.n.t === 'cmp' ? PLCLogic.ev(r.n, tags) : r.n.t === 'no' ? !!tags[r.n.tag] : !tags[r.n.tag];
          r.hl.setAttribute('class', 'lhl' + (on && v ? ' on' : ''));
          if (r.val) r.val.textContent = on ? `value = ${(+tags[r.n.tag] || 0).toFixed(1)}` : '';
        }
        for (const o of outs) {
          if (o.ctu) { o.acc.textContent = `ACC ${on ? tags[o.ctu + '.ACC'] || 0 : 0}`; continue; }
          if (o.hl) o.hl.setAttribute('class', 'lhl' + (on && tags[o.tag] ? ' on' : ''));
          else {
            const tm = (plc.timers || {})[o.timer] || { acc: 0 };
            o.acc.textContent = `PRE ${o.pre.toFixed(1)} s   ACC ${tm.acc.toFixed(1)} s`;
            o.st.textContent = `EN ${tags[o.timer + '.EN'] ? 1 : 0}   DN ${tags[o.timer + '.DN'] ? 1 : 0}`;
          }
        }
        const s = document.getElementById('plc-status');
        const nf = Object.keys(plc.forces || {}).length;
        if (s) s.innerHTML = (on && plc.halt ? `<span class="dot bad"></span> ONLINE — ${plc.label}: <b class="plc-halt">${plc.halt}</b> (program not scanning, outputs off)` : on ? `<span class="dot on"></span> ONLINE — ${plc.label} in RUN mode${B === 'ab' ? ' · Logix-style ladder (tags with I/O aliases)' : B === 's7' ? ' · TIA-style LAD (symbolic tags, % addresses)' : ''}` : `<span class="dot"></span> NO COMMUNICATION — ${plc.label} has no power`) + (nf ? `<span class="plc-force-warn">⚠ FORCES ENABLED (${nf})</span>` : ' <span class="small">· click an I/O point to force it</span>');
        if (s && plc.netx && typeof PLC_DIAG === 'function') {
          let dg = document.getElementById('plc-diag');
          if (!dg) { dg = document.createElement('div'); dg.id = 'plc-diag'; dg.className = 'plc-diag'; s.after(dg); }
          dg.innerHTML = PLC_DIAG(plc, B);
        }
        const io = document.getElementById('plc-io');
        if (io) {
          const cells = [];
          const F = plc.forces || {};
          const fc = (k) => k in F ? ` forced" title="FORCED ${F[k] ? 'ON' : 'OFF'} — click to change` : '" title="Click to force ON / OFF / remove';
          for (const k of Object.keys(tagNames).filter(k => /^I\d/.test(k))) cells.push(`<div data-io="${k}" class="io ${on && tags[k] ? 'on' : ''}${fc(k)}"><b>${addr(k)}</b><span>${B && ident(k) ? TN[k].replace(/_/g, ' ') : tagNames[k]}</span></div>`);
          for (const k of Object.keys(tagNames).filter(k => /^Q\d/.test(k))) cells.push(`<div data-io="${k}" class="io out ${on && tags[k] ? 'on' : ''}${fc(k)}"><b>${addr(k)}</b><span>${B && ident(k) ? TN[k].replace(/_/g, ' ') : tagNames[k]}</span></div>`);
          for (const k of Object.keys(tagNames).filter(k => /^AI\d/.test(k))) cells.push(`<div class="io ai"><b>${addr(k)} = ${on ? (+tags[k] || 0).toFixed(1) : '--'}</b><span>${tagNames[k]}</span></div>`);
          cells.push(`<div class="io bit ${on && tags.Run ? 'on' : ''}"><b>Run</b><span>internal bit</span></div>`);
          cells.push(`<div class="io bit ${on && tags.Fault ? 'on' : ''}"><b>Fault</b><span>internal bit</span></div>`);
          io.innerHTML = cells.join('');
        }
      },
    };
  }
  return { build };
})();
