
/* ================= drawing helpers ================= */
function ell(g, x, y, rx, ry) { g.beginPath(); g.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), 0, 0, TAU); }
function circ(g, x, y, r) { g.beginPath(); g.arc(x, y, Math.max(.1, r), 0, TAU); }
function rrect(g, x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
function poly(g, pts) { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); }
function lg(g, x0, y0, x1, y1, stops) { const gr = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c)); return gr; }
function shadow(g, x, y, rx, ry, a = .28) { g.fillStyle = `rgba(10,12,5,${a})`; ell(g, x + rx * .25, y + 1, rx, ry); g.fill(); }
const GLOW = {};
function glow(col) {
  if (GLOW[col]) return GLOW[col];
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, col); gr.addColorStop(.35, col.replace(/[\d.]+\)$/, '.35)')); gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return GLOW[col] = c;
}
function drawGlow(g, x, y, r, col, a = 1) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(glow(col), x - r, y - r, r * 2, r * 2); g.restore(); }

function catmull(pts, step = 10) {
  const out = []; const P = [pts[0], ...pts, pts[pts.length - 1]];
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push({
        x: .5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        y: .5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
      });
    }
  }
  const l = pts[pts.length - 1]; out.push({ x: l[0], y: l[1] }); return out;
}
function buildPath(pts) {
  const s = catmull(pts, 12); let cum = 0; const cs = [0];
  for (let i = 1; i < s.length; i++) { cum += Math.hypot(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y); cs.push(cum); }
  return { pts: s, cum: cs, len: cum };
}
function posAt(p, d) {
  d = clamp(d, 0, p.len); let lo = 0, hi = p.cum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p.cum[m] <= d) lo = m; else hi = m; }
  const a = p.pts[lo], b = p.pts[hi], sl = p.cum[hi] - p.cum[lo] || 1, t = (d - p.cum[lo]) / sl;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, a: Math.atan2(b.y - a.y, b.x - a.x) };
}
function nearestOnPath(paths, x, y) {
  let best = { dist: 1e9 };
  paths.forEach((p, pi) => {
    for (let i = 1; i < p.pts.length; i++) {
      const a = p.pts[i - 1], b = p.pts[i], vx = b.x - a.x, vy = b.y - a.y, L = vx * vx + vy * vy || 1;
      const t = clamp(((x - a.x) * vx + (y - a.y) * vy) / L, 0, 1), px = a.x + vx * t, py = a.y + vy * t;
      const dd = Math.hypot(x - px, y - py);
      if (dd < best.dist) best = { dist: dd, x: px, y: py, pi, d: p.cum[i - 1] + Math.sqrt(L) * t };
    }
  });
  return best;
}

