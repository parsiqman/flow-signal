
/* ================= render ================= */
const isTw = o => !!(o && o.units && TW[o.type]);
let CLOUD = null;
function cloudSprite() {
  if (CLOUD) return CLOUD;
  const c = document.createElement('canvas'); c.width = 320; c.height = 180; const g = c.getContext('2d');
  for (let i = 0; i < 9; i++) { const x = 60 + Math.random() * 200, y = 60 + Math.random() * 60, r = 40 + Math.random() * 40; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 320, 180); }
  return CLOUD = c;
}
function hpBar(x, y, w, f, col) {
  ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 5);
  ctx.fillStyle = col; ctx.fillRect(x - w / 2, y, w * clamp(f, 0, 1), 3);
}
function drawWeb(x, y, k) {
  if (k === 'fear') { drawGlow(ctx, x, y, 18, 'rgba(110,170,110,1)', .55); return; }
  ctx.strokeStyle = 'rgba(245,245,240,.8)'; ctx.lineWidth = 1; ctx.beginPath();
  for (let i = 0; i < 4; i++) { const a = i * .8; ctx.moveTo(x + Math.cos(a) * 11, y + Math.sin(a) * 14); ctx.lineTo(x - Math.cos(a) * 11, y - Math.sin(a) * 14); }
  ctx.moveTo(x + 7, y); ctx.ellipse(x, y, 7, 10, 0, 0, TAU); ctx.stroke();
}
function drawUnit(u) {
  const L = SLOOK[u.look] || SLOOK.gondor;
  shadow(ctx, u.x, u.y, 7, 2.6);
  const ranged = u.ranged && !u.tgt;
  hum(ctx, { ...L, x: u.x, y: u.y, f: u.face, s: u.look === 'guard' ? 1.08 : .95, walk: u.moving ? u.t * 9 : 0, swing: u.swing > 0 ? 1 - u.swing / .3 : null, weapon: ranged ? 'bow' : L.weapon });
  if (u.flash > 0) drawGlow(ctx, u.x, u.y - 12, 14, 'rgba(255,80,60,1)', .5);
  if (u.web > 0) drawWeb(u.x, u.y - 13, u.webK);
}
function drawRider(r) {
  const tw = r.tw, sp = tw && tw.br === 1;
  shadow(ctx, r.x, r.y, 16, 4);
  drawHorse(ctx, r.x, r.y, r.face, .95, r.t, r.col, { tunic: '#2f5a2a', armor: '#b8bcc2', helm: '#d8b450', plume: '#f2eee0', skin: '#e0b48c', legs: '#3a3022', cape: '#2f6b3a', weapon: 'spear', walk: 0, swing: sp ? .9 : .6 });
  if (r.web > 0) drawWeb(r.x, r.y - 20, r.webK);
}
function render() {
  const k = cvs.width / W;
  let sx = 0, sy = 0; if (G.shake > 0) { sx = rnd(-4, 4) * G.shake * 3; sy = rnd(-4, 4) * G.shake * 3; }
  ctx.setTransform(k, 0, 0, k, sx * k, sy * k);
  ctx.drawImage(G.bg, 0, 0, W, H);
  const tm = performance.now() / 1000;
  // animated ground details
  if (G.riverPts) { ctx.strokeStyle = 'rgba(230,245,255,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); G.riverPts.forEach((q, i) => { if (i % 3) return; const o = (tm * 25 + i * 37) % 40 - 20; ctx.moveTo(q.x + o, q.y + Math.sin(i) * 8); ctx.lineTo(q.x + o + 6, q.y + Math.sin(i) * 8 + 3); }); ctx.stroke(); }
  for (const l of G.decoLights) drawGlow(ctx, l.x, l.y, l.k === 'crack' ? l.r * 1.4 : 18, l.k === 'crack' ? 'rgba(255,100,30,1)' : 'rgba(150,220,255,1)', .25 + .15 * Math.sin(tm * 2 + l.x));
  for (const f of G.fx) if (f.k === 'crater') { const a = 1 - f.t / f.T; ctx.fillStyle = f.burn ? `rgba(40,20,10,${.45 * a})` : `rgba(50,40,25,${.35 * a})`; ell(ctx, f.x, f.y, f.r, f.r * .5); ctx.fill(); if (f.burn) drawGlow(ctx, f.x, f.y, f.r * 1.5, 'rgba(255,110,30,1)', .5 * a); }
  // range of selection
  const sel = isTw(G.sel) ? G.sel : null;
  if (sel) {
    const s = TS(sel), r = s.range || s.aura;
    if (r) { ctx.fillStyle = 'rgba(255,240,200,.08)'; ctx.strokeStyle = 'rgba(255,240,200,.55)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 5]); circ(ctx, sel.x, sel.y, r); ctx.fill(); ctx.stroke(); ctx.setLineDash([]); }
    if (sel.rally) { drawFlag(sel.rally.x, sel.rally.y, tm); }
  }
  if (G.mode === 'rally' && sel) { ctx.strokeStyle = 'rgba(160,220,120,.7)'; ctx.setLineDash([4, 4]); circ(ctx, sel.x, sel.y, TS(sel).range); ctx.stroke(); ctx.setLineDash([]); }
  // y-sorted world
  const L = [];
  for (const t of G.towers) L.push([t.y, 0, t]);
  for (const e of G.enemies) if (!e.def.flying) L.push([e.y, 1, e]);
  for (const u of G.units) if (!u.dead) L.push([u.y, 2, u]);
  for (const r of G.riders) L.push([r.y, 3, r]);
  for (const f of G.fx) if (f.k === 'corpse' && !f.e.def.flying) L.push([f.e.y - 1, 4, f]);
  L.sort((a, b) => a[0] - b[0]);
  for (const [, ty, o] of L) {
    if (ty === 0) {
      if (o.wonder) { // a slow golden halo marks a Wonder
        drawGlow(ctx, o.x, o.y - 8, 64, 'rgba(255,215,110,1)', .5 + .12 * Math.sin(tm * 2 + o.x));
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = lg(ctx, 0, o.y - 150, 0, o.y, ['rgba(255,220,130,0)', 'rgba(255,220,130,.22)']); ctx.fillRect(o.x - 10, o.y - 150, 20, 150); ctx.restore();
        ctx.strokeStyle = 'rgba(255,225,140,.55)'; ctx.lineWidth = 2; ctx.setLineDash([6, 8]); ctx.lineDashOffset = -tm * 12; ell(ctx, o.x, o.y, 34, 13); ctx.stroke(); ctx.setLineDash([]);
        if (Math.random() < .15) part(o.x + rnd(-24, 24), o.y - rnd(0, 60), { vy: -rnd(15, 40), T: rnd(.6, 1.2), s: rnd(1.2, 2.4), col: 'rgba(255,230,150,1)', glow: 1 });
      }
      drawTower(ctx, o.type, o.x, o.y, { lv: o.lv, br: o.br, t: o.t, ang: o.ang, fire: o.fire });
      if (o.scorch > 0) { ctx.fillStyle = 'rgba(25,14,8,.4)'; ell(ctx, o.x, o.y - 22, 24, 30); ctx.fill(); drawGlow(ctx, o.x + Math.sin(tm * 9 + o.x) * 6, o.y - 14, 18, 'rgba(255,110,30,1)', .45 + .2 * Math.sin(tm * 13 + o.y)); }
      if (o.mr) { ctx.textAlign = 'center'; ctx.font = "800 13px 'Alegreya Sans',sans-serif"; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.75)'; const lb = (o.wonder ? '✦ ' : '') + '★' + o.mr; ctx.strokeText(lb, o.x, o.y + 20); ctx.fillStyle = '#ffd85a'; ctx.fillText(lb, o.x, o.y + 20); ctx.textAlign = 'left'; }
      if (o.haste > 1) drawGlow(ctx, o.x - 16, o.y - 4, 6, 'rgba(255,220,120,1)', .5 + .3 * Math.sin(tm * 4 + o.x));
      if (o === G.sel) { ctx.strokeStyle = 'rgba(255,225,140,.9)'; ctx.lineWidth = 2; ell(ctx, o.x, o.y + 2, 27, 11); ctx.stroke(); }
    } else if (ty === 1) drawFoe(o, tm);
    else if (ty === 2) drawUnit(o);
    else if (ty === 3) drawRider(o);
    else drawCorpse(o);
  }
  // projectiles
  for (const s of G.shots) {
    if (s.k === 'arrow') { ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.ang || 0); ctx.strokeStyle = s.gold ? '#f2d070' : '#e8e0c8'; ctx.lineWidth = s.gold ? 2 : 1.5; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(4, 0); ctx.stroke(); ctx.fillStyle = '#ddd'; poly(ctx, [4, -2, 8, 0, 4, 2]); ctx.fill(); ctx.fillStyle = s.gold ? '#fff' : '#7aa046'; poly(ctx, [-10, 0, -13, -3, -7, 0, -13, 3]); ctx.fill(); ctx.restore(); if (s.gold) drawGlow(ctx, s.x, s.y, 9, 'rgba(255,230,150,1)', .5); }
    else if (s.k === 'orb') { drawGlow(ctx, s.x, s.y, 14, s.col, .9); ctx.fillStyle = '#fff'; circ(ctx, s.x, s.y, 3); ctx.fill(); }
    else if (s.k === 'rock') {
      const k2 = s.t / s.T, x = lerp(s.sx, s.tx, k2), gy = lerp(s.sy + 30, s.ty, k2), y = lerp(s.sy, s.ty, k2) - Math.sin(Math.PI * k2) * s.h;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ell(ctx, x, gy, 6 + k2 * 2, 2.5); ctx.fill();
      const r = s.big ? 8 : 5.5;
      if (s.burn) { drawGlow(ctx, x, y, 16, 'rgba(255,130,40,1)', .9); ctx.fillStyle = '#5a2a14'; circ(ctx, x, y, r); ctx.fill(); }
      else { ctx.fillStyle = '#6e6a62'; circ(ctx, x, y, r); ctx.fill(); ctx.fillStyle = '#9a958a'; circ(ctx, x - r * .3, y - r * .3, r * .5); ctx.fill(); }
    } else if (s.k === 'bolt') { ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(Math.atan2(s.vy, s.vx)); ctx.strokeStyle = '#5a4128'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(6, 0); ctx.stroke(); ctx.fillStyle = '#d8dde3'; poly(ctx, [6, -4, 14, 0, 6, 4]); ctx.fill(); ctx.restore(); }
  }
  // fliers
  const F = G.enemies.filter(e => e.def.flying).sort((a, b) => a.y - b.y);
  for (const e of F) drawFoe(e, tm);
  for (const f of G.fx) if (f.k === 'corpse' && f.e.def.flying) drawCorpse(f);
  // particles
  for (const p of G.parts) {
    const a = 1 - p.t / p.T, s = p.grow ? p.s * (1 + p.t) : p.s;
    if (p.glow) drawGlow(ctx, p.x, p.y, s * 3, p.col, a);
    else { ctx.globalAlpha = a; ctx.fillStyle = p.col; circ(ctx, p.x, p.y, s); ctx.fill(); ctx.globalAlpha = 1; }
  }
  // effects
  for (const f of G.fx) {
    const a = 1 - f.t / f.T;
    if (f.k === 'ring') { ctx.globalAlpha = a; ctx.strokeStyle = f.col; ctx.lineWidth = f.w * a + .5; ell(ctx, f.x, f.y, lerp(f.r0, f.r1, 1 - a * a), lerp(f.r0, f.r1, 1 - a * a) * .55); ctx.stroke(); ctx.globalAlpha = 1; }
    else if (f.k === 'zap') { for (const [w, c] of [[6, 'rgba(140,190,255,.35)'], [2.2, '#eef6ff']]) { ctx.globalAlpha = a; ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); f.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); } ctx.globalAlpha = 1; }
    else if (f.k === 'light') {
      const r = (f.r || SPELLS.light.r) * Math.min(1, f.t * 4);
      drawGlow(ctx, f.x, f.y, r * 1.4, 'rgba(220,240,255,1)', a);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * .6; ctx.strokeStyle = '#dff1ff'; ctx.lineWidth = 2;
      for (let i = 0; i < 12; i++) { const an = i / 12 * TAU + f.t; ctx.beginPath(); ctx.moveTo(f.x + Math.cos(an) * 10, f.y + Math.sin(an) * 6); ctx.lineTo(f.x + Math.cos(an) * r, f.y + Math.sin(an) * r * .6); ctx.stroke(); }
      ctx.restore();
      ctx.fillStyle = '#fff'; ctx.globalAlpha = a; circ(ctx, f.x, f.y - 40 * (1 - a), 5); ctx.fill(); ctx.globalAlpha = 1;
    } else if (f.k === 'eagles') drawEagles(f);
    else if (f.k === 'beam') { drawGlow(ctx, f.x2, f.y2, 40, 'rgba(255,200,110,1)', a); for (const [w, c] of [[14, 'rgba(255,200,110,.35)'], [6, 'rgba(255,230,160,.8)'], [3, '#140d08']]) { ctx.globalAlpha = a; ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(f.x1, f.y1); ctx.lineTo(f.x2, f.y2); ctx.stroke(); } ctx.globalAlpha = 1; }
  }
  // the Dead of Dunharrow
  if (G.sweeps) for (const s of G.sweeps) {
    const p = G.paths[s.pi], q = posAt(p, s.d), f = Math.cos(q.a) > 0 ? -1 : 1, nx = -Math.sin(q.a), ny = Math.cos(q.a);
    drawGlow(ctx, q.x, q.y - 18, 110, 'rgba(120,255,170,1)', .5);
    ctx.globalAlpha = .62;
    for (let i = 0; i < 14; i++) { const o = ((i % 5) - 2) * 10, bk = Math.floor(i / 5) * 22 + Math.sin(tm * 6 + i) * 3; hum(ctx, { s: 1.35, skin: '#cfeedd', tunic: '#7fbf98', armor: '#a8e0c0', helm: '#bfeed2', legs: '#6aa384', weapon: 'sword', shield: '#8fd0aa', x: q.x + nx * o - Math.cos(q.a) * bk * -1, y: q.y + ny * o - Math.sin(q.a) * bk * -1, f, walk: tm * 10 + i, swing: null }); }
    ctx.globalAlpha = 1;
  }
  // hp bars & status
  for (const e of G.enemies) {
    const h = EH[e.type] || 30;
    if (e.stun > 0) for (let i = 0; i < 3; i++) { const an = tm * 5 + i * 2.1; ctx.fillStyle = '#ffe680'; circ(ctx, e.x + Math.cos(an) * 8, e.y - h - 4 + Math.sin(an) * 3, 1.6); ctx.fill(); }
    if (e.frozen > 0) drawGlow(ctx, e.x, e.y - h * .4, h * .5, 'rgba(140,210,255,1)', .35);
    if (e.hp < e.maxHp && !e.def.boss) hpBar(e.x, e.y - h - 6, clamp(e.def.r * 2, 18, 46), e.hp / e.maxHp, e.hp / e.maxHp > .5 ? '#7fd04a' : e.hp / e.maxHp > .25 ? '#e8c040' : '#e0503a');
    if (G.sel === e) { ctx.strokeStyle = 'rgba(255,120,100,.9)'; ctx.lineWidth = 1.5; ell(ctx, e.x, e.y + 1, e.def.r + 4, (e.def.r + 4) * .4); ctx.stroke(); }
  }
  for (const u of G.units) if (!u.dead && u.hp < u.max) hpBar(u.x, u.y - 34, 16, u.hp / u.max, '#6fb8ff');
  for (const r of G.riders) if (r.hp < r.max) hpBar(r.x, r.y - 44, 18, r.hp / r.max, '#6fb8ff');
  // clouds & ambience
  if (THEMES[G.m.theme].clouds) { ctx.globalAlpha = .16; for (const c of G.clouds) ctx.drawImage(cloudSprite(), c.x - 160 * c.s, c.y - 90 * c.s, 320 * c.s * 1.6, 180 * c.s); ctx.globalAlpha = 1; }
  for (const a of G.amb) {
    const al = Math.min(1, a.t, (a.T - a.t)) * .8;
    if (G.m.theme === 'moria') drawGlow(ctx, a.x, a.y, 5, 'rgba(255,140,60,1)', al);
    else { ctx.globalAlpha = al; ctx.fillStyle = a.c; ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.r); ctx.fillRect(-2.5, -1, 5, 2); ctx.restore(); ctx.globalAlpha = 1; }
  }
  // floating text
  ctx.textAlign = 'center';
  for (const t of G.texts) { const a = Math.min(1, (t.T - t.t) * 3); ctx.globalAlpha = a; ctx.font = (t.big ? '800 22px ' : '800 15px ') + "'Alegreya Sans',sans-serif"; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.strokeText(t.s, t.x, t.y); ctx.fillStyle = t.col; ctx.fillText(t.s, t.x, t.y); }
  ctx.globalAlpha = 1;
  // build ghost / spell target
  if (!G.demo && G.hover) {
    if (G.mode === 'build' && G.build) {
      const why = canPlace(G.build, G.mx, G.my), s = TW[G.build].lv[0], r = s.range || 0;
      if (r) { ctx.fillStyle = why ? 'rgba(255,80,60,.10)' : 'rgba(160,230,120,.10)'; ctx.strokeStyle = why ? 'rgba(255,90,70,.7)' : 'rgba(170,240,130,.7)'; ctx.lineWidth = 1.5; circ(ctx, G.mx, G.my, r); ctx.fill(); ctx.stroke(); }
      ctx.globalAlpha = .75; drawTower(ctx, G.build, G.mx, G.my, { t: tm }); ctx.globalAlpha = 1;
      ctx.fillStyle = why ? 'rgba(255,60,40,.35)' : 'rgba(120,255,90,.25)'; ell(ctx, G.mx, G.my, 24, 10); ctx.fill();
      if (why) { ctx.font = "700 14px 'Alegreya Sans',sans-serif"; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.strokeText(why, G.mx, G.my + 30); ctx.fillStyle = '#ffb3a6'; ctx.fillText(why, G.mx, G.my + 30); }
    } else if (G.mode === 'spell') {
      const r = G.spell === 'rangers' ? 40 : SPELLS[G.spell].r;
      ctx.fillStyle = 'rgba(140,190,255,.12)'; ctx.strokeStyle = 'rgba(170,210,255,.8)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.lineDashOffset = -tm * 20; circ(ctx, G.mx, G.my, r); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
    } else if (G.mode === 'rally' && G.sel) {
      drawFlag(G.mx, G.my, tm, .6);
    }
  }
  // boss bar
  const boss = G.enemies.find(e => e.def.boss);
  if (boss && !G.demo) {
    const w = 360, x = W / 2, y = 22;
    ctx.fillStyle = 'rgba(0,0,0,.7)'; rrect(ctx, x - w / 2 - 4, y - 4, w + 8, 16, 5); ctx.fill();
    ctx.fillStyle = lg(ctx, x - w / 2, 0, x + w / 2, 0, ['#a01e12', '#e0503a']); ctx.fillRect(x - w / 2, y, w * boss.hp / boss.maxHp, 8);
    ctx.font = "800 15px Cinzel,Georgia,serif"; ctx.fillStyle = '#ffe2c8'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3; const bn = boss.def.name + (boss.elite ? ' · ' + ELITE[boss.type].tag : ''); ctx.strokeText(bn, x, y + 30); ctx.fillText(bn, x, y + 30);
  }
  // wave banner
  if (G.banner && !G.demo) {
    const b = G.banner, a = Math.min(1, b.t * 3, (b.T - b.t) * 2), y = H * .28 - (1 - Math.min(1, b.t * 3)) * 20;
    ctx.globalAlpha = a; ctx.font = "800 54px Cinzel,Georgia,serif"; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.strokeText(b.s, W / 2, y); ctx.fillStyle = '#f6ecd0'; ctx.fillText(b.s, W / 2, y);
    if (b.sub) { ctx.font = "700 22px 'Alegreya Sans',sans-serif"; ctx.lineWidth = 4; ctx.strokeText(b.sub, W / 2, y + 34); ctx.fillStyle = '#ffd98a'; ctx.fillText(b.sub, W / 2, y + 34); }
    ctx.globalAlpha = 1;
  }
  if (S.paused && S.scene === 'game' && !anyOverlay()) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 0, W, H); ctx.font = "800 48px Cinzel,Georgia,serif"; ctx.fillStyle = '#f6ecd0'; ctx.fillText('Paused', W / 2, H / 2); }
  ctx.textAlign = 'left';
}
function drawFoe(e, tm) {
  drawEnemy(ctx, e, tm);
  if (e.flash > 0) drawGlow(ctx, e.x, e.y - (e.def.flying ? 40 : (EH[e.type] || 30) * .45), (e.def.r + 6), 'rgba(255,255,255,1)', .55);
}
function drawCorpse(f) {
  const a = 1 - f.t / f.T, e = f.e;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(e.x, e.y); ctx.rotate(-(e.face || 1) * (1 - a) * 1.4 * (e.def.boss ? .5 : 1)); ctx.translate(-e.x, -e.y + (e.def.flying ? -(1 - a) * -40 : 0));
  drawEnemy(ctx, { ...e, stun: 1 }, 0); ctx.restore();
}
function drawFlag(x, y, tm, a = 1) {
  ctx.globalAlpha = a; ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 26); ctx.stroke();
  ctx.fillStyle = '#e9e4d6'; const wv = Math.sin(tm * 5) * 2; ctx.beginPath(); ctx.moveTo(x, y - 26); ctx.quadraticCurveTo(x + 8, y - 24 + wv, x + 15, y - 26 + wv); ctx.lineTo(x + 14, y - 16 + wv); ctx.quadraticCurveTo(x + 7, y - 15, x, y - 17); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ell(ctx, x + 2, y, 6, 2); ctx.fill(); ctx.globalAlpha = 1;
}
function eagle(g, x, y, s, fl, f) {
  g.save(); g.translate(x, y); g.scale(s * f, s);
  g.fillStyle = '#5a3c1e'; poly(g, [-6, 0, -30, -18 * fl - 4, -46, -10 * fl - 2, -36, -4 * fl + 2, -26, 2 * fl + 4, -8, 6]); g.fill();
  poly(g, [6, 0, 30, -18 * fl - 4, 46, -10 * fl - 2, 36, -4 * fl + 2, 26, 2 * fl + 4, 8, 6]); g.fill();
  g.fillStyle = '#7a5428'; poly(g, [-6, 1, -24, -12 * fl, -30, -6 * fl + 2, -8, 5]); g.fill(); poly(g, [6, 1, 24, -12 * fl, 30, -6 * fl + 2, 8, 5]); g.fill();
  g.fillStyle = '#4a3018'; ell(g, 0, 2, 7, 12); g.fill();
  g.fillStyle = '#c9a050'; circ(g, 0, -10, 5); g.fill();
  g.fillStyle = '#e8b830'; poly(g, [-2, -13, 2, -13, 0, -19]); g.fill();
  g.fillStyle = '#3a2410'; poly(g, [-5, 12, 5, 12, 0, 22]); g.fill();
  g.restore();
}
function drawEagles(f) {
  const k = f.t / f.T;
  for (let i = 0; i < 3; i++) {
    const o = (i - 1) * 60, kk = clamp(k * 1.15 - i * .07, 0, 1);
    const x = lerp(f.x - 700, f.x + 700, kk) + o * .3, y = lerp(f.y - 420, f.y + 120, kk) + Math.abs(o) * .6 - 60 + Math.sin(kk * Math.PI) * 40;
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ell(ctx, x + 60, y + 140, 50, 12); ctx.fill();
    eagle(ctx, x, y, 1.3 - Math.abs(o) / 200, Math.sin(f.t * 10 + i), 1);
  }
}

