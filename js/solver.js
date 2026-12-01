'use strict';
/*
 * Circuit solver.
 * Modified nodal analysis with complex numbers (phasors) for AC, real for DC.
 * AC and DC are solved separately (superposition): in the AC solve every DC
 * source is a 0 V source and vice-versa.
 *
 * Element kinds:
 *   {k:'S', a, b}                 ideal short (wire, closed contact)
 *   {k:'R', a, b, r}              resistor / load impedance (ohms)
 *   {k:'V', a, b, ac:[re,im]} or {k:'V', a, b, dc:volts}   voltage source, a = +
 *   {k:'E', a, b, cp, cn, g}      voltage-controlled voltage source (transformer)
 *   {k:'I', a, b, dc|ac}          current source, current flows a -> through source -> b
 * Node 'GND' is the reference.
 */
const Solver = (function () {
  function makeUF() {
    const p = new Map();
    function find(x) {
      if (!p.has(x)) { p.set(x, x); return x; }
      let r = x;
      while (p.get(r) !== r) r = p.get(r);
      while (p.get(x) !== r) { const n = p.get(x); p.set(x, r); x = n; }
      return r;
    }
    function union(a, b) {
      const ra = find(a), rb = find(b);
      if (ra === rb) return;
      if (ra === 'GND') p.set(rb, ra); else p.set(ra, rb);
    }
    return { find, union, keys: () => p.keys() };
  }

  // Gaussian elimination with partial pivoting on complex matrix (split re/im)
  function csolve(N, Ar, Ai, br, bi) {
    for (let k = 0; k < N; k++) {
      let piv = k, best = -1;
      for (let i = k; i < N; i++) {
        const m = Ar[i * N + k] * Ar[i * N + k] + Ai[i * N + k] * Ai[i * N + k];
        if (m > best) { best = m; piv = i; }
      }
      if (best < 1e-30) continue;
      if (piv !== k) {
        for (let j = 0; j < N; j++) {
          let t = Ar[k * N + j]; Ar[k * N + j] = Ar[piv * N + j]; Ar[piv * N + j] = t;
          t = Ai[k * N + j]; Ai[k * N + j] = Ai[piv * N + j]; Ai[piv * N + j] = t;
        }
        let t = br[k]; br[k] = br[piv]; br[piv] = t;
        t = bi[k]; bi[k] = bi[piv]; bi[piv] = t;
      }
      const pr = Ar[k * N + k], pi = Ai[k * N + k], d = pr * pr + pi * pi;
      for (let i = k + 1; i < N; i++) {
        const ar = Ar[i * N + k], ai = Ai[i * N + k];
        if (ar === 0 && ai === 0) continue;
        const fr = (ar * pr + ai * pi) / d, fi = (ai * pr - ar * pi) / d;
        for (let j = k; j < N; j++) {
          const xr = Ar[k * N + j], xi = Ai[k * N + j];
          if (xr === 0 && xi === 0) continue;
          Ar[i * N + j] -= fr * xr - fi * xi;
          Ai[i * N + j] -= fr * xi + fi * xr;
        }
        br[i] -= fr * br[k] - fi * bi[k];
        bi[i] -= fr * bi[k] + fi * br[k];
      }
    }
    const xr = new Float64Array(N), xi = new Float64Array(N);
    for (let i = N - 1; i >= 0; i--) {
      let sr = br[i], si = bi[i];
      for (let j = i + 1; j < N; j++) {
        const ar = Ar[i * N + j], ai = Ai[i * N + j];
        if (ar === 0 && ai === 0) continue;
        sr -= ar * xr[j] - ai * xi[j];
        si -= ar * xi[j] + ai * xr[j];
      }
      const pr = Ar[i * N + i], pi = Ai[i * N + i], d = pr * pr + pi * pi;
      if (d < 1e-30) continue;
      xr[i] = (sr * pr + si * pi) / d;
      xi[i] = (si * pr - sr * pi) / d;
    }
    return [xr, xi];
  }

  const LEAK = 1e-7; // 10 Mohm from every node to ground (keeps floating nodes defined)

  function voltages(elems, mode, opts) {
    const refl = opts && opts.refl;
    const uf = makeUF();
    uf.find('GND');
    for (const e of elems) {
      uf.find(e.a); uf.find(e.b);
      if (e.k === 'E') { uf.find(e.cp); uf.find(e.cn); }
      if (e.k === 'S') uf.union(e.a, e.b);
    }
    const idx = new Map();
    let n = 0;
    for (const name of Array.from(uf.keys())) {
      const r = uf.find(name);
      if (r !== 'GND' && !idx.has(r)) idx.set(r, n++);
    }
    const I = (name) => { const r = uf.find(name); return r === 'GND' ? -1 : idx.get(r); };
    const srcs = [];
    for (const e of elems) {
      if (e.k === 'V' || e.k === 'E') {
        if (uf.find(e.a) === uf.find(e.b)) continue; // shorted source: ignore
        srcs.push(e);
      }
    }
    const N = n + srcs.length;
    const Ar = new Float64Array(N * N), Ai = new Float64Array(N * N);
    const br = new Float64Array(N), bi = new Float64Array(N);
    for (let i = 0; i < n; i++) Ar[i * N + i] += LEAK;
    const addG = (a, b, g) => {
      if (a >= 0) Ar[a * N + a] += g;
      if (b >= 0) Ar[b * N + b] += g;
      if (a >= 0 && b >= 0) { Ar[a * N + b] -= g; Ar[b * N + a] -= g; }
    };
    for (const e of elems) {
      if (e.k === 'R') addG(I(e.a), I(e.b), 1 / Math.max(e.r, 1e-6));
    }
    for (const e of elems) if (e.k === 'I') {
      // current source: e.dc / e.ac amps flow from a, through the source, out of b
      const a = I(e.a), b = I(e.b);
      const re = mode === 'dc' ? (e.dc || 0) : (e.ac ? e.ac[0] : 0), im = mode === 'ac' && e.ac ? e.ac[1] : 0;
      if (a >= 0) { br[a] -= re; bi[a] -= im; }
      if (b >= 0) { br[b] += re; bi[b] += im; }
    }
    srcs.forEach((e, k) => {
      const row = n + k, a = I(e.a), b = I(e.b);
      if (a >= 0) { Ar[a * N + row] += 1; Ar[row * N + a] += 1; }
      if (b >= 0) { Ar[b * N + row] -= 1; Ar[row * N + b] -= 1; }
      if (e.k === 'V') {
        if (mode === 'ac' && e.ac) { br[row] = e.ac[0]; bi[row] = e.ac[1]; }
        if (mode === 'dc' && e.dc) { br[row] = e.dc; }
      } else {
        const cp = I(e.cp), cn = I(e.cn);
        if (cp >= 0) Ar[row * N + cp] -= e.g;
        if (cn >= 0) Ar[row * N + cn] += e.g;
        if (refl) { // ideal transformer: secondary current is reflected into the primary
          if (cp >= 0) Ar[cp * N + row] -= e.g;
          if (cn >= 0) Ar[cn * N + row] += e.g;
        }
      }
    });
    const [xr, xi] = csolve(N, Ar, Ai, br, bi);
    return {
      v(name) {
        if (!uf.keys) return [0, 0];
        const r = uf.find(name);
        if (r === 'GND') return [0, 0];
        const i = idx.get(r);
        if (i === undefined) return [0, 0];
        return [xr[i], xi[i]];
      }
    };
  }

  // Ohmmeter: resistance between a and b using passive elements only.
  function resistance(elems, a, b) {
    const uf = makeUF();
    for (const e of elems) { uf.find(e.a); uf.find(e.b); if (e.k === 'S') uf.union(e.a, e.b); }
    const ra = uf.find(a), rb = uf.find(b);
    if (ra === rb) return 0;
    const adj = new Map();
    const rs = [];
    for (const e of elems) {
      if (e.k !== 'R') continue;
      const x = uf.find(e.a), y = uf.find(e.b);
      if (x === y) continue;
      rs.push([x, y, e.r]);
      if (!adj.has(x)) adj.set(x, []);
      if (!adj.has(y)) adj.set(y, []);
      adj.get(x).push(y); adj.get(y).push(x);
    }
    const seen = new Set([ra]);
    const q = [ra];
    while (q.length) {
      const x = q.pop();
      for (const y of adj.get(x) || []) if (!seen.has(y)) { seen.add(y); q.push(y); }
    }
    if (!seen.has(rb)) return Infinity;
    const idx = new Map();
    let n = 0;
    for (const x of seen) if (x !== rb) idx.set(x, n++);
    const Ar = new Float64Array(n * n), Ai = new Float64Array(n * n);
    const br = new Float64Array(n), bi = new Float64Array(n);
    for (const [x, y, r] of rs) {
      if (!seen.has(x)) continue;
      const g = 1 / Math.max(r, 1e-6);
      const i = x === rb ? -1 : idx.get(x), j = y === rb ? -1 : idx.get(y);
      if (i >= 0) Ar[i * n + i] += g;
      if (j >= 0) Ar[j * n + j] += g;
      if (i >= 0 && j >= 0) { Ar[i * n + j] -= g; Ar[j * n + i] -= g; }
    }
    br[idx.get(ra)] = 1;
    const [xr] = csolve(n, Ar, Ai, br, bi);
    return xr[idx.get(ra)];
  }

  return { voltages, resistance };
})();
if (typeof module !== 'undefined') module.exports = Solver;