/* ================= themes & background ================= */
const THEMES = {
  shire: { ground: '#5f8f35', g: ['#74a33f', '#557f2d', '#86b04d', '#4b7428'], tuft: '#3c6620', road: '#b8956a', edge: '#77593a', hi: '#d6bb8e', deco: { oak: 46, pine: 6, bush: 36, rock: 10, flower: 90, hole: 3, fence: 5 }, amb: 'leaf', clouds: 1, light: 'rgba(255,236,170,.10)' },
  rohan: { ground: '#8a9750', g: ['#9eaa5c', '#7a873f', '#aeb46a', '#6c7a37'], tuft: '#5f6b2c', road: '#ae9670', edge: '#6e5c40', hi: '#cbb68f', deco: { pine: 18, bush: 24, rock: 34, flower: 18, oak: 6, boulder: 6 }, amb: 'grass', clouds: 1, light: 'rgba(255,240,190,.10)' },
  moria: { ground: '#2e2a28', g: ['#3a3430', '#24201e', '#463e37', '#2a2624'], tuft: null, road: '#6e665c', edge: '#151210', hi: '#8c8376', deco: { pillar: 18, rock: 36, crack: 14, crystal: 10 }, amb: 'ember', clouds: 0, light: 'rgba(255,140,60,.05)', dark: 1 },
  pelennor: { ground: '#6b773d', g: ['#7a8545', '#5c6733', '#878e52', '#525b2d'], tuft: '#4d5828', road: '#9d8768', edge: '#5b4b36', hi: '#b8a586', deco: { pine: 4, bush: 22, rock: 20, ruin: 10, flower: 8, field: 7, scorch: 16 }, amb: 'ash', clouds: 1, light: 'rgba(255,210,170,.07)', sky: 'rgba(50,30,45,.16)' },
};
const BS = 1.5;
function renderBG(m, G) {
  const c = document.createElement('canvas'); c.width = W * BS; c.height = H * BS;
  const g = c.getContext('2d'); g.scale(BS, BS);
  const th = THEMES[m.theme], R = seeded(m.seed);
  g.fillStyle = th.ground; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 320; i++) { g.globalAlpha = .16 + R() * .22; g.fillStyle = th.g[i % 4]; const r = 25 + R() * 120; ell(g, R() * W, R() * H, r, r * (.5 + R() * .3)); g.fill(); }
  g.globalAlpha = 1;
  for (let i = 0; i < 6000; i++) { g.fillStyle = th.g[(R() * 4) | 0]; g.globalAlpha = .35 + R() * .4; g.fillRect(R() * W, R() * H, 1.6, 1.6); }
  if (th.tuft) {
    g.strokeStyle = th.tuft; g.lineWidth = 1.1;
    for (let i = 0; i < 1500; i++) { const x = R() * W, y = R() * H; g.globalAlpha = .35 + R() * .35; g.beginPath(); for (let k = -1; k <= 1; k++) { g.moveTo(x + k * 2, y); g.lineTo(x + k * 3.5 + R() * 2 - 1, y - 4 - R() * 4); } g.stroke(); }
  }
  if (th.dark) { // flagstone floor texture
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.2;
    for (let y = 0; y < H; y += 34) for (let x = (y / 34 % 2) * 30; x < W; x += 60) { g.globalAlpha = .4 + R() * .3; g.strokeRect(x + R() * 3, y + R() * 3, 58, 32); }
  }
  g.globalAlpha = 1;
  // river
  if (m.river) {
    const rp = catmull(m.river, 10);
    const st = (w, col, a = 1) => { g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); rp.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.stroke(); };
    st(98, '#5e5236', .55); st(84, '#6f6442'); st(72, '#2d5a74'); st(50, '#357092'); st(26, '#4686a8', .7);
    g.globalAlpha = .45; g.strokeStyle = '#cfe8f2'; g.lineWidth = 1.3;
    for (let i = 0; i < rp.length - 2; i += 2) { const p = rp[i]; for (let k = 0; k < 2; k++) { const ox = R() * 50 - 25, oy = R() * 10; g.beginPath(); g.moveTo(p.x + ox, p.y + oy); g.lineTo(p.x + ox + 4, p.y + oy + 7); g.stroke(); } }
    g.globalAlpha = 1;
  }
  // roads
  const roads = G.paths;
  const stroke = (p, w, col, a = 1, dash) => { g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.setLineDash(dash || []); g.beginPath(); p.pts.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); g.stroke(); g.setLineDash([]); };
  roads.forEach(p => { stroke(p, PATHW + 22, th.edge, .18); stroke(p, PATHW + 10, th.edge, .55); });
  roads.forEach(p => stroke(p, PATHW, th.road));
  roads.forEach(p => { stroke(p, PATHW * .55, th.hi, .25); });
  roads.forEach(p => {
    for (const off of [-10, 10]) { // cart ruts
      g.globalAlpha = .13; g.strokeStyle = '#3a2a18'; g.lineWidth = 3; g.beginPath();
      p.pts.forEach((q, i) => { const b = p.pts[Math.min(i + 1, p.pts.length - 1)], a = p.pts[Math.max(i - 1, 0)], an = Math.atan2(b.y - a.y, b.x - a.x); const x = q.x - Math.sin(an) * off, y = q.y + Math.cos(an) * off; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
    }
    for (let i = 0; i < p.pts.length; i++) {
      const q = p.pts[i];
      for (let k = 0; k < 3; k++) {
        const ang = R() * TAU, rr = R() * (PATHW / 2 - 3);
        g.globalAlpha = .5; g.fillStyle = R() < .5 ? th.edge : th.hi; ell(g, q.x + Math.cos(ang) * rr, q.y + Math.sin(ang) * rr, 1 + R() * 2.2, 1 + R() * 1.5); g.fill();
      }
      if (th.dark && i % 2 === 0) { // flagstone joints
        const b = p.pts[Math.min(i + 1, p.pts.length - 1)], an = Math.atan2(b.y - q.y, b.x - q.x);
        g.globalAlpha = .45; g.strokeStyle = '#2a2622'; g.lineWidth = 1.5; g.beginPath();
        g.moveTo(q.x - Math.sin(an) * PATHW / 2, q.y + Math.cos(an) * PATHW / 2); g.lineTo(q.x + Math.sin(an) * PATHW / 2, q.y - Math.cos(an) * PATHW / 2); g.stroke();
      }
    }
  });
  g.globalAlpha = 1;
  // decorations
  const items = [];
  const ok = (x, y, r) => {
    if (x < -10 || x > W + 10 || y < -10 || y > H + 10) return false;
    if (nearestOnPath(roads, x, y).dist < PATHW / 2 + r + 10) return false;
    if (m.river) { for (const q of G.riverPts) if (d2(q.x, q.y, x, y) < (50 + r) ** 2) return false; }
    if (G.goalBox && x > G.goalBox[0] - r && x < G.goalBox[2] + r && y > G.goalBox[1] - r && y < G.goalBox[3] + r) return false;
    for (const it of items) if (it.block && d2(it.x, it.y, x, y) < (it.r + r) ** 2 * .8) return false;
    return true;
  };
  const sizes = { oak: [15, 24, 1], pine: [12, 20, 1], bush: [7, 11, 0], rock: [7, 14, 1], boulder: [16, 24, 1], flower: [3, 4, 0], hole: [26, 30, 1], fence: [20, 20, 0], pillar: [13, 17, 1], crack: [20, 50, 0], crystal: [5, 9, 0], ruin: [14, 22, 1], field: [40, 60, 0], scorch: [14, 30, 0] };
  for (const [k, n] of Object.entries(th.deco)) {
    let placed = 0, tries = 0;
    while (placed < n && tries++ < n * 40) {
      const [a, b, block] = sizes[k], r = a + R() * (b - a);
      const x = R() * W, y = R() * H;
      const edge = Math.min(x, W - x, y, H - y);
      if (block && edge > 110 && R() < .55) continue;
      if (!ok(x, y, block ? r * .7 : r * .3)) continue;
      items.push({ k, x, y, r, block: !!block, s: R() }); placed++;
    }
  }
  items.sort((a, b) => (a.k === 'field' || a.k === 'scorch' || a.k === 'crack' ? -1 : 0) - (b.k === 'field' || b.k === 'scorch' || b.k === 'crack' ? -1 : 0) || a.y - b.y);
  for (const it of items) DECO[it.k](g, it.x, it.y, it.r, R);
  G.obst = items.filter(i => i.block).map(i => ({ x: i.x, y: i.y, r: i.r * .75 }));
  if (G.decoLights) items.filter(i => i.k === 'crack' || i.k === 'crystal').forEach(i => G.decoLights.push(i));
  GOAL[m.theme](g, G);
  // light from the top-left, vignette
  g.globalAlpha = 1;
  g.fillStyle = lg(g, 0, 0, W, H, [th.light, 'rgba(0,0,0,0)', 'rgba(0,0,20,.16)']); g.fillRect(0, 0, W, H);
  if (th.sky) { g.fillStyle = th.sky; g.fillRect(0, 0, W, H); }
  const vg = g.createRadialGradient(W / 2, H / 2, H * .45, W / 2, H / 2, H * 1.05); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, th.dark ? 'rgba(0,0,0,.7)' : 'rgba(0,0,0,.42)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  return c;
}

const DECO = {
  oak(g, x, y, r, R) {
    shadow(g, x + r * .4, y + 2, r * 1.15, r * .45, .3);
    g.fillStyle = '#5a3d22'; g.fillRect(x - 2.5, y - r * .9, 5, r * .9);
    const cols = ['#2f5a1c', '#3d7224', '#4f8a2e', '#69a63b'];
    const blobs = [[0, -r * 1.2, r * .85], [-r * .55, -r * .95, r * .6], [r * .55, -r * .95, r * .62], [0, -r * 1.65, r * .6]];
    cols.forEach((c, ci) => { g.fillStyle = c; blobs.forEach(([bx, by, br]) => { const k = ci * .17; circ(g, x + bx - br * k * .6, y + by - br * k * .7, br * (1 - ci * .2)); g.fill(); }); });
    if (R() < .3) { g.fillStyle = '#d9473a'; for (let i = 0; i < 4; i++) { circ(g, x + (R() - .5) * r * 1.4, y - r * (1 + R() * .7), 1.6); g.fill(); } }
  },
  pine(g, x, y, r) {
    shadow(g, x + r * .5, y + 2, r * .9, r * .35, .3);
    g.fillStyle = '#4a3320'; g.fillRect(x - 2, y - r * .5, 4, r * .5);
    for (let i = 0; i < 3; i++) {
      const yy = y - r * .35 - i * r * .55, w = r * (.95 - i * .22);
      g.fillStyle = '#1f4022'; poly(g, [x - w, yy, x + w, yy, x, yy - r * .95]); g.fill();
      g.fillStyle = '#2f5d2e'; poly(g, [x - w, yy, x - w * .1, yy, x, yy - r * .95]); g.fill();
    }
  },
  bush(g, x, y, r) {
    shadow(g, x + 2, y + 1, r, r * .4, .25);
    [['#2f5a1c', 0], ['#457a2a', .25], ['#5f9a37', .5]].forEach(([c, k]) => { g.fillStyle = c; circ(g, x - r * .45 - k * 2, y - r * .5 - k * 3, r * .6 * (1 - k * .4)); g.fill(); circ(g, x + r * .4 - k * 2, y - r * .45 - k * 3, r * .65 * (1 - k * .4)); g.fill(); circ(g, x - k * 2, y - r * .85 - k * 3, r * .6 * (1 - k * .4)); g.fill(); });
  },
  rock(g, x, y, r) {
    shadow(g, x + 2, y + 1, r, r * .45, .3);
    g.fillStyle = '#6b6862'; poly(g, [x - r, y, x - r * .7, y - r * .7, x + r * .1, y - r * .95, x + r, y - r * .4, x + r * .8, y + r * .1]); g.fill();
    g.fillStyle = '#8d8a82'; poly(g, [x - r * .7, y - r * .7, x + r * .1, y - r * .95, x + r * .2, y - r * .4, x - r * .5, y - r * .3]); g.fill();
    g.fillStyle = 'rgba(0,0,0,.2)'; poly(g, [x + r * .2, y - r * .4, x + r, y - r * .4, x + r * .8, y + r * .1, x, y + r * .05]); g.fill();
  },
  boulder(g, x, y, r, R) { DECO.rock(g, x, y, r, R); g.fillStyle = 'rgba(90,120,50,.5)'; ell(g, x - r * .2, y - r * .8, r * .4, r * .15); g.fill(); },
  flower(g, x, y, r, R) { const c = ['#f3e36b', '#f2f2f2', '#d86fb0', '#e9874a', '#9db7ff'][(R() * 5) | 0]; g.fillStyle = c; for (let i = 0; i < 5; i++) { circ(g, x + (R() - .5) * 14, y + (R() - .5) * 8, 1.6); g.fill(); } },
  hole(g, x, y, r) {
    shadow(g, x + 6, y + 2, r * 1.6, r * .5, .25);
    g.fillStyle = '#4e7d2a'; ell(g, x, y - 4, r * 1.6, r * .9); g.fill();
    g.fillStyle = '#65993a'; ell(g, x - 6, y - 10, r * 1.2, r * .6); g.fill();
    g.fillStyle = '#6b5434'; circ(g, x, y - 2, 9); g.fill();
    g.fillStyle = '#2e7d3a'; circ(g, x, y - 2, 7.5); g.fill();
    g.fillStyle = '#e8c547'; circ(g, x, y - 2, 1.4); g.fill();
    g.fillStyle = '#f5d98a'; circ(g, x - 18, y - 4, 3.5); g.fill(); circ(g, x + 18, y - 4, 3.5); g.fill();
  },
  fence(g, x, y, r) { g.strokeStyle = '#6e5232'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y - 4); g.moveTo(x - r, y - 5); g.lineTo(x + r, y - 9); for (let i = -r; i <= r; i += 8) { g.moveTo(x + i, y + 1 - (i + r) / (2 * r) * 4); g.lineTo(x + i, y - 9 - (i + r) / (2 * r) * 4); } g.stroke(); },
  pillar(g, x, y, r) {
    g.fillStyle = 'rgba(0,0,0,.45)'; ell(g, x + r * 1.2, y + 2, r * 2, r * .55); g.fill();
    g.fillStyle = '#4a4440'; rrect(g, x - r * 1.2, y - 8, r * 2.4, 10, 2); g.fill();
    g.fillStyle = lg(g, x - r, 0, x + r, 0, ['#8a8076', '#5a524c', '#2a2622']); g.fillRect(x - r, y - 90, r * 2, 84);
    g.fillStyle = 'rgba(0,0,0,.25)'; for (let i = -r + 4; i < r; i += 6) g.fillRect(x + i, y - 90, 1.5, 84);
    g.fillStyle = '#5a524c'; g.fillRect(x - r * 1.3, y - 96, r * 2.6, 8);
  },
  crack(g, x, y, r, R) {
    const pts = []; let px = x - r, py = y; for (let i = 0; i <= 8; i++) { pts.push([px, py]); px += r / 4; py += (R() - .5) * 14; }
    for (const [w, c, a] of [[9, '#ff5a1a', .25], [4.5, '#ff7a22', .7], [1.8, '#ffd27a', 1]]) { g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); pts.forEach(([a1, b1], i) => i ? g.lineTo(a1, b1) : g.moveTo(a1, b1)); g.stroke(); }
    g.globalAlpha = 1;
  },
  crystal(g, x, y, r) { g.fillStyle = '#9fe0ff'; for (let i = 0; i < 3; i++) { poly(g, [x + i * 4 - 4, y, x + i * 4 - 2, y - r - i * 2, x + i * 4, y]); g.fill(); } g.globalAlpha = .4; g.fillStyle = '#dff7ff'; circ(g, x, y - r * .5, r); g.fill(); g.globalAlpha = 1; },
  ruin(g, x, y, r) {
    shadow(g, x + 4, y + 2, r * 1.2, r * .35, .3);
    g.fillStyle = '#9d988c'; g.fillRect(x - r, y - r * .9, r * .7, r * .9); g.fillRect(x - r * .2, y - r * .5, r * 1.2, r * .5);
    g.fillStyle = '#bdb8aa'; g.fillRect(x - r, y - r * .9, r * .7, 3); g.fillRect(x - r * .2, y - r * .5, r * 1.2, 3);
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x - r * .5, y - r * .9, r * .2, r * .9);
  },
  field(g, x, y, r, R) {
    g.save(); g.translate(x, y); g.rotate((R() - .5) * .5);
    g.fillStyle = R() < .5 ? '#9a8f45' : '#7f8a3c'; g.globalAlpha = .7; g.fillRect(-r, -r * .5, r * 2, r);
    g.strokeStyle = 'rgba(60,50,20,.35)'; g.lineWidth = 2; for (let i = -r + 5; i < r; i += 7) { g.beginPath(); g.moveTo(i, -r * .5); g.lineTo(i, r * .5); g.stroke(); }
    g.restore(); g.globalAlpha = 1;
  },
  scorch(g, x, y, r) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(20,15,10,.55)'); gr.addColorStop(1, 'rgba(20,15,10,0)'); g.fillStyle = gr; ell(g, x, y, r, r * .6); g.fill(); },
};