/* ================= icons ================= */
const IH = { archer: 80, barracks: 46, catapult: 42, wizard: 98, ent: 70, stable: 50, farm: 42 };
function iconTower(c, type, lv = 0, br = null) {
  const g = c.getContext('2d'), w = c.width, h = c.height; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
  const L = br != null ? 3 : lv, th = IH[type] + (type === 'wizard' ? L * 9 : type === 'archer' ? L * 5 : type === 'ent' && br === 1 ? 16 : 0);
  const s = Math.min(h / (th + 12), w / 62); g.setTransform(s, 0, 0, s, w / 2, h - 7 * s);
  drawTower(g, type, 0, 0, { lv, br, t: 1, ang: -.5 });
}
// icon framing for the wide beasts: [height, width, x, y]
const IBOX = { drake: [58, 170, 8, 50], shelob: [48, 125, -4, 0] };
function iconEnemy(c, ty) {
  const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
  const box = IBOX[ty], h = box ? box[0] : EH[ty] || 30, def = EN[ty];
  const s = Math.min(c.height / (h + (def.flying ? 6 : 10)) * .95, box ? c.width / box[1] : 99);
  g.setTransform(s, 0, 0, s, c.width / 2, c.height - 3 * s);
  drawEnemy(g, { type: ty, def, x: box ? box[2] : def.flying ? -2 : 0, y: box ? box[3] : def.flying ? (def.boss ? 52 : (ty === 'crow' ? 28 : 40)) : 0, face: 1, t: 1, stun: 0 }, 1);
}
function iconSpell(c, id) {
  const g = c.getContext('2d'); g.setTransform(c.width / 44, 0, 0, c.width / 44, 0, 0);
  if (id === 'eagles') eagle(g, 22, 22, .42, .4, 1);
  else if (id === 'rangers') { hum(g, { ...SLOOK.dunedain, x: 15, y: 38, s: 1.1, f: 1 }); hum(g, { ...SLOOK.dunedain, x: 29, y: 40, s: 1.1, f: -1 }); }
  else { drawGlow(g, 22, 22, 22, 'rgba(210,235,255,1)', 1); g.fillStyle = '#fff'; poly(g, [22, 8, 25, 19, 36, 22, 25, 25, 22, 36, 19, 25, 8, 22, 19, 19]); g.fill(); }
}

/* ================= UI ================= */
let uiDirty = true, lastGold = -1;
function resize() {
  const st = $('stage'), aw = st.clientWidth - 12, ah = st.clientHeight - 12;
  let w = Math.min(aw, ah * 16 / 9); w = Math.max(200, w); const h = w * 9 / 16;
  const wr = $('wrap'); wr.style.width = w + 'px'; wr.style.height = h + 'px';
  const inf = $('info'); if (window.innerWidth > 760 && window.innerHeight > 500) { inf.style.left = Math.max(14, (st.clientWidth - w) / 2 + 12) + 'px'; inf.style.bottom = Math.max(14, (st.clientHeight - h) / 2 + 12) + 'px'; } else { inf.style.left = inf.style.bottom = ''; }
  inf.style.top = window.innerHeight <= 500 ? $('hud').offsetHeight + 'px' : '';
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cvs.width = Math.round(w * dpr); cvs.height = Math.round(h * dpr);
}
function buildDock() {
  $('build').innerHTML = TORDER.map(k => `<button class="card" id="c-${k}" data-t="${k}" title="${TW[k].name}: ${TW[k].desc}"><kbd>${TW[k].key}</kbd><canvas width="144" height="124"></canvas><b>${TW[k].name}</b><i>${TW[k].lv[0].cost}</i></button>`).join('');
  for (const k of TORDER) iconTower($('c-' + k).querySelector('canvas'), k);
  $('build').onclick = ev => { if (performance.now() < noClickUntil) return; const b = ev.target.closest('.card'); if (b) pickBuild(b.dataset.t); };
  for (const id of ['eagles', 'rangers', 'light']) { const b = $('sp-' + id); iconSpell(b.querySelector('canvas'), id); b.onclick = () => pickSpell(id); }
}
function pickBuild(k) {
  if (S.scene !== 'game' || G.over) return;
  G.ghost = null; if (lastPT !== 'mouse') G.hover = false;
  if (G.mode === 'build' && G.build === k) { G.mode = null; G.build = null; }
  else if (G.gold >= TW[k].lv[0].cost) { G.mode = 'build'; G.build = k; G.sel = null; if (lastPT !== 'mouse' && !S.tipBuild) { S.tipBuild = 1; toastMsg('Tap the map where it should go, or drag the card straight onto the map'); } }
  else toastMsg('Not enough gold for ' + TW[k].name);
  uiDirty = true;
}
function pickSpell(id) {
  if (S.scene !== 'game' || G.over) return;
  if (G.cd[id] > 0) { toastMsg(SPELLS[id].name + ' ready in ' + Math.ceil(G.cd[id]) + 's'); return; }
  if (G.mode === 'spell' && G.spell === id) { G.mode = null; } else { G.mode = 'spell'; G.spell = id; G.build = null; }
  uiDirty = true;
}
function statRows(t) {
  const s = TS(t), n = NS(t), dm = dmgMul(t.type), ty = t.type;
  const f = (v, d = 0) => (Math.round(v * 10 ** d) / 10 ** d).toString();
  const row = (lab, cur, nxt) => `<span>${lab}</span><b>${cur}${nxt != null && nxt !== cur ? ` <em>→ ${nxt}</em>` : ''}</b>`;
  const R = [];
  if (ty === 'archer') { const wk = t.wonder ? 1.25 : 1; R.push(row('Damage', f(s.dmg * dm), n && f(n.dmg * dm)), row('Shots / sec', f(1 / s.rate, 1), n && f(1 / n.rate, 1)), row('Range', Math.round(s.range * wk), n && Math.round(n.range * wk))); if (t.wonder) R.push(row('Targets', 'all in range')); else if (s.multi) R.push(row('Targets', s.multi)); if (s.crit) R.push(row('Crit chance', '25%')); }
  if (ty === 'barracks') { const u = unitStats(t); R.push(row('Soldiers', s.n, n && n.n), row('Health', f(u.hp), n && f(n.hp * (1 + .15 * CU('steel')))), row('Damage', f(u.dmg), n && f(n.dmg * (1 + .1 * CU('steel')))), row('Armour', Math.round(s.armor * 100) + '%', n && Math.round(n.armor * 100) + '%')); if (s.ranged) R.push(row('Bow damage', f(u.ranged))); }
  if (ty === 'catapult') { R.push(row('Damage', f(s.dmg * dm), n && f(n.dmg * dm)), row(s.pierce ? 'Pierces' : 'Blast', s.pierce ? 'all in line' : f(s.splash * (1 + .06 * CU('craft'))), n && f(n.splash * (1 + .06 * CU('craft')))), row('Reload', f(s.rate, 1) + 's', n && f(n.rate, 1) + 's'), row('Range', s.range, n && n.range)); if (s.burn) R.push(row('Burn / sec', f(s.burn * dm))); }
  if (ty === 'wizard') { R.push(row('Magic dmg', f(s.dmg * dm), n && f(n.dmg * dm)), row('Casts / sec', f(1 / s.rate, 2), n && f(1 / n.rate, 2)), row('Range', s.range, n && n.range)); if (s.chain) R.push(row('Chains', s.chain)); if (s.frost) R.push(row('Slow', '50%')); }
  if (ty === 'ent') { R.push(row('Slow', Math.round(s.slow * 100) + '%', n && Math.round(n.slow * 100) + '%'), row('Stomp dmg', f(s.dmg * dm), n && f(n.dmg * dm)), row('Range', s.range, n && n.range)); if (s.root) R.push(row('Roots', s.root + 's')); if (s.hurl) R.push(row('Boulder', f(s.hurl * dm))); }
  if (ty === 'stable') { const m = 1 + .15 * CU('steel'), dd = 1 + .1 * CU('steel'); R.push(row('Riders', s.n, n && n.n), row('Every', s.every + 's', n && n.every + 's'), row('Trample', f(s.dmg * dd), n && f(n.dmg * dd)), row('Health', f(s.hp * m), n && f(n.hp * m))); if (s.knock) R.push(row('Knockback', 'yes')); }
  if (ty === 'farm') { R.push(row('Gold / wave', farmInc(t), n && Math.round(n.inc * (1 + .1 * CU('treasury'))))); if (s.aura) R.push(row('Haste aura', '+20%')); }
  return R.join('');
}
function renderInfo() {
  const el = $('info'), sel = G.sel;
  if (!sel || G.demo) { el.style.display = 'none'; return; }
  el.style.display = 'flex';
  if (!isTw(sel)) { // a foe
    const d = sel.def;
    const c = `<canvas id="ienemy" width="120" height="120" style="width:60px;height:60px"></canvas>`;
    el.innerHTML = `<div class="ipanel" style="flex-direction:row;gap:12px;align-items:center">${c}<div><h3>${d.name}</h3><p>${d.info}</p></div></div>
    <div class="ipanel"><div class="sts"><span>Health</span><b id="ehp">${Math.ceil(sel.hp)} / ${Math.round(sel.maxHp)}</b><span>Armour</span><b>${Math.round(d.armor * 100)}%</b><span>Magic resist</span><b>${Math.round(d.mres * 100)}%</b><span>Speed</span><b>${d.spd}</b><span>Lives taken</span><b>${d.lives}</b>${d.flying ? '<span>Flying</span><b>yes</b>' : ''}</div></div>
<button class="x" id="ix" title="Close (Esc)">✕</button>`;
    iconEnemy($('ienemy'), sel.type);
    $('ix').onclick = () => { G.sel = null; uiDirty = true; };
    return;
  }
  const d = TW[sel.type], s = TS(sel), n = NS(sel), L = sel.br != null ? 4 : sel.lv + 1;
  const name = sel.br != null ? d.br[sel.br].name : d.name;
  let act = '';
  if (n) act += `<button class="btn gold" id="iup" ${G.gold < n.cost ? 'disabled' : ''} title="${sel.br != null ? 'Mastery: +20% power per rank, plus a little range' : ''}">${sel.br != null ? 'Master ★' + ((sel.mr || 0) + 1) : 'Upgrade'} · ${n.cost}g</button>`;
  else if (sel.br == null) act += '';
  else act += `<span style="color:var(--dim);font-size:13.5px;text-align:center">Legendary</span>`;
  if (sel.rally) act += `<button class="btn dark" id="irally">Move rally point</button>`;
  let won = '';
  if (sel.br != null) {
    const w = WONDERS[sel.type], c = wonderCost(), mr = sel.mr || 0;
    if (sel.wonder) won = `<div class="ipanel wonder"><h3>✦ ${w.name}</h3><p>${w.desc}</p></div>`;
    else won = `<div class="ipanel wonder"><h3>✦ Wonder: ${w.name}</h3><p>${w.desc}</p>${hasWonder(sel.type) ? '<p><i>You already have this Wonder.</i></p>' : mr < WONDER_REQ ? `<p><i>Unlocks at Mastery ★${WONDER_REQ} (now ★${mr}).</i></p>` : `<button class="btn gold" id="iwon" ${G.gold < c ? 'disabled' : ''}>Raise Wonder · ${c}g</button>`}<p class="wn">Each Wonder you raise doubles the price of the next.</p></div>`;
  }
  act += `<button class="btn red" id="isell">Sell · +${Math.floor(sel.spent * .7)}g</button>`;
  const brs = (sel.br == null && sel.lv === 2) ? `<div class="brs">${d.br.map((b, i) => `<button class="br" data-b="${i}" ${G.gold < b.cost ? 'disabled' : ''}><b>${b.name}</b><span>${b.desc}</span><i>${b.cost}g</i></button>`).join('')}</div>` : '';
  const tg = ['archer', 'catapult', 'wizard'].includes(sel.type) ? `<div class="tg">${['first', 'last', 'strong', 'close'].map(m => `<button data-m="${m}" class="${sel.mode === m ? 'on' : ''}">${m[0].toUpperCase() + m.slice(1)}</button>`).join('')}</div>` : '';
  el.innerHTML = `<div class="ipanel"><div style="display:flex;gap:10px;align-items:center"><canvas id="itw" width="96" height="96" style="width:48px;height:48px"></canvas><div><h3>${name}${sel.mr ? ' <span style="color:#ffd85a">★' + sel.mr + '</span>' : ''}</h3><div class="pips">${[0, 1, 2, 3].map(i => `<span class="${i < L ? 'on' : ''}"></span>`).join('')}</div></div></div><p>${sel.br != null ? d.br[sel.br].desc + ' Master it again and again for more power.' : d.desc}</p>${tg}</div>
  <div class="ipanel"><div class="sts">${statRows(sel)}</div></div>${won}${brs}<div class="act">${act}</div><button class="x" id="ix" title="Close (Esc)">✕</button>`;
  $('ix').onclick = () => { G.sel = null; G.mode = null; uiDirty = true; };
  iconTower($('itw'), sel.type, sel.lv, sel.br);
  const up = $('iup'); if (up) up.onclick = () => upgrade(sel);
  const wb = $('iwon'); if (wb) wb.onclick = () => raiseWonder(sel);
  $('isell').onclick = () => sell(sel);
  const ra = $('irally'); if (ra) ra.onclick = () => { G.mode = 'rally'; toastMsg('Click the road to set the rally point'); };
  el.querySelectorAll('.br').forEach(b => b.onclick = () => upgrade(sel, +b.dataset.b));
  el.querySelectorAll('.tg button').forEach(b => b.onclick = () => { sel.mode = b.dataset.m; uiDirty = true; });
}
let lastKey = '', lastPv = -1;
function infoKey() {
  const t = G.sel; if (!t) return 'none'; if (!isTw(t)) return 'e' + t.id;
  const n = NS(t), d = TW[t.type];
  return [t.id, t.lv, t.br, t.mr, t.mode, t.wonder, t.br != null && G.gold >= wonderCost(), G.towers.filter(o => o.wonder).length, n && G.gold >= n.cost, t.lv === 2 && t.br == null ? d.br.map(b => G.gold >= b.cost).join() : ''].join('|');
}
function ui(dt) {
  if (!G) return;
  $('gold').textContent = Math.floor(G.gold); $('lives').textContent = G.lives; $('wave').textContent = G.endless ? G.wave + ' ∞' : G.wave + '/' + G.waves.length;
  const key = infoKey(), dirty = uiDirty;
  if (uiDirty || key !== lastKey) { renderInfo(); uiDirty = false; lastKey = key; }
  if (G.sel && !isTw(G.sel)) { const h = $('ehp'); if (h) h.textContent = Math.max(0, Math.ceil(G.sel.hp)) + ' / ' + Math.round(G.sel.maxHp); if (G.sel.dead) { G.sel = null; uiDirty = true; } }
  if (Math.floor(G.gold) !== lastGold || dirty) { lastGold = Math.floor(G.gold); for (const k of TORDER) { const c = $('c-' + k); c.classList.toggle('poor', G.gold < TW[k].lv[0].cost); c.classList.toggle('sel', G.mode === 'build' && G.build === k); } }
  for (const id in SPELLS) { const b = $('sp-' + id), c = Math.max(0, G.cd[id]); b.querySelector('.cd').style.setProperty('--p', c / (SPELLS[id].cd * (1 - .12 * CU('wings')))); b.querySelector('.cs').textContent = c > 0 ? Math.ceil(c) : ''; b.classList.toggle('sel', G.mode === 'spell' && G.spell === id); }
  const nb = $('next'), done = !G.endless && G.wave >= G.waves.length;
  nb.disabled = done || G.demo || G.over;
  $('nextt').textContent = G.wave === 0 ? 'Sound the horn' : done ? 'Last wave' : 'Next wave';
  $('nexts').textContent = G.wave === 0 ? (G.endless ? 'Endless' : 'Wave 1 of ' + G.waves.length) : (!done && G.nextT != null ? 'in ' + Math.ceil(G.nextT) + 's · +' + Math.round(G.nextT * 1.5) + 'g' : done ? (G.enemies.length + G.spawns.length) + ' foes left' : 'marching…');
  if (lastPv !== G.wave + G.mi * 100) {
    lastPv = G.wave + G.mi * 100; const pv = $('nextpv'); pv.innerHTML = '';
    if (!done) { const types = [...new Set(G.waves[G.wave].groups.map(g => g.ty))]; for (const ty of types) { const c = document.createElement('canvas'); c.width = c.height = 44; c.title = EN[ty].name; iconEnemy(c, ty); pv.appendChild(c); } }
  }
}
function toast(ty, elite) {
  const d = EN[ty], el = document.createElement('div'); el.className = 'tst';
  const c = document.createElement('canvas'); c.width = c.height = 80; iconEnemy(c, ty);
  const tx = document.createElement('div'); tx.innerHTML = elite ? `<b>${d.name} returns: ${ELITE[ty].tag}</b><span>${ELITE[ty].info}</span>` : `<b>${d.boss ? 'Beware: ' : 'New foe: '}${d.name}</b><span>${d.info}</span>`;
  el.append(c, tx); pushToast(el, 5200);
}
function toastMsg(s) { const el = document.createElement('div'); el.className = 'tst'; el.innerHTML = `<span></span>`; el.firstChild.textContent = s; pushToast(el, 2200); }
function pushToast(el, ms) { const t = $('toast'); t.appendChild(el); while (t.children.length > 3) t.firstChild.remove(); setTimeout(() => el.remove(), ms); }