/* goal structures */
const GOAL = {
  shire(g, G) { // hobbit hill at the road's end
    const x = 70, y = 480;
    shadow(g, x + 20, y + 14, 90, 26, .3);
    g.fillStyle = '#3f6b22'; ell(g, x, y, 100, 60); g.fill();
    g.fillStyle = '#5a8f30'; ell(g, x - 10, y - 14, 82, 44); g.fill();
    g.fillStyle = '#74a83e'; ell(g, x - 24, y - 26, 50, 22); g.fill();
    g.fillStyle = '#7a5a36'; circ(g, x + 34, y + 8, 21); g.fill();
    g.fillStyle = '#2f7d39'; circ(g, x + 34, y + 8, 17.5); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; for (let i = -12; i <= 12; i += 6) { g.beginPath(); g.moveTo(x + 34 + i, y - 8); g.lineTo(x + 34 + i, y + 24); g.stroke(); }
    g.fillStyle = '#f1c94a'; circ(g, x + 34, y + 8, 2.4); g.fill();
    g.fillStyle = '#f4d98a'; circ(g, x - 10, y + 4, 8); g.fill(); g.strokeStyle = '#7a5a36'; g.lineWidth = 2; circ(g, x - 10, y + 4, 8); g.stroke();
    g.fillStyle = '#7d5f45'; g.fillRect(x - 30, y - 62, 9, 18);
    G.smoke = [x - 25, y - 64];
    G.goalBox = [0, 420, 140, 560];
  },
  rohan(g, G) { // Helm's Deep wall in the top-right corner
    const pts = [1160, 0, 1280, 0, 1280, 250, 1240, 230, 1220, 150, 1150, 80];
    g.fillStyle = 'rgba(0,0,0,.35)'; poly(g, pts.map((v, i) => v + (i % 2 ? 10 : 8))); g.fill();
    g.fillStyle = '#8d877a'; poly(g, pts); g.fill();
    g.fillStyle = '#aaa395'; poly(g, [1160, 0, 1280, 0, 1280, 30, 1170, 30]); g.fill();
    g.fillStyle = '#6e695e'; for (let i = 0; i < 9; i++) g.fillRect(1160 + i * 14, 0, 8, 8);
    // the deeping wall across the road end
    g.fillStyle = 'rgba(0,0,0,.4)'; poly(g, [1150, 80, 1240, 230, 1252, 236, 1162, 86]); g.fill();
    g.fillStyle = '#b2ab9c'; poly(g, [1140, 76, 1228, 226, 1240, 220, 1152, 70]); g.fill();
    for (let i = 0; i < 10; i++) { g.fillStyle = '#d2cbbb'; const t = i / 10; g.fillRect(1146 + t * 88, 66 + t * 150, 8, 7); }
    // keep tower
    g.fillStyle = lg(g, 1185, 0, 1255, 0, ['#c9c2b2', '#8b8477']); g.fillRect(1190, 60, 60, 90);
    g.fillStyle = '#6f695d'; g.fillRect(1190, 140, 60, 12);
    g.fillStyle = '#d8d1c0'; for (let i = 0; i < 4; i++) g.fillRect(1190 + i * 16, 52, 10, 10);
    g.fillStyle = '#2b2722'; rrect(g, 1212, 108, 16, 32, [8, 8, 0, 0]); g.fill();
    g.fillStyle = '#2f6b3a'; g.fillRect(1218, 14, 2, 40); poly(g, [1220, 16, 1246, 22, 1220, 30]); g.fill();
    g.fillStyle = '#f2eee0'; circ(g, 1230, 22, 2.5); g.fill();
    G.goalBox = [1130, 0, 1280, 250];
  },
  moria(g, G) { // the bridge over the abyss
    const gr = g.createRadialGradient(40, 700, 10, 40, 690, 220); gr.addColorStop(0, '#ff6a1a'); gr.addColorStop(.25, '#8a2408'); gr.addColorStop(.6, '#1a0b06'); gr.addColorStop(1, 'rgba(10,6,4,0)');
    g.fillStyle = '#080605'; poly(g, [0, 560, 70, 575, 120, 640, 130, 720, 0, 720]); g.fill();
    g.fillStyle = gr; poly(g, [0, 560, 70, 575, 120, 640, 130, 720, 0, 720]); g.fill();
    g.strokeStyle = '#3a332e'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 560); g.lineTo(70, 575); g.lineTo(120, 640); g.lineTo(130, 720); g.stroke();
    g.fillStyle = '#5a534b'; poly(g, [100, 612, 92, 640, -10, 650, -10, 624]); g.fill();
    g.fillStyle = '#7a7166'; poly(g, [100, 612, 96, 620, -10, 630, -10, 624]); g.fill();
    G.goalBox = [0, 560, 130, 720];
  },
  pelennor(g, G) { // the walls of Minas Tirith
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, 132, H);
    g.fillStyle = lg(g, 0, 0, 125, 0, ['#c8c6bd', '#f1efe6', '#d9d6cb']); g.fillRect(0, 0, 118, H);
    g.fillStyle = '#9d9a90'; g.fillRect(108, 0, 12, H);
    g.fillStyle = '#e9e6dc'; for (let y = 0; y < H; y += 18) g.fillRect(112, y, 10, 10);
    g.strokeStyle = 'rgba(80,78,70,.25)'; g.lineWidth = 1; for (let y = 0; y < H; y += 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(108, y); g.stroke(); }
    for (const ty of [120, 600]) { g.fillStyle = '#efece2'; circ(g, 100, ty, 30); g.fill(); g.fillStyle = '#b8b5aa'; circ(g, 100, ty, 30); g.save(); g.clip(); g.fillStyle = '#f7f5ee'; circ(g, 92, ty - 8, 26); g.fill(); g.restore(); g.fillStyle = '#2d2d2d'; g.fillRect(98, ty - 52, 3, 26); g.fillStyle = '#1c1c1c'; poly(g, [101, ty - 52, 128, ty - 46, 101, ty - 40]); g.fill(); g.fillStyle = '#eee'; circ(g, 112, ty - 46, 2.5); g.fill(); }
    g.fillStyle = '#3a2f24'; rrect(g, 92, 328, 34, 64, [17, 17, 0, 0]); g.fill();
    g.fillStyle = '#5e4a35'; rrect(g, 96, 334, 26, 58, [13, 13, 0, 0]); g.fill();
    g.strokeStyle = '#2a2018'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(98 + i * 7, 336); g.lineTo(98 + i * 7, 392); g.stroke(); }
    G.goalBox = [0, 0, 132, H];
  },
};