/* ================= input ================= */
function toLocal(ev) { const r = cvs.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width * W, (ev.clientY - r.top) / r.height * H]; }
let lastPT = 'mouse';
addEventListener('pointerdown', ev => { lastPT = ev.pointerType || 'mouse'; }, true);
const cssToLocal = px => px * W / cvs.getBoundingClientRect().width; // so touch slop stays finger-sized however small the map is
cvs.addEventListener('pointermove', ev => {
  if (!G) return; const [x, y] = toLocal(ev);
  if (ev.pointerType !== 'mouse' && G.mode === 'build') { if (G.ghost && ev.buttons) setGhost(x, y); return; } // slide a preview around with a finger
  G.mx = x; G.my = y; G.hover = true;
});
cvs.addEventListener('pointerleave', ev => { if (G && ev.pointerType === 'mouse') G.hover = false; });
cvs.addEventListener('contextmenu', ev => { ev.preventDefault(); cancelMode(); });
cvs.addEventListener('pointerdown', ev => {
  initAudio();
  if (!G || G.demo || S.scene !== 'game' || G.over) return;
  if (ev.button === 2) return;
  let [x, y] = toLocal(ev); G.mx = x; G.my = y; G.hover = true;
  const touch = ev.pointerType !== 'mouse', pad = touch ? cssToLocal(14) : 0;
  if (G.mode === 'build') {
    const g = G.ghost;
    if (touch && g && Math.hypot(x - g.x, y - g.y) <= cssToLocal(26)) { buildAtGhost(); return; } // tapping the preview builds it
    const hit = towerAt(x, y); if (hit) { G.mode = null; G.build = null; G.ghost = null; G.sel = hit; uiDirty = true; return; }
    if (touch) { setGhost(x, y); return; } // a tap shows where it would go (nudged to the nearest free spot); ✓ or a second tap builds
    const why = canPlace(G.build, x, y);
    if (why) { toastMsg(why); return; }
    placeTower(G.build, x, y);
    if (G.gold < TW[G.build].lv[0].cost) { G.mode = null; G.build = null; }
    uiDirty = true; return;
  }
  if (G.mode === 'spell') { if (cast(G.spell, x, y)) { G.mode = null; uiDirty = true; } return; }
  if (G.mode === 'rally' && G.sel && G.sel.rally) {
    const t = G.sel, np = nearestOnPath(G.paths, x, y);
    if (np.dist > PATHW && t.type === 'stable') { toastMsg('Riders must rally on the road'); return; }
    if (Math.hypot(x - t.x, y - t.y) > TS(t).range) { toastMsg('Too far from the ' + (t.type === 'stable' ? 'stable' : 'barracks')); return; }
    t.rally = t.type === 'stable' ? { x: np.x, y: np.y } : { x, y };
    if (t.type === 'barracks') { syncUnits(t); for (const u of t.units) if (u.tgt) { if (u.tgt.block === u) u.tgt.block = null; u.tgt = null; } }
    G.mode = null; ring(t.rally.x, t.rally.y, 4, 26, .4, 'rgba(255,255,255,1)', 2); return;
  }
  const t = towerAt(x, y, pad);
  if (t) { G.sel = t; uiDirty = true; return; }
  let best = null, bd = 1e9;
  for (const e of G.enemies) { const h = EH[e.type] || 30, cy = e.def.flying ? e.y - h * .6 : e.y - h * .45, dd = d2(e.x, cy, x, y); if (dd < (e.def.r + 14 + pad) ** 2 && dd < bd) { bd = dd; best = e; } }
  G.sel = best; uiDirty = true;
});
/* ---- easy building on touch: snap to a free spot, confirm button, drag from the bar ---- */
let noClickUntil = 0, drag = null, ghostKey = '';
function snapSpot(type, x, y, R) {
  if (!canPlace(type, x, y)) return { x, y };
  for (let r = 5; r <= R; r += 5) {
    let best = null, bd = 1e9;
    for (let k = 0, n = Math.max(10, Math.round(r / 3)); k < n; k++) {
      const a = k / n * TAU, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (!canPlace(type, px, py)) { const d = Math.abs(py - y) * .9 + Math.abs(px - x); if (d < bd) { bd = d; best = { x: px, y: py }; } }
    }
    if (best) return best;
  }
  return { x, y };
}
function setGhost(x, y) {
  const s = snapSpot(G.build, x, y, Math.max(45, cssToLocal(34)));
  G.ghost = s; G.mx = s.x; G.my = s.y; G.hover = true;
}
function buildAtGhost() {
  const g = G.ghost, k = G.build; if (!g || !k) return false;
  const why = canPlace(k, g.x, g.y); if (why) { toastMsg(why); return false; }
  if (G.gold < TW[k].lv[0].cost) { toastMsg('Not enough gold for ' + TW[k].name); return false; }
  placeTower(k, g.x, g.y); G.ghost = null; if (lastPT !== 'mouse') G.hover = false;
  if (G.gold < TW[k].lv[0].cost) { G.mode = null; G.build = null; }
  uiDirty = true; return true;
}
function ghostUI() { // the ✓ / ✕ buttons that float above a touch preview
  const el = $('gbtn'), g = G && G.ghost;
  if (!g || G.mode !== 'build' || drag || S.scene !== 'game') { if (ghostKey) { el.style.display = 'none'; ghostKey = ''; } return; }
  const cw = cvs.clientWidth, ch = cvs.clientHeight, ok = !canPlace(G.build, g.x, g.y) && G.gold >= TW[G.build].lv[0].cost;
  const key = [g.x, g.y, cw, ok, G.build].join();
  if (key === ghostKey) return; ghostKey = key;
  el.style.display = 'flex';
  el.innerHTML = `<button class="ok"${ok ? '' : ' disabled'}>✓ Build · ${TW[G.build].lv[0].cost}</button><button class="no" aria-label="Cancel">✕</button>`;
  const px = g.x / W * cw, py = g.y / H * ch, top = py - 70 / H * ch - 52;
  el.style.left = clamp(px, 90, cw - 70) + 'px'; el.style.top = (top < 4 ? py + 16 : top) + 'px';
  el.querySelector('.ok').onclick = () => buildAtGhost();
  el.querySelector('.no').onclick = () => { G.ghost = null; G.hover = false; G.mode = null; G.build = null; uiDirty = true; };
}
$('build').addEventListener('pointerdown', ev => {
  const b = ev.target.closest('.card'); if (!b || !G || S.scene !== 'game' || G.over || G.demo) return;
  drag = { k: b.dataset.t, x0: ev.clientX, y0: ev.clientY, on: false, id: ev.pointerId, touch: ev.pointerType !== 'mouse' };
});
addEventListener('pointermove', ev => {
  if (!drag || ev.pointerId !== drag.id) return;
  if (!drag.on) {
    if (Math.hypot(ev.clientX - drag.x0, ev.clientY - drag.y0) < 12) return;
    if (G.gold < TW[drag.k].lv[0].cost) { toastMsg('Not enough gold for ' + TW[drag.k].name); drag = null; return; }
    drag.on = true; G.mode = 'build'; G.build = drag.k; G.sel = null; G.ghost = null; uiDirty = true;
  }
  const r = cvs.getBoundingClientRect(), cx = ev.clientX, cy = ev.clientY - (drag.touch ? 48 : 0); // lift it above the finger
  if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) setGhost((cx - r.left) / r.width * W, (cy - r.top) / r.height * H);
  else { G.ghost = null; G.hover = false; }
});
const endDrag = ev => {
  if (!drag || ev.pointerId !== drag.id) return; const d = drag; drag = null;
  if (!d.on) return;
  noClickUntil = performance.now() + 400;
  if (ev.type === 'pointerup' && G.ghost && buildAtGhost()) { G.mode = null; G.build = null; }
  else { G.ghost = null; G.hover = false; G.mode = null; G.build = null; }
  uiDirty = true;
};
addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);
function towerAt(x, y, p = 0) { let best = null, bd = 1e9; for (const t of G.towers) { if (x > t.x - 26 - p && x < t.x + 26 + p && y > t.y - 60 - p && y < t.y + 14 + p) { const dd = d2(t.x, t.y - 20, x, y); if (dd < bd) { bd = dd; best = t; } } } return best; }
function cancelMode() { if (!G) return; G.ghost = null; if (G.mode) { G.mode = null; G.build = null; } else G.sel = null; uiDirty = true; }
document.addEventListener('keydown', ev => {
  initAudio();
  if (ev.key === 'Escape') { if (S.scene === 'game' && !G.mode && !G.sel && !anyOverlay()) openPause(); else cancelMode(); return; }
  if (S.scene !== 'game' || anyOverlay() || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const k = ev.key.toLowerCase();
  const ti = TORDER.findIndex(t => TW[t].key === k); if (ti >= 0) { pickBuild(TORDER[ti]); return; }
  if (k === ' ') { ev.preventDefault(); $('next').click(); }
  else if (k === 'f') cycleSpeed();
  else if (k === 'p') togglePause();
  else if (k === 'q') pickSpell('eagles'); else if (k === 'w') pickSpell('rangers'); else if (k === 'e') pickSpell('light');
  else if (k === 'u' && isTw(G.sel)) upgrade(G.sel);
  else if (k === 's' && isTw(G.sel)) sell(G.sel);
});
$('next').onclick = () => { initAudio(); if (S.scene === 'game' && !G.over) callWave(); };
function cycleSpeed() { S.speed = S.speed === 1 ? 2 : S.speed === 2 ? 3 : 1; $('spd').textContent = S.speed + '×'; $('spd').classList.toggle('on', S.speed > 1); }
function togglePause() { S.paused = !S.paused; $('pause').classList.toggle('on', S.paused); $('pause').textContent = S.paused ? '▶' : '❚❚'; }
$('spd').onclick = cycleSpeed;
$('pause').onclick = () => { if (S.scene === 'game') togglePause(); };
$('snd').onclick = () => { initAudio(); S.mute = !S.mute; $('snd').classList.toggle('on', S.mute); $('snd').textContent = S.mute ? '✕' : '♪'; };
function isFull() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
$('fs').onclick = async () => {
  const d = document, el = d.documentElement;
  try {
    if (isFull()) await (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else { const rq = el.requestFullscreen || el.webkitRequestFullscreen; if (!rq) throw 0; await rq.call(el, { navigationUI: 'hide' }); }
  } catch (e) { toastMsg('Full screen is blocked in this frame: open the game in its own tab, or press your keyboard\'s full-screen key'); }
};
const fsSync = () => { $('fs').classList.toggle('on', isFull()); $('fs').title = isFull() ? 'Leave full screen' : 'Full screen'; setTimeout(resize, 60); };
if (matchMedia('(pointer:coarse)').matches && !(document.fullscreenEnabled || document.webkitFullscreenEnabled)) $('fs').style.display = 'none'; // iPhones cannot do it at all
document.addEventListener('fullscreenchange', fsSync); document.addEventListener('webkitfullscreenchange', fsSync);
$('menu').onclick = () => { if (S.scene === 'game') openPause(); else show('ovMenu'); };

/* ================= screens ================= */
const OVS = ['ovMenu', 'ovCouncil', 'ovHelp', 'ovEnd', 'ovPause'];
const anyOverlay = () => OVS.some(id => $(id).classList.contains('show'));
let helpReturn = 'ovMenu';
function show(id) { OVS.forEach(o => $(o).classList.toggle('show', o === id)); if (id === 'ovMenu') renderMenu(); if (id === 'ovCouncil') renderCouncil(); }
function hideAll() { OVS.forEach(o => $(o).classList.remove('show')); }
function openPause() { S.pausedBefore = S.paused; S.paused = true; show('ovPause'); }
const THUMBS = {};
function renderMenu() {
  const sb = storedBattle(), cb = $('contB');
  cb.style.display = sb ? '' : 'none';
  if (sb) { cb.textContent = 'Continue: ' + MAPS[sb.mi].name + ' · wave ' + sb.wave + (sb.mode === 2 ? ' (endless)' : '/' + MAPS[sb.mi].nw); cb.onclick = () => { initAudio(); restoreBattle(sb); }; }
  const se = starsEarned(); $('starsTotal').textContent = '★ ' + se + ' / ' + MAPS.length * 6;
  $('maps').innerHTML = MAPS.map((m, i) => {
    const sn = SAVE.stars[i + 'n'] || 0, sh = SAVE.stars[i + 'h'] || 0, st = S.diff ? sh : sn, en = S.diff === 2, best = SAVE.best[i] || 0;
    const badge = en ? `<span class="st"><b class="cz" style="color:#ffe9a8;font-size:15px">${best ? 'Best: wave ' + best : 'No stand yet'}</b></span>` : `<span class="st">${[0, 1, 2].map(k => star(k < st)).join('')}</span>`;
    return `<button class="mcard ${en || mapUnlocked(i) ? '' : 'lock'}" data-i="${i}"><canvas width="320" height="180" id="th${i}"></canvas>${badge}<div><h3>${i + 1}. ${m.name}</h3><p>${m.sub}</p><p style="color:#cfc8ad">${en ? 'Endless waves' : m.nw + ' waves'} · ${m.paths.length > 1 ? 'two roads' : 'one road'}</p></div></button>`;
  }).join('');
  MAPS.forEach((m, i) => {
    const c = $('th' + i), g = c.getContext('2d');
    if (!THUMBS[i]) { const tmp = { paths: m.paths.map(buildPath), riverPts: m.river ? catmull(m.river, 18) : null, decoLights: [], goalBox: GOALBOX[m.theme] }; THUMBS[i] = renderBG(m, tmp); }
    g.drawImage(THUMBS[i], 0, 0, 320, 180);
  });
  $('maps').onclick = ev => { const b = ev.target.closest('.mcard'); if (!b || b.classList.contains('lock')) return; initAudio(); startGame(+b.dataset.i); };
}
function star(on) { return `<svg width="22" height="22" viewBox="0 0 24 24"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.6L12 17.2 6.1 20.4l1.3-6.6L2.5 9.3l6.6-.8z" fill="${on ? '#f2c84b' : '#3a3d33'}" stroke="#141510" stroke-width="1.2"/></svg>`; }
function renderCouncil() {
  const left = starsEarned() - starsSpent(); $('starsLeft').textContent = '★ ' + left + ' to spend';
  $('ups').innerHTML = COUNCIL.map(c => { const r = CU(c.id); return `<div class="up"><h3>${c.name}</h3><p>${c.d}</p><div class="pips">${[0, 1, 2].map(i => `<span class="${i < r ? 'on' : ''}"></span>`).join('')}</div><button class="btn ${r < 3 ? 'gold' : 'dark'}" data-u="${c.id}" ${r >= 3 || left < 1 ? 'disabled' : ''}>${r >= 3 ? 'Mastered' : 'Learn rank ' + (r + 1) + ' · ★1'}</button></div>`; }).join('');
  $('ups').onclick = ev => { const b = ev.target.closest('button[data-u]'); if (!b || b.disabled) return; SAVE.council[b.dataset.u] = CU(b.dataset.u) + 1; persist(); sfx('up'); renderCouncil(); };
}
$('toCouncil').onclick = () => show('ovCouncil');
$('ccBack').onclick = () => show('ovMenu');
$('ccReset').onclick = () => { SAVE.council = {}; persist(); renderCouncil(); };
$('toHelp').onclick = () => { helpReturn = 'ovMenu'; show('ovHelp'); };
$('psHelp').onclick = () => { helpReturn = 'ovPause'; show('ovHelp'); };
$('hpBack').onclick = () => show(helpReturn);
$('diff').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; S.diff = +b.dataset.d; $('diff').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); renderMenu(); };
$('psResume').onclick = () => { hideAll(); S.paused = !!S.pausedBefore; };
$('psRestart').onclick = () => startGame(G.mi, G.modeN);
$('psQuit').onclick = () => toMenu();
$('endRetry').onclick = () => startGame(G.mi, G.modeN);
$('endMenu').onclick = () => toMenu();
$('endNext').onclick = () => startGame(Math.min(MAPS.length - 1, G.mi + 1), G.modeN);