/* ================= characters ================= */
function hum(g, p) {
  const s = p.s || 1, w = p.walk || 0, sw = Math.sin(w), bob = Math.abs(Math.cos(w)) * 1.2;
  g.save(); g.translate(p.x, p.y); g.scale((p.f || 1) * s, s);
  g.lineCap = 'round';
  if (p.robe) {
    g.fillStyle = p.robe; poly(g, [-5, -18, 5, -18, 7 + sw, 0, -7 + sw, 0]); g.fill();
    g.fillStyle = 'rgba(0,0,0,.25)'; poly(g, [2, -18, 5, -18, 7 + sw, 0, 2 + sw, 0]); g.fill();
  } else {
    g.lineWidth = 3.2; g.strokeStyle = p.legs || '#3a2e22';
    g.beginPath(); g.moveTo(-2, -9); g.lineTo(-2 + sw * 3.5, 0); g.moveTo(2, -9); g.lineTo(2 - sw * 3.5, 0); g.stroke();
  }
  g.translate(0, -bob);
  if (p.cape) { g.fillStyle = p.cape; g.beginPath(); g.moveTo(-3, -21); g.quadraticCurveTo(-11 - sw * 1.5, -10, -9, -2); g.lineTo(1, -7); g.closePath(); g.fill(); }
  if (p.shield && p.shieldBack) { g.fillStyle = p.shield; ell(g, -5, -14, 4, 6.5); g.fill(); }
  g.fillStyle = p.tunic; rrect(g, -5, -20, 10, 12, 3); g.fill();
  if (p.armor) { g.fillStyle = p.armor; rrect(g, -5, -20, 10, 7.5, 2.5); g.fill(); }
  g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(-5, -19, 2, 9);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-5, -10.5, 10, 1.6);
  const hx = p.hunch || 0;
  if (p.ears) { g.fillStyle = p.skin; poly(g, [hx - 2, -26, hx - 9, -30, hx - 3, -22]); g.fill(); }
  g.fillStyle = p.skin; circ(g, hx, -24.5, 4.6); g.fill();
  if (p.hood) { g.fillStyle = p.hood; g.beginPath(); g.arc(hx, -24.5, 5.4, Math.PI * .75, Math.PI * 2.15); g.lineTo(hx - 4, -19); g.closePath(); g.fill(); }
  g.fillStyle = p.eye || '#1b1b1b'; g.fillRect(hx + 2, -25.5, 1.6, 1.4);
  if (p.helm) {
    g.fillStyle = p.helm; g.beginPath(); g.arc(hx, -25, 5, Math.PI, 0); g.lineTo(hx + 5, -24); g.lineTo(hx - 5, -24); g.fill();
    if (p.wings) { g.fillStyle = '#e9edf2'; poly(g, [hx - 4, -27, hx - 10, -32, hx - 5, -25]); g.fill(); }
    if (p.plume) { g.fillStyle = p.plume; g.beginPath(); g.moveTo(hx, -30); g.quadraticCurveTo(hx - 9, -32 - sw, hx - 10, -22); g.lineTo(hx - 2, -29); g.fill(); }
    if (p.spike) { g.fillStyle = p.helm; poly(g, [hx - 1.5, -29, hx, -34, hx + 1.5, -29]); g.fill(); }
    if (p.stripe) { g.fillStyle = p.stripe; g.fillRect(hx - .7, -30, 1.4, 6); }
  }
  // weapon arm
  g.save(); g.translate(2, -18);
  const ang = p.swing != null ? lerp(-2.7, -.25, p.swing) : -.35 + sw * .12;
  g.rotate(ang);
  g.strokeStyle = p.skin; g.lineWidth = 2.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 7); g.stroke();
  const wp = p.weapon;
  if (wp === 'sword' || wp === 'dagger') { const L = wp === 'sword' ? 13 : 7; g.strokeStyle = p.blade || '#d8dde3'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(0, 7); g.lineTo(0, 7 + L); g.stroke(); g.strokeStyle = '#6a5030'; g.lineWidth = 2; g.beginPath(); g.moveTo(-2.5, 7.5); g.lineTo(2.5, 7.5); g.stroke(); }
  else if (wp === 'scim') { g.strokeStyle = '#9aa0a6'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, 7); g.quadraticCurveTo(4, 14, 1, 20); g.stroke(); }
  else if (wp === 'spear') { g.strokeStyle = '#7a5a36'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, -6); g.lineTo(0, 22); g.stroke(); g.fillStyle = '#d8dde3'; poly(g, [-1.6, 22, 1.6, 22, 0, 28]); g.fill(); }
  else if (wp === 'club') { g.strokeStyle = '#5a3e22'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 6); g.lineTo(0, 18); g.stroke(); g.fillStyle = '#6e4c2a'; circ(g, 0, 19, 3.5); g.fill(); }
  else if (wp === 'staff') { g.strokeStyle = '#4a3420'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(0, -8); g.lineTo(0, 22); g.stroke(); g.fillStyle = p.orb || '#ff4a2a'; circ(g, 0, -9, 2.5); g.fill(); }
  else if (wp === 'bow') { g.strokeStyle = '#7a5a36'; g.lineWidth = 1.6; g.beginPath(); g.arc(3, 7, 8, -1.3, 1.3); g.stroke(); g.strokeStyle = 'rgba(240,240,220,.8)'; g.lineWidth = .7; g.beginPath(); g.moveTo(3 + 8 * Math.cos(-1.3), 7 + 8 * Math.sin(-1.3)); g.lineTo(3 + 8 * Math.cos(1.3), 7 + 8 * Math.sin(1.3)); g.stroke(); }
  g.restore();
  if (p.shield && !p.shieldBack) {
    g.fillStyle = p.shield; ell(g, 5.5, -13.5, 3.3, 6.5); g.fill();
    g.strokeStyle = p.rim || 'rgba(0,0,0,.4)'; g.lineWidth = 1; ell(g, 5.5, -13.5, 3.3, 6.5); g.stroke();
    if (p.emblem) { g.fillStyle = p.emblem; circ(g, 5.8, -14, 1.6); g.fill(); }
  }
  g.restore();
}

function drawHorse(g, x, y, f, s, t, col, rider) {
  g.save(); g.translate(x, y); g.scale(f * s, s);
  const ph = t * 14;
  g.strokeStyle = shade(col, -.25); g.lineWidth = 2.6; g.lineCap = 'round';
  for (const [lx, o] of [[-9, 0], [-6, 1.6], [8, .8], [11, 2.4]]) { g.beginPath(); g.moveTo(lx, -10); g.lineTo(lx + Math.sin(ph + o * 2) * 4, 0); g.stroke(); }
  g.fillStyle = col; ell(g, 0, -14, 14, 6.5); g.fill();
  g.fillStyle = 'rgba(255,255,255,.12)'; ell(g, -2, -17, 10, 2.5); g.fill();
  g.fillStyle = col; poly(g, [9, -18, 13, -27, 18, -29, 21, -25, 16, -22, 13, -13]); g.fill();
  g.fillStyle = '#2b1d12'; poly(g, [9, -19, 12, -27, 15, -28, 11, -18]); g.fill();
  g.strokeStyle = '#2b1d12'; g.lineWidth = 2; g.beginPath(); g.moveTo(-13, -15); g.quadraticCurveTo(-19, -12 + Math.sin(ph) * 2, -18, -6); g.stroke();
  g.restore();
  if (rider) hum(g, { x: x - f * 1 * s, y: y - 15 * s, f, s: s * .9, ...rider });
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, gg = n >> 8 & 255, b = n & 255;
  const f = v => clamp(Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k), 0, 255);
  return '#' + ((1 << 24) + (f(r) << 16) + (f(gg) << 8) + f(b)).toString(16).slice(1);
}