function startGame(mi, mode = S.diff) {
  newGame(mi, mode); const heroic = G.heroic; S.scene = 'game'; S.paused = false; $('pause').textContent = '❚❚'; $('pause').classList.remove('on');
  hideAll(); uiDirty = true; lastGold = -1; lastPv = -1;
  if (!S.tipTurn && matchMedia('(pointer:coarse) and (orientation:portrait)').matches) { S.tipTurn = 1; setTimeout(() => toastMsg('Tip: turn your phone sideways for a much bigger map'), 1200); }
  G.banner = { s: MAPS[mi].name, sub: G.endless ? 'Endless · The waves never stop. Hold as long as you can' : heroic ? 'Heroic · Build your defences, then sound the horn' : 'Build your defences, then sound the horn', t: 0, T: 3.5 };
}
function toMenu() { if (S.scene === 'game' && G && !G.over) storeBattle(); startDemo(); show('ovMenu'); }
function startDemo() {
  newGame(0, false, true); S.scene = 'menu'; S.paused = false; uiDirty = true; lastPv = -1;
  for (const [ty, x, y, lv, br] of [['archer', 960, 200, 2, 0], ['wizard', 700, 500, 2, null], ['barracks', 600, 470, 1, null], ['catapult', 980, 380, 2, null], ['archer', 360, 300, 1, null], ['ent', 560, 250, 0, null], ['stable', 300, 420, 2, null], ['farm', 330, 600, 2, 0]]) {
    if (canPlace(ty, x, y)) { const t = placeTower(ty, x, y); t.lv = lv; t.br = br; if (ty === 'barracks') syncUnits(t); }
  }
  G.parts = []; G.fx = [];
  callWave();
}
function endGame(win) {
  G.over = true; clearBattle();
  if (G.endless) { endEndless(); return; }
  const key = G.mi + (G.heroic ? 'h' : 'n'), frac = G.lives / G.maxLives;
  const stars = win ? (frac >= .9 ? 3 : frac >= .5 ? 2 : 1) : 0;
  const prev = SAVE.stars[key] || 0;
  if (stars > prev) { SAVE.stars[key] = stars; persist(); }
  setTimeout(() => {
    sfx(win ? 'win' : 'lose');
    $('endT').textContent = win ? 'Victory' : 'The line has fallen';
    $('endStars').innerHTML = win ? [0, 1, 2].map(k => star(k < stars).replace('width="22" height="22"', 'width="56" height="56"')).join('') : '';
    $('endP').textContent = win ? (stars > prev ? `You earned ${stars - prev} new star${stars - prev > 1 ? 's' : ''}. Spend them at the Council of Elrond.` : 'The Free Peoples hold. ' + (stars < 3 ? 'Lose fewer lives for more stars.' : 'A flawless defence.')) : `The enemy broke through on wave ${G.wave} of ${G.waves.length}. Upgrades from the Council may turn the tide.`;
    $('endS').innerHTML = `<div>Foes slain<b>${G.kills}</b></div><div>Lives left<b>${G.lives}/${G.maxLives}</b></div><div>Defences<b>${G.towers.length}</b></div><div>Soldiers<b>${G.units.length}</b></div>`;
    $('endNext').style.display = win && G.mi < MAPS.length - 1 ? '' : 'none';
    show('ovEnd');
  }, 1300);
}

function endEndless() {
  const held = Math.max(0, G.wave - 1), prev = SAVE.best[G.mi] || 0, rec = held > prev;
  if (rec) { SAVE.best[G.mi] = held; persist(); }
  setTimeout(() => {
    sfx(rec ? 'win' : 'lose');
    $('endT').textContent = rec ? 'A new record' : 'The line has fallen';
    $('endStars').innerHTML = `<span class="big" style="font-size:clamp(40px,7vw,72px)">Wave ${held}</span>`;
    $('endP').textContent = rec ? (prev ? `You held ${held - prev} wave${held - prev > 1 ? 's' : ''} longer than your old best of ${prev} on ${G.m.name}.` : `Your first endless stand on ${G.m.name}. Now beat it.`) : `You held ${held} wave${held === 1 ? '' : 's'}. Your best here is ${prev}.`;
    $('endS').innerHTML = `<div>Foes slain<b>${G.kills}</b></div><div>Defences<b>${G.towers.length}</b></div><div>Soldiers<b>${G.units.length}</b></div><div>Gold left<b>${Math.floor(G.gold)}</b></div>`;
    $('endNext').style.display = 'none';
    show('ovEnd');
  }, 1300);
}

/* ================= main loop ================= */
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
  if (G) {
    const run = S.scene === 'menu' || (!S.paused && !anyOverlay()) || (G.over && !anyOverlay());
    try { if (run) { const n = S.scene === 'game' ? S.speed : 1; for (let i = 0; i < n; i++) update(dt); } } catch (e) { oops(e); }
    try { render(); } catch (e) { oops(e); try { ctx.restore(); } catch (_) { } }
    try { ui(dt); ghostUI(); } catch (e) { oops(e); }
    saveT -= dt; if (saveT <= 0) { saveT = 3; storeBattle(); }
  }
  requestAnimationFrame(frame);
}
let oopsN = 0, saveT = 3;
function oops(e) { if (oopsN++ < 5) console.error(e); }