const ELOOK = {
  goblin: { s: .82, skin: '#7f8c5a', tunic: '#3b3328', legs: '#2a241c', weapon: 'dagger', hunch: 1.5, ears: 1, eye: '#ffd23a' },
  orc: { s: 1, skin: '#5d6b3a', tunic: '#4a3a2a', armor: '#5f5a52', helm: '#3e3b37', spike: 1, weapon: 'scim', shield: '#4b3a26', eye: '#ffb12a' },
  uruk: { s: 1.22, skin: '#3b302a', tunic: '#26221f', armor: '#1d1c1b', helm: '#1a1918', stripe: '#e9e4d6', weapon: 'sword', blade: '#9aa0a6', shield: '#1d1c1b', emblem: '#f0ece0', rim: '#55524c', eye: '#ff7a2a' },
  harad: { s: 1.02, skin: '#8a5a3a', tunic: '#9a2a1e', armor: '#c9a43a', helm: '#c9a43a', spike: 1, weapon: 'spear', shield: '#7a1e14', emblem: '#e8c547', rim: '#c9a43a', legs: '#4a2a1a', eye: '#222' },
  shaman: { s: 1, skin: '#6a6a44', tunic: '#5e1f1c', robe: '#4c1816', weapon: 'staff', orb: '#ff5533', hood: '#3a1212', eye: '#ff3b2a' },
};
function drawSpider(g, x, y, s, f, ph, col, eye) {
  g.save(); g.translate(x, y); g.scale(f * s, s); g.lineCap = 'round';
  for (const side of [-1, 1]) {
    g.strokeStyle = side < 0 ? shade(col, -.35) : col; g.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      const a = ph * 1.6 + i * 1.7 + (side > 0 ? 1.5 : 0), sw = Math.sin(a) * 2.5, bx = -3 + i * 2.5;
      g.beginPath(); g.moveTo(bx, -5); g.lineTo(bx + (i - 1.5) * 4, -11 - Math.max(0, Math.cos(a)) * 2); g.lineTo(bx + (i - 1.5) * 6.5 + sw, side > 0 ? 1 : -1); g.stroke();
    }
    if (side < 0) { g.fillStyle = col; ell(g, -8, -7, 7.5, 6); g.fill(); ell(g, 2, -5.5, 4.2, 3.6); g.fill(); g.fillStyle = 'rgba(255,255,255,.12)'; ell(g, -10, -10, 4, 2); g.fill(); }
  }
  g.fillStyle = eye; for (const [ex, ey] of [[4.6, -7], [5.6, -5.2], [3.6, -5.8]]) { circ(g, ex, ey, .9); g.fill(); }
  g.restore();
}
function drawEnemy(g, e, t) {
  const ty = e.type, f = e.face || 1, x = e.x, y = e.y;
  const walk = (e.t || t) * (e.def ? e.def.spd : 50) * .16;
  if (ELOOK[ty]) {
    const L = ELOOK[ty]; shadow(g, x, y, 8 * L.s, 3 * L.s);
    hum(g, { ...L, x, y, f, walk: e.stun > 0 ? 0 : walk, swing: e.swing != null && e.swing > 0 ? 1 - e.swing / .3 : null });
    return;
  }
  if (ty === 'warg') {
    shadow(g, x, y, 15, 4);
    g.save(); g.translate(x, y); g.scale(f, 1);
    const ph = walk * 1.3;
    g.strokeStyle = '#3d3229'; g.lineWidth = 3; g.lineCap = 'round';
    for (const [lx, o] of [[-9, 0], [-6, 2], [7, 1], [10, 3]]) { g.beginPath(); g.moveTo(lx, -8); g.lineTo(lx + Math.sin(ph + o) * 4, 0); g.stroke(); }
    g.fillStyle = '#5b4a3c'; ell(g, 0, -11, 14, 6); g.fill();
    g.fillStyle = '#6e5b4a'; ell(g, -2, -14, 11, 3); g.fill();
    g.fillStyle = '#5b4a3c'; poly(g, [9, -15, 19, -16, 23, -11, 18, -9, 10, -8]); g.fill();
    poly(g, [12, -16, 14, -22, 16, -16]); g.fill();
    g.fillStyle = '#fff3c0'; g.fillRect(20, -11, 2.5, 1.5);
    g.fillStyle = '#ffcf3a'; g.fillRect(16, -14, 2, 1.6);
    g.strokeStyle = '#4a3a2e'; g.lineWidth = 3; g.beginPath(); g.moveTo(-13, -12); g.quadraticCurveTo(-20, -14, -21, -9 + Math.sin(ph) * 2); g.stroke();
    g.restore();
    hum(g, { ...ELOOK.goblin, s: .75, x: x - f * 2, y: y - 12, f, walk: 0, weapon: 'spear' });
    return;
  }
  if (ty === 'crow') {
    const z = 30, fl = Math.sin((e.t || t) * 18);
    g.fillStyle = 'rgba(0,0,0,.18)'; ell(g, x + 8, y + 2, 7, 2.5); g.fill();
    g.save(); g.translate(x, y - z); g.scale(f, 1);
    g.fillStyle = '#16161a'; ell(g, 0, 0, 7, 3.2); g.fill(); circ(g, 6, -1.5, 2.6); g.fill();
    g.fillStyle = '#c9a23a'; poly(g, [8, -2, 11, -1, 8, -.5]); g.fill();
    g.fillStyle = '#222228'; poly(g, [-2, -1, 3, -1, -1, -9 * fl - 1]); g.fill(); poly(g, [-3, 0, 2, 0, -3, 7 * fl]); g.fill();
    g.restore(); return;
  }
  if (ty === 'troll') {
    shadow(g, x, y, 22, 6);
    g.save(); g.translate(x, y); g.scale(f, 1);
    const sw = Math.sin(walk * .7), bob = Math.abs(Math.cos(walk * .7)) * 2;
    g.strokeStyle = '#5e655c'; g.lineWidth = 8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-7, -18); g.lineTo(-7 + sw * 5, 0); g.moveTo(7, -18); g.lineTo(7 - sw * 5, 0); g.stroke();
    g.translate(0, -bob);
    g.fillStyle = '#4c3b2a'; rrect(g, -13, -24, 26, 10, 4); g.fill();
    g.fillStyle = '#6f776b'; ell(g, 0, -34, 17, 16); g.fill();
    g.fillStyle = '#8a9286'; ell(g, -5, -40, 9, 8); g.fill();
    g.fillStyle = '#6f776b'; circ(g, 9, -50, 8); g.fill();
    g.fillStyle = '#ffd23a'; g.fillRect(12, -52, 2.5, 2);
    g.fillStyle = '#e8e2cc'; g.fillRect(13, -46, 2, 3);
    const ang = e.swing > 0 ? lerp(-2.6, .2, 1 - e.swing / .3) : -.3 + sw * .15;
    g.save(); g.translate(10, -40); g.rotate(ang);
    g.strokeStyle = '#6f776b'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 16); g.stroke();
    g.strokeStyle = '#5a3e22'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 14); g.lineTo(0, 34); g.stroke();
    g.fillStyle = '#6e4c2a'; ell(g, 0, 36, 6, 8); g.fill();
    g.restore(); g.restore(); return;
  }
  if (ty === 'nazgul' || ty === 'witch') {
    const big = ty === 'witch' ? 1.45 : 1, z = 46 * big, fl = Math.sin((e.t || t) * 5);
    g.fillStyle = 'rgba(0,0,0,.25)'; ell(g, x + 14, y + 4, 26 * big, 7 * big); g.fill();
    g.save(); g.translate(x, y - z + fl * 3); g.scale(f * big, big);
    g.fillStyle = '#2a2530'; poly(g, [-4, -2, 4, -2, -8, -30 * fl - 8, -24, -26 * fl - 4]); g.fill();
    g.fillStyle = '#3b3442'; poly(g, [-2, -2, 6, -2, -4, -30 * fl - 6]); g.fill();
    g.fillStyle = '#26222b'; ell(g, 0, 0, 20, 6); g.fill();
    poly(g, [16, -2, 26, -10, 32, -8, 22, 1]); g.fill();
    poly(g, [-18, 0, -32, 4, -20, 3]); g.fill();
    g.fillStyle = '#1a1820'; poly(g, [-5, 8, 5, 8, 6, -12, -6, -12]); g.fill();
    g.fillStyle = '#0d0c10'; circ(g, 0, -14, 5); g.fill();
    if (ty === 'witch') { g.fillStyle = '#c9c4b8'; poly(g, [-5, -17, -4, -23, -1, -19, 1, -24, 3, -19, 5, -23, 5, -17]); g.fill(); }
    g.restore();
    drawGlow(g, x + f * 2 * big, y - z - 14 * big + fl * 3, 9 * big, 'rgba(160,220,255,.9)', .6);
    return;
  }
  if (ty === 'mumak') {
    shadow(g, x, y, 46, 12, .35);
    g.save(); g.translate(x, y); g.scale(f, 1);
    const sw = Math.sin(walk * .5);
    g.strokeStyle = '#6a5f55'; g.lineWidth = 11; g.lineCap = 'round';
    for (const [lx, o] of [[-24, 0], [-14, 1.5], [16, .7], [26, 2.2]]) { g.beginPath(); g.moveTo(lx, -24); g.lineTo(lx + Math.sin(walk * .5 + o) * 5, 0); g.stroke(); }
    g.fillStyle = '#7d7166'; ell(g, 0, -38, 36, 22); g.fill();
    g.fillStyle = '#958a7e'; ell(g, -6, -48, 26, 9); g.fill();
    g.fillStyle = '#7d7166'; ell(g, 34, -40, 14, 15); g.fill();
    g.strokeStyle = '#7d7166'; g.lineWidth = 9; g.beginPath(); g.moveTo(42, -34); g.quadraticCurveTo(52, -16, 46 + sw * 3, -4); g.stroke();
    g.strokeStyle = '#efe7d2'; g.lineWidth = 4; g.beginPath(); g.moveTo(38, -30); g.quadraticCurveTo(56, -28, 62, -44); g.moveTo(34, -28); g.quadraticCurveTo(48, -20, 58, -34); g.stroke();
    g.fillStyle = '#5f554b'; ell(g, 28, -46, 7, 11); g.fill();
    g.fillStyle = '#111'; circ(g, 39, -46, 2); g.fill();
    g.fillStyle = '#8a3324'; g.fillRect(-22, -62, 40, 6);
    g.fillStyle = '#6e4a2a'; g.fillRect(-18, -84, 32, 22); g.fillStyle = '#8b6436'; g.fillRect(-18, -84, 32, 4);
    g.fillStyle = '#c94d2a'; g.fillRect(-2, -100, 2, 18); poly(g, [0, -100, 14, -96, 0, -92]); g.fill();
    for (let i = 0; i < 3; i++) { g.fillStyle = '#7a4a2a'; circ(g, -12 + i * 10, -86, 3.5); g.fill(); g.fillStyle = '#c94d2a'; g.fillRect(-14 + i * 10, -90, 4, 2); }
    g.restore(); return;
  }
  if (ty === 'spider') { shadow(g, x, y, 10, 3); drawSpider(g, x, y, 1, f, walk * .6, '#2b2620', '#ff4a3a'); return; }
  if (ty === 'shelob') {
    shadow(g, x, y, 40, 10, .35);
    drawSpider(g, x, y, 3.4, f, e.stun > 0 ? 0 : walk * .35, '#1a1511', '#b8ff7a');
    g.save(); g.translate(x, y); g.scale(f, 1); g.strokeStyle = 'rgba(200,190,150,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-40, -30); g.quadraticCurveTo(-27, -36, -14, -30); g.moveTo(-42, -22); g.quadraticCurveTo(-27, -27, -12, -22); g.stroke(); g.restore();
    drawGlow(g, x + f * 16, y - 20, 12, 'rgba(170,255,110,1)', .6);
    return;
  }
  if (ty === 'gothmog') {
    shadow(g, x, y, 18, 5, .32);
    g.save(); g.translate(x, y); g.scale(f, 1);
    g.strokeStyle = '#2a2018'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-14, 0); g.lineTo(-14, -78); g.stroke();
    const wv = Math.sin((e.t || t) * 3) * 2; g.fillStyle = '#121014'; g.beginPath(); g.moveTo(-14, -78); g.quadraticCurveTo(-26, -76 + wv, -36, -78 + wv); g.lineTo(-35, -56 + wv); g.quadraticCurveTo(-25, -55, -14, -58); g.fill();
    g.fillStyle = '#d8402a'; ell(g, -25, -67 + wv * .5, 4.5, 2.2); g.fill(); g.fillStyle = '#ffd23a'; ell(g, -25, -67 + wv * .5, 1, 2); g.fill();
    g.restore();
    hum(g, { s: 2.15, skin: '#7b7a62', tunic: '#1c1a18', armor: '#3c3a38', helm: '#2a2826', spike: 1, weapon: 'club', cape: '#3a1212', legs: '#1a1816', eye: '#c8ff9a', hunch: 1.5, x, y, f, walk: e.stun > 0 ? 0 : walk * .8, swing: null });
    drawGlow(g, x + f * 6, y - 54, 10, 'rgba(190,255,150,1)', .45);
    return;
  }
  if (ty === 'drake') {
    const tt = e.t || t, z = 64, fl = Math.sin(tt * 3.2);
    g.fillStyle = 'rgba(0,0,0,.25)'; ell(g, x + 20, y + 4, 62, 13); g.fill();
    g.save(); g.translate(x, y - z + fl * 4); g.scale(f, 1);
    g.fillStyle = '#4a1a10'; poly(g, [-6, -8, 12, -8, -8, -58 * fl - 22, -46, -38 * fl - 16]); g.fill();
    g.strokeStyle = '#6e2616'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(-22, 0); g.quadraticCurveTo(-50, 9 + fl * 6, -76, -2 - fl * 8); g.stroke();
    g.fillStyle = '#6e2616'; poly(g, [-74, -2 - fl * 8, -88, -9 - fl * 8, -82, 5 - fl * 8]); g.fill();
    g.fillStyle = '#7a2a18'; ell(g, 0, 0, 30, 12); g.fill();
    g.fillStyle = '#c9873a'; ell(g, 4, 6, 22, 5); g.fill();
    g.fillStyle = '#4a1a10'; for (let i = 0; i < 6; i++) poly(g, [-20 + i * 7, -10, -16 + i * 7, -17, -13 + i * 7, -10]); g.fill();
    g.strokeStyle = '#7a2a18'; g.lineWidth = 9; g.beginPath(); g.moveTo(22, -4); g.quadraticCurveTo(38, -24, 50, -20); g.stroke();
    g.fillStyle = '#7a2a18'; poly(g, [46, -27, 64, -23, 71, -16, 52, -12]); g.fill();
    g.fillStyle = '#d8c8a0'; poly(g, [48, -26, 40, -38, 52, -27]); g.fill(); poly(g, [53, -25, 48, -36, 57, -25]); g.fill();
    g.fillStyle = '#ffd23a'; g.fillRect(57, -23, 3, 2);
    g.strokeStyle = '#5a2214'; g.lineWidth = 3; g.beginPath(); g.moveTo(12, 8); g.lineTo(16, 16); g.moveTo(-10, 8); g.lineTo(-8, 17); g.stroke();
    g.fillStyle = '#9a3a22'; poly(g, [-4, -6, 16, -6, 6, -70 * fl - 24, -36, -50 * fl - 18]); g.fill();
    g.strokeStyle = 'rgba(60,20,10,.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(6, -6); g.lineTo(6, -70 * fl - 24); g.moveTo(6, -6); g.lineTo(-15, -60 * fl - 21); g.stroke();
    g.restore();
    if (e.breath > 0) drawGlow(g, x + f * 70, y - z - 18 + fl * 4, 28, 'rgba(255,140,40,1)', Math.min(1, e.breath * 1.6));
    return;
  }
  if (ty === 'balrog') {
    const tt = e.t || t, sw = Math.sin(walk * .5), fl = Math.sin(tt * 3);
    g.fillStyle = 'rgba(0,0,0,.4)'; ell(g, x + 10, y + 2, 50, 12); g.fill();
    drawGlow(g, x, y - 50, 90, 'rgba(255,90,20,.8)', .55);
    g.save(); g.translate(x, y); g.scale(f, 1);
    g.fillStyle = '#140a08';
    poly(g, [-6, -70, -70, -110 + fl * 8, -90, -60 + fl * 6, -50, -70, -30, -40]); g.fill();
    poly(g, [6, -70, 40, -118 + fl * 6, 66, -80 + fl * 5, 30, -66]); g.fill();
    g.strokeStyle = '#1a0d09'; g.lineWidth = 11; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-9, -30); g.lineTo(-9 + sw * 7, 0); g.moveTo(9, -30); g.lineTo(9 - sw * 7, 0); g.stroke();
    g.fillStyle = '#21110c'; ell(g, 0, -50, 22, 26); g.fill();
    g.strokeStyle = '#ff6a1a'; g.lineWidth = 1.5; g.globalAlpha = .7;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-14 + i * 6, -66); g.lineTo(-12 + i * 6 + fl * 2, -36); g.stroke(); }
    g.globalAlpha = 1;
    g.fillStyle = '#1a0d09'; circ(g, 6, -82, 12); g.fill();
    g.fillStyle = '#2a1510'; poly(g, [-2, -90, -14, -108, -4, -88]); g.fill(); poly(g, [12, -90, 22, -110, 16, -88]); g.fill();
    g.fillStyle = '#ffd35a'; g.fillRect(9, -85, 4, 2.5); g.fillRect(2, -85, 3, 2.5);
    g.strokeStyle = '#ff7a22'; g.lineWidth = 2; g.beginPath(); g.moveTo(-18, -54); g.quadraticCurveTo(-46, -20 + fl * 10, -30, 4); g.stroke();
    g.strokeStyle = '#5a3a2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(18, -56); g.lineTo(44, -80); g.stroke();
    g.fillStyle = '#ffb347'; poly(g, [42, -78, 48, -104 - fl * 4, 52, -80]); g.fill();
    g.restore();
    return;
  }
}

/* ================= defences ================= */
function plinth(g, x, y, rx, col, trim) {
  shadow(g, x + 4, y + 4, rx + 4, rx * .45, .33);
  g.fillStyle = shade(col, -.35); ell(g, x, y + 4, rx, rx * .42); g.fill();
  g.fillRect(x - rx, y - 2, rx * 2, 6);
  g.fillStyle = lg(g, x - rx, 0, x + rx, 0, [shade(col, .1), col, shade(col, -.3)]); ell(g, x, y - 2, rx, rx * .42); g.fill();
  if (trim) { g.strokeStyle = trim; g.lineWidth = 1.6; ell(g, x, y - 2, rx - 1, rx * .42 - 1); g.stroke(); }
}
function banner(g, x, y, h, col, emb, t) {
  g.strokeStyle = '#3a2a1a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.stroke();
  const wv = Math.sin(t * 4 + x) * 1.5;
  g.fillStyle = col; g.beginPath(); g.moveTo(x, y - h); g.quadraticCurveTo(x + 7, y - h + 2 + wv, x + 13, y - h + wv); g.lineTo(x + 12, y - h + 11 + wv); g.quadraticCurveTo(x + 6, y - h + 12, x, y - h + 10); g.fill();
  if (emb) { g.fillStyle = emb; circ(g, x + 6, y - h + 5, 2); g.fill(); }
}
function archerFig(g, x, y, ang, col, hair, s = 1, fire = 0) {
  const f = Math.cos(ang) < 0 ? -1 : 1;
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = col; poly(g, [-4, 0, 4, 0, 3, -11, -3, -11]); g.fill();
  g.fillStyle = 'rgba(255,255,255,.18)'; poly(g, [-4, 0, -2, 0, -2, -11, -3, -11]); g.fill();
  g.fillStyle = '#f0d9b5'; circ(g, 0, -14, 3.4); g.fill();
  g.fillStyle = hair; g.beginPath(); g.arc(0, -14.6, 3.7, Math.PI, 0); g.fill(); g.fillRect(-f * 3 - 1, -15, 2, 8);
  g.restore();
  const pull = fire > 0 ? 0 : 3;
  g.save(); g.translate(x, y - 8 * s); g.rotate(ang); g.scale(s, s);
  g.strokeStyle = '#c4a55a'; g.lineWidth = 1.5; g.beginPath(); g.arc(3, 0, 8, -1.25, 1.25); g.stroke();
  g.strokeStyle = 'rgba(250,245,225,.85)'; g.lineWidth = .7; g.beginPath(); g.moveTo(3 + 8 * Math.cos(-1.25), 8 * Math.sin(-1.25)); g.lineTo(3 - pull, 0); g.lineTo(3 + 8 * Math.cos(1.25), 8 * Math.sin(1.25)); g.stroke();
  if (fire <= 0) { g.strokeStyle = '#e9e2cc'; g.lineWidth = 1; g.beginPath(); g.moveTo(-pull, 0); g.lineTo(12, 0); g.stroke(); }
  g.restore();
}
// draw a defence. o: {ang, t, fire, lv, br}
function drawTower(g, type, x, y, o) {
  const lv = o.lv || 0, br = o.br, t = o.t || 0, ang = o.ang == null ? -.4 : o.ang, fire = o.fire || 0;
  const L = br != null ? 3 : lv;
  if (type === 'archer') {
    plinth(g, x, y, 23, '#cfc8b4', L >= 1 ? '#d8b450' : null);
    if (br === 1) { // marksman spire
      g.fillStyle = lg(g, x - 9, 0, x + 9, 0, ['#f2efe6', '#bdb7a8']); poly(g, [x - 10, y - 2, x + 10, y - 2, x + 6, y - 46, x - 6, y - 46]); g.fill();
      g.fillStyle = '#d8b450'; g.fillRect(x - 8, y - 22, 16, 2.5);
      g.fillStyle = '#e9e4d6'; ell(g, x, y - 47, 14, 5.5); g.fill(); g.strokeStyle = '#b8964a'; g.lineWidth = 1.2; ell(g, x, y - 47, 14, 5.5); g.stroke();
      archerFig(g, x, y - 48, ang, '#3e5f3a', '#e8d38a', 1.1, fire);
      drawGlow(g, x, y - 40, 22, 'rgba(255,240,180,.6)', .25 + .1 * Math.sin(t * 3));
      return;
    }
    const trunkH = 30 + L * 3;
    g.fillStyle = lg(g, x - 6, 0, x + 6, 0, ['#d9d6cc', '#a8a393', '#7d786b']); poly(g, [x - 7, y - 1, x + 7, y - 1, x + 4.5, y - trunkH, x - 4.5, y - trunkH]); g.fill();
    // golden canopy behind
    const cy = y - trunkH - 16;
    [['#8a7a2a', 0], ['#c9a93a', .3], ['#ecd16a', .6]].forEach(([c, k]) => { g.fillStyle = c; [[-14, 4, 12], [14, 4, 12], [0, -6, 15], [-6, 8, 10], [8, 8, 10]].forEach(([bx, by, r]) => { circ(g, x + bx - k * 3, cy + by - k * 4, r * (1 - k * .35) * (1 + L * .07)); g.fill(); }); });
    // platform
    const pw = br === 0 ? 24 : 19;
    g.fillStyle = '#8a6a3e'; ell(g, x, y - trunkH + 3, pw, 6.5); g.fill();
    g.fillStyle = '#c9a76a'; ell(g, x, y - trunkH + 1, pw, 6); g.fill();
    g.strokeStyle = '#e9d9a8'; g.lineWidth = 1; ell(g, x, y - trunkH + 1, pw - 2, 5); g.stroke();
    if (br === 0) { archerFig(g, x - 12, y - trunkH + 2, ang, '#5c7a3a', '#efe0a0', .95, fire); archerFig(g, x + 12, y - trunkH + 2, ang, '#5c7a3a', '#efe0a0', .95, fire); archerFig(g, x, y - trunkH + 5, ang, '#3e6b3a', '#f2e6b0', 1.05, fire); }
    else archerFig(g, x, y - trunkH + 3, ang, L >= 2 ? '#3e6b3a' : '#5c7a3a', '#efe0a0', 1, fire);
    if (L >= 2) { drawGlow(g, x - 18, y - trunkH + 1, 7, 'rgba(255,245,200,.9)', .6); drawGlow(g, x + 18, y - trunkH + 1, 7, 'rgba(255,245,200,.9)', .6); }
    return;
  }
  if (type === 'barracks') {
    const elite = br === 0, rng = br === 1;
    plinth(g, x, y, 25, rng ? '#7a6d55' : '#b3ad9f', L >= 1 ? '#c9ced6' : null);
    const wall = rng ? '#6e5a3e' : elite ? '#efece4' : '#cfc9ba', roof = rng ? '#3f5a2a' : elite ? '#5b6670' : '#4e535c';
    const w = 34 + L * 2, h = 20 + L * 2;
    g.fillStyle = lg(g, x - w / 2, 0, x + w / 2, 0, [shade(wall, .1), wall, shade(wall, -.3)]); g.fillRect(x - w / 2, y - h - 2, w, h);
    g.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < 3; i++) g.fillRect(x - w / 2, y - h - 2 + 6 + i * 6, w, 1);
    g.fillStyle = roof; poly(g, [x - w / 2 - 4, y - h - 2, x + w / 2 + 4, y - h - 2, x + w / 2 - 4, y - h - 16, x - w / 2 + 4, y - h - 16]); g.fill();
    g.fillStyle = 'rgba(255,255,255,.15)'; poly(g, [x - w / 2 - 4, y - h - 2, x - w / 2 + 4, y - h - 16, x - w / 2 + 10, y - h - 16, x - w / 2 + 2, y - h - 2]); g.fill();
    g.fillStyle = '#2b2219'; rrect(g, x - 5, y - 15, 10, 13, [5, 5, 0, 0]); g.fill();
    if (L >= 2) { // watchtower
      const tx = x + w / 2 - 6;
      g.fillStyle = lg(g, tx - 7, 0, tx + 7, 0, [shade(wall, .1), shade(wall, -.25)]); g.fillRect(tx - 7, y - h - 26, 14, h + 24);
      g.fillStyle = shade(wall, .15); for (let i = 0; i < 3; i++) g.fillRect(tx - 7 + i * 5, y - h - 30, 3.5, 5);
    }
    banner(g, x - w / 2 + 4, y - h - 14, 18, rng ? '#3a5a2a' : '#17171a', rng ? '#cfe0a8' : '#f2f2f2', t);
    if (elite) { g.fillStyle = '#d8b450'; g.fillRect(x - w / 2, y - h - 3, w, 2); }
    return;
  }
  if (type === 'catapult') {
    plinth(g, x, y, 24, '#8d7a5e', L >= 1 ? '#b08a4a' : null);
    if (br === 1) { // ballista
      g.save(); g.translate(x, y - 12); g.rotate(ang);
      g.fillStyle = '#5a4128'; rrect(g, -12, -5, 30, 10, 3); g.fill();
      g.fillStyle = '#7a5a36'; rrect(g, -12, -4, 30, 4, 2); g.fill();
      g.strokeStyle = '#3a3a40'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(10, -17); g.quadraticCurveTo(16, 0, 10, 17); g.stroke();
      g.strokeStyle = '#ddd'; g.lineWidth = .8; g.beginPath(); g.moveTo(10, -17); g.lineTo(-6 + fire * 12, 0); g.lineTo(10, 17); g.stroke();
      if (fire <= .3) { g.strokeStyle = '#4a3420'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-6, 0); g.lineTo(24, 0); g.stroke(); g.fillStyle = '#c9ced6'; poly(g, [24, -3, 30, 0, 24, 3]); g.fill(); }
      g.restore();
      g.fillStyle = '#3a3a40'; circ(g, x, y - 12, 4); g.fill();
      return;
    }
    const f = Math.cos(ang) < 0 ? -1 : 1;
    g.save(); g.translate(x, y - 6); g.scale(f, 1);
    g.fillStyle = '#4a3420'; circ(g, -13, 2, 6); g.fill(); circ(g, 13, 2, 6); g.fill();
    g.fillStyle = '#7a5a36'; circ(g, -13, 2, 3.5); g.fill(); circ(g, 13, 2, 3.5); g.fill();
    g.fillStyle = '#6b4c2c'; g.fillRect(-18, -6, 36, 7);
    g.fillStyle = '#8a6a40'; g.fillRect(-18, -6, 36, 2.5);
    g.strokeStyle = '#5a3e22'; g.lineWidth = 4; g.beginPath(); g.moveTo(-6, -4); g.lineTo(-2, -20); g.lineTo(2, -4); g.stroke();
    if (L >= 2) { g.fillStyle = '#6f6f74'; g.fillRect(-18, -5, 3, 5); g.fillRect(15, -5, 3, 5); }
    const arm = fire > 0 ? lerp(-1.25, .6, Math.min(1, (1 - fire) * 5)) : .6;
    g.save(); g.translate(-2, -14); g.rotate(-arm);
    g.strokeStyle = '#7a5a36'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(8, 0); g.lineTo(-20, 0); g.stroke();
    g.fillStyle = '#5a3e22'; ell(g, -21, -2, 5, 3); g.fill();
    if (fire <= 0) { if (br === 0) { g.fillStyle = '#7a3a1a'; circ(g, -21, -5, 4); g.fill(); drawGlow(g, -21, -9, 8, 'rgba(255,140,40,.9)', .9); } else { g.fillStyle = '#8d8a82'; circ(g, -21, -5, 4); g.fill(); } }
    g.restore();
    if (br === 0) banner(g, 14, -6, 22, '#8a2a1a', '#ffb347', t);
    g.restore();
    return;
  }
  if (type === 'wizard') {
    const white = br === 0, blue = br === 1;
    plinth(g, x, y, 21, white ? '#e9e6dc' : '#9d978a', L >= 1 ? (blue ? '#7fb6e8' : '#d8d8e0') : null);
    const h = 40 + L * 7, stone = white ? '#f3f1ea' : blue ? '#9aa6b5' : '#a8a296';
    g.fillStyle = lg(g, x - 11, 0, x + 11, 0, [shade(stone, .15), stone, shade(stone, -.4)]); poly(g, [x - 11, y - 2, x + 11, y - 2, x + 8, y - h, x - 8, y - h]); g.fill();
    g.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 1; i < 5; i++) g.fillRect(x - 10, y - 2 - i * h / 5, 20, 1);
    const wc = blue ? 'rgba(140,220,255,1)' : 'rgba(255,230,150,1)';
    g.fillStyle = blue ? '#bfeaff' : '#ffe39a'; rrect(g, x - 2.5, y - h * .55, 5, 8, [2.5, 2.5, 0, 0]); g.fill();
    g.fillStyle = '#e9e4d6'; ell(g, x, y - h, 11, 4); g.fill();
    const roof = white ? '#dcd8cc' : blue ? '#2d4f7a' : '#3c3f52';
    g.fillStyle = roof; poly(g, [x - 12, y - h, x + 12, y - h, x, y - h - 22 - L * 2]); g.fill();
    g.fillStyle = 'rgba(255,255,255,.2)'; poly(g, [x - 12, y - h, x - 4, y - h, x, y - h - 22 - L * 2]); g.fill();
    const oy = y - h - 28 - L * 2, pulse = .7 + .3 * Math.sin(t * 3) + fire;
    const oc = white ? 'rgba(255,255,255,1)' : blue ? 'rgba(120,210,255,1)' : 'rgba(200,170,255,1)';
    drawGlow(g, x, oy, 14 + fire * 14, oc, clamp(pulse, 0, 1));
    g.fillStyle = white ? '#fff' : blue ? '#cff0ff' : '#efe6ff'; circ(g, x, oy, 3.5); g.fill();
    drawGlow(g, x, y - h * .55 + 4, 8, wc, .5);
    return;
  }
  if (type === 'ent') {
    const huorn = br === 0, elder = br === 1, sway = Math.sin(t * 1.3 + x) * .06;
    // roots
    g.strokeStyle = huorn ? '#2d2418' : '#4a3a26'; g.lineWidth = 3; g.lineCap = 'round';
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + .3; g.beginPath(); g.moveTo(x, y - 2); g.quadraticCurveTo(x + Math.cos(a) * 14, y + Math.sin(a) * 5, x + Math.cos(a) * 26, y + Math.sin(a) * 9); g.stroke(); }
    shadow(g, x + 6, y + 2, 18, 6, .3);
    const s = elder ? 1.25 : 1 + L * .05;
    g.save(); g.translate(x, y); g.rotate(sway); g.scale(s, s);
    const bark = huorn ? '#2e261d' : elder ? '#6a6250' : '#5a4630';
    g.fillStyle = lg(g, -9, 0, 9, 0, [shade(bark, .2), bark, shade(bark, -.4)]);
    poly(g, [-9, 0, 9, 0, 7, -30, 9, -44, -9, -44, -7, -30]); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 1; for (let i = -5; i <= 5; i += 4) { g.beginPath(); g.moveTo(i, -2); g.lineTo(i + 1, -40); g.stroke(); }
    const armA = fire > 0 ? -fire * 1.2 : 0;
    g.strokeStyle = bark; g.lineWidth = 4;
    g.beginPath(); g.moveTo(-7, -34); g.quadraticCurveTo(-20, -36 + armA * 10, -22, -50 + armA * 6); g.moveTo(7, -34); g.quadraticCurveTo(20, -36 + armA * 10, 23, -50 + armA * 6); g.stroke();
    const leaf = huorn ? ['#1d2e1a', '#2a3f22'] : elder ? ['#4d6b34', '#7aa04a'] : ['#2f5a1c', '#5f9a37'];
    for (const [bx, by, r] of [[-22, -52, 7], [23, -52, 7], [0, -50, 12], [-9, -56, 9], [9, -57, 9]]) { g.fillStyle = leaf[0]; circ(g, bx, by, r); g.fill(); g.fillStyle = leaf[1]; circ(g, bx - 2, by - 2, r * .6); g.fill(); }
    const ec = huorn ? 'rgba(160,255,120,1)' : 'rgba(255,210,90,1)';
    g.fillStyle = huorn ? '#b8ff8a' : '#ffd860'; g.fillRect(-5, -38, 3, 2); g.fillRect(2, -38, 3, 2);
    if (elder) { g.fillStyle = '#9aa58a'; poly(g, [-6, -33, 6, -33, 0, -18]); g.fill(); }
    g.restore();
    drawGlow(g, x, y - 38 * s, 8, ec, .35);
    return;
  }
  if (type === 'stable') {
    plinth(g, x, y, 26, '#8a7a55', L >= 1 ? '#d8b450' : null);
    const w = 38 + L * 2, h = 18 + L;
    g.fillStyle = lg(g, x - w / 2, 0, x + w / 2, 0, ['#9a7448', '#7a5a36', '#56401f']); g.fillRect(x - w / 2, y - h - 2, w, h);
    g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 1; for (let i = x - w / 2 + 5; i < x + w / 2; i += 5) { g.beginPath(); g.moveTo(i, y - h - 2); g.lineTo(i, y - 2); g.stroke(); }
    const thatch = L >= 2 ? '#d8b450' : '#c4a35a';
    g.fillStyle = thatch; poly(g, [x - w / 2 - 5, y - h - 1, x + w / 2 + 5, y - h - 1, x + w / 2 - 6, y - h - 18, x - w / 2 + 6, y - h - 18]); g.fill();
    g.fillStyle = 'rgba(0,0,0,.15)'; for (let i = 0; i < 4; i++) g.fillRect(x - w / 2 - 3 + i, y - h - 4 - i * 4, w + 6 - i * 2, 1);
    if (L >= 2) { g.strokeStyle = '#8a6a2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - w / 2 + 6, y - h - 18); g.lineTo(x - w / 2, y - h - 26); g.moveTo(x + w / 2 - 6, y - h - 18); g.lineTo(x + w / 2, y - h - 26); g.stroke(); }
    g.fillStyle = '#2b1d12'; g.fillRect(x - 7, y - 15, 14, 13);
    g.fillStyle = '#6b4a2a'; poly(g, [x - 4, y - 14, x + 2, y - 17, x + 6, y - 13, x + 3, y - 10, x - 2, y - 11]); g.fill();
    banner(g, x + w / 2 - 2, y - h - 10, 20, '#2f6b3a', '#f2eee0', t);
    if (br === 0) banner(g, x - w / 2 + 2, y - h - 10, 20, '#2f6b3a', '#f2eee0', t + 1);
    if (br === 1) { g.strokeStyle = '#7a5a36'; g.lineWidth = 1.5; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x - w / 2 - 6 + i * 3, y); g.lineTo(x - w / 2 - 2 + i * 3, y - 34); g.stroke(); g.fillStyle = '#d8dde3'; poly(g, [x - w / 2 - 3.5 + i * 3, y - 34, x - w / 2 - .5 + i * 3, y - 34, x - w / 2 - 1 + i * 3, y - 40]); g.fill(); } }
    return;
  }
  if (type === 'farm') {
    shadow(g, x + 4, y + 3, 28, 10, .25);
    // crop rows
    g.fillStyle = '#6b5030'; g.fillRect(x - 26, y - 2, 52, 9);
    g.fillStyle = L >= 1 ? '#e0c24a' : '#8fbf4a'; for (let i = -24; i < 26; i += 6) { circ(g, x + i, y + 1, 2.2); g.fill(); circ(g, x + i + 3, y + 5, 2); g.fill(); }
    if (br === 0) { // the inn
      g.fillStyle = lg(g, x - 22, 0, x + 22, 0, ['#e8dcc0', '#c9b894']); g.fillRect(x - 22, y - 30, 44, 26);
      g.strokeStyle = '#5a3e22'; g.lineWidth = 2; g.strokeRect(x - 22, y - 30, 44, 26); g.beginPath(); g.moveTo(x, y - 30); g.lineTo(x, y - 4); g.stroke();
      g.fillStyle = '#7a3a2a'; poly(g, [x - 26, y - 29, x + 26, y - 29, x + 16, y - 48, x - 16, y - 48]); g.fill();
      g.fillStyle = '#f5d98a'; g.fillRect(x - 15, y - 22, 7, 6); g.fillRect(x + 8, y - 22, 7, 6);
      g.fillStyle = '#2f7d39'; rrect(g, x - 4, y - 14, 8, 10, [4, 4, 0, 0]); g.fill();
      g.strokeStyle = '#3a2a1a'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + 22, y - 24); g.lineTo(x + 30, y - 24); g.stroke();
      g.fillStyle = '#2f7d39'; g.fillRect(x + 26, y - 24, 9, 7); g.fillStyle = '#e8c547'; circ(g, x + 30.5, y - 20.5, 1.5); g.fill();
      drawGlow(g, x - 11, y - 19, 8, 'rgba(255,210,120,.9)', .5); drawGlow(g, x + 11, y - 19, 8, 'rgba(255,210,120,.9)', .5);
      return;
    }
    g.fillStyle = '#4e7d2a'; ell(g, x, y - 8, 26, 18); g.fill();
    g.fillStyle = '#6aa13a'; ell(g, x - 5, y - 15, 19, 10); g.fill();
    g.fillStyle = '#7a5a36'; circ(g, x + 4, y - 7, 7.5); g.fill();
    g.fillStyle = br === 1 ? '#b8862a' : L >= 2 ? '#e2b62e' : '#2f7d39'; circ(g, x + 4, y - 7, 6); g.fill();
    g.fillStyle = '#f0d270'; circ(g, x + 4, y - 7, 1.2); g.fill();
    g.fillStyle = '#f4d98a'; circ(g, x - 12, y - 6, 3.4); g.fill();
    g.fillStyle = '#7d5f45'; g.fillRect(x - 14, y - 30, 5, 9);
    if (L >= 2) { g.fillStyle = '#e8d080'; for (const bx of [-24, 24]) { g.fillRect(x + bx - 3, y - 6, 6, 8); g.fillStyle = '#c9a43a'; circ(g, x + bx, y - 7, 3.5); g.fill(); g.fillStyle = '#e8d080'; } }
    if (br === 1) { banner(g, x + 18, y - 10, 22, '#c9a43a', '#2f7d39', t); }
    return;
  }
}

/* soldiers & riders */
const SLOOK = {
  gondor: { tunic: '#1f2026', armor: '#c3c8cf', helm: '#cfd4da', wings: 1, skin: '#e0b48c', legs: '#2a2a30', weapon: 'sword', shield: '#1b1c21', emblem: '#f2f2f2', rim: '#9aa0a8' },
  guard: { tunic: '#141418', armor: '#e2e6ec', helm: '#eef1f5', wings: 1, plume: '#f2f2f2', skin: '#e0b48c', legs: '#1c1c22', weapon: 'sword', shield: '#16161a', emblem: '#ffffff', rim: '#d8b450' },
  ranger: { tunic: '#3d5a2c', hood: '#2e4422', cape: '#2e4422', skin: '#d9ab85', legs: '#3a3022', weapon: 'sword' },
  dunedain: { tunic: '#4a4e48', hood: '#3a3d38', cape: '#3a3d38', skin: '#d9ab85', legs: '#2e2a24', weapon: 'sword', eye: '#222' },
};