/* ================= battle save / resume ================= */
const BKEY = 'middle-earth-td-battle-v1';
function snapBattle() {
  if (!G || G.demo || G.over || S.scene !== 'game') return null;
  return {
    mi: G.mi, h: G.heroic, mode: G.modeN, gold: G.gold, lives: G.lives, max: G.maxLives, wave: G.wave, nextT: G.nextT, kills: G.kills, built: G.built, cd: { ...G.cd }, seen: { ...G.seen },
    towers: G.towers.map(t => ({ type: t.type, x: t.x, y: t.y, lv: t.lv, br: t.br, mr: t.mr || 0, wonder: t.wonder ? 1 : 0, spent: t.spent, mode: t.mode, rally: t.rally || null })),
    enemies: G.enemies.filter(e => !e.dead).map(e => ({ ty: e.type, pi: e.pi, d: e.d, hp: e.hp, max: e.maxHp, off: e.off, sm: e.sm, el: e.elite || 0 })),
    spawns: G.spawns.map(q => ({ at: q.at - G.time, ty: q.ty, pi: q.pi, hp: q.hp, sm: q.sm, el: q.el || 0 })),
    lastHm: G.lastHm || 1,
  };
}
function storeBattle() { if (!G || G.demo || S.scene !== 'game') return; try { const b = snapBattle(); if (b) localStorage.setItem(BKEY, JSON.stringify(b)); } catch (e) { } }
function clearBattle() { try { localStorage.removeItem(BKEY); } catch (e) { } }
function storedBattle() { try { const b = JSON.parse(localStorage.getItem(BKEY) || 'null'); return b && MAPS[b.mi] && Array.isArray(b.towers) ? b : null; } catch (e) { return null; } }
function restoreBattle(b) {
  newGame(b.mi, b.mode != null ? b.mode : (b.h ? 1 : 0)); S.scene = 'game'; S.paused = false; $('pause').textContent = '❚❚'; $('pause').classList.remove('on');
  Object.assign(G, { gold: b.gold, lives: b.lives, maxLives: b.max, wave: b.wave, nextT: b.nextT, kills: b.kills || 0, built: b.built || 0, seen: b.seen || {} });
  Object.assign(G.cd, b.cd || {}); ensureWaves(); G.lastHm = b.lastHm || 1;
  for (const o of b.towers) {
    if (!TW[o.type]) continue;
    const t = { id: ++G.uid, type: o.type, x: o.x, y: o.y, lv: o.lv, br: o.br, spent: o.spent, cd: .3, cd2: 1, ang: -.6, fire: 0, mode: o.mode || 'first', units: [], haste: 1, t: rnd(10) };
    if (o.rally) t.rally = o.rally;
    t.mr = o.mr || 0; t.wonder = o.wonder ? 1 : 0;
    G.towers.push(t); if (t.type === 'barracks') { syncUnits(t); for (const u of t.units) { u.x = u.hx; u.y = u.hy; } }
  }
  recalcAuras();
  for (const o of b.enemies || []) {
    if (!EN[o.ty] || !G.paths[o.pi]) continue;
    spawnEnemy(o.ty, o.pi, 1, o.sm, o.el); const e = G.enemies[G.enemies.length - 1];
    const q = posAt(G.paths[o.pi], o.d); Object.assign(e, { d: o.d, hp: o.hp, maxHp: o.max, off: o.off, sm: o.sm || 1, x: q.x - Math.sin(q.a) * o.off, y: q.y + Math.cos(q.a) * o.off });
  }
  G.spawns = (b.spawns || []).filter(q => EN[q.ty]).map(q => ({ ...q }));
  hideAll(); uiDirty = true; lastGold = -1; lastPv = -1;
  G.banner = { s: MAPS[b.mi].name, sub: 'Battle resumed at wave ' + b.wave, t: 0, T: 2.5 };
}
function boot(data) {
  loadSave(data);
  try { window.claude?.hot?.snapshot?.(() => ({ save: SAVE, battle: snapBattle() })); } catch (e) { }
  buildDock(); resize();
  if (data && data.battle && data.battle.towers) restoreBattle(data.battle);
  else { startDemo(); show('ovMenu'); }
  addEventListener('pagehide', storeBattle); document.addEventListener('visibilitychange', storeBattle);
  new ResizeObserver(resize).observe($('stage'));
  window.__td = { get G() { return G; }, S, startGame, placeTower, upgrade, callWave, cast, canPlace, update, TW, EN, MAPS, SAVE: () => SAVE, persist, nearestOnPath, snapBattle, restoreBattle };
  requestAnimationFrame(frame);
}
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data ?? {});
}
</script>
</body>
</html>
