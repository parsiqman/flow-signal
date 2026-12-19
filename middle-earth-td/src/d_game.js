
/* ================= state ================= */
const GOALBOX = { shire: [0, 420, 140, 560], rohan: [1130, 0, 1280, 250], moria: [0, 560, 130, 720], pelennor: [0, 0, 132, 720] };
const EH = { spider: 16, harad: 32, gothmog: 64, shelob: 46, drake: 124, goblin: 26, orc: 32, uruk: 40, shaman: 32, warg: 32, crow: 42, troll: 66, nazgul: 74, witch: 104, mumak: 112, balrog: 122 };
const cvs = $('cv'), ctx = cvs.getContext('2d');
const S = { speed: 1, paused: false, mute: false, diff: 0, scene: 'menu' };
let G = null;

function newGame(mi, mode, demo) {
  const m = MAPS[mi], heroic = mode === 1 || mode === true, endless = mode === 2;
  G = {
    mi, m, heroic, endless, modeN: endless ? 2 : heroic ? 1 : 0, demo: !!demo, paths: m.paths.map(buildPath), riverPts: m.river ? catmull(m.river, 18) : null,
    gold: m.gold + 50 * CU('lembas'), lives: (heroic ? 10 : 20) + 3 * CU('hope'), wave: 0, waves: endless ? [] : genWaves(m), spawns: [],
    enemies: [], towers: [], units: [], riders: [], pend: [], shots: [], parts: [], texts: [], fx: [],
    cd: { eagles: 0, rangers: 0, light: 0 }, time: 0, nextT: null, uid: 0, seen: {}, kills: 0, built: 0,
    sel: null, build: null, mode: null, over: false, decoLights: [], amb: [], banner: null, mx: -99, my: -99, hover: false,
    clouds: Array.from({ length: 5 }, (_, i) => ({ x: rnd(W), y: rnd(H), s: rnd(.8, 1.5), v: rnd(6, 12) })),
  };
  G.maxLives = G.lives;
  G.goalBox = GOALBOX[m.theme];
  G.bg = renderBG(m, G);
  ensureWaves();
  return G;
}
function ensureWaves() { if (G.endless) while (G.waves.length < G.wave + 2) G.waves.push(endlessWave(G.m, G.waves.length + 1)); }

/* ================= stats ================= */
// Mastery: after a legendary upgrade, endless ranks of +20% power (and a little range, blast and slow)
function mastered(b, r) {
  if (!r) return b; const k = 1 + .2 * r, o = { ...b };
  for (const f of ['dmg', 'hurl', 'burn', 'ranged', 'hp', 'inc']) if (o[f]) o[f] *= k;
  for (const f of ['range', 'hrange']) if (o[f]) o[f] = Math.round(o[f] * (1 + Math.min(.3, .03 * r)));
  if (o.splash) o.splash *= 1 + Math.min(.3, .03 * r);
  if (o.slow) o.slow = Math.min(.6, o.slow + .02 * r);
  return o;
}
const masterCost = t => Math.round(TW[t.type].br[t.br].cost * .6 * Math.pow(1.45, t.mr || 0) / 5) * 5;
const TS = t => { const d = TW[t.type]; if (t.br == null) return d.lv[t.lv]; const r = t.mr || 0; if (!t._ms || t._ms.r !== r || t._ms.b !== t.br) t._ms = { r, b: t.br, s: mastered(d.br[t.br], r) }; return t._ms.s; };
const NS = t => { const d = TW[t.type]; if (t.br == null) return t.lv < 2 ? d.lv[t.lv + 1] : null; return { ...mastered(d.br[t.br], (t.mr || 0) + 1), cost: masterCost(t) }; };
function dmgMul(type) {
  if (type === 'archer') return 1 + .12 * CU('bow');
  if (type === 'catapult') return 1 + .12 * CU('craft');
  if (type === 'wizard' || type === 'ent') return 1 + .12 * CU('istari');
  return 1;
}
const spellMul = () => 1 + .15 * CU('wings');
const farmInc = t => Math.round(TS(t).inc * (1 + .1 * CU('treasury')));

/* ================= sound ================= */
let AC = null, master = null, NOISE = null;
const lastS = {};
function initAudio() {
  if (AC) return;
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = .32; master.connect(AC.destination);
    NOISE = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = NOISE.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { AC = null; }
}
function tone(type, f0, f1, dur, vol, delay = 0, filt) {
  const t0 = AC.currentTime + delay, o = AC.createOscillator(), gn = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  gn.gain.setValueAtTime(0, t0); gn.gain.linearRampToValueAtTime(vol, t0 + Math.min(.02, dur / 4)); gn.gain.exponentialRampToValueAtTime(.001, t0 + dur);
  let n = o; if (filt) { const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filt; o.connect(f); n = f; }
  n.connect(gn); gn.connect(master); o.start(t0); o.stop(t0 + dur + .05);
}
function noise(dur, vol, ftype, freq, delay = 0) {
  const t0 = AC.currentTime + delay, s = AC.createBufferSource(), f = AC.createBiquadFilter(), gn = AC.createGain();
  s.buffer = NOISE; f.type = ftype; f.frequency.value = freq; gn.gain.setValueAtTime(vol, t0); gn.gain.exponentialRampToValueAtTime(.001, t0 + dur);
  s.connect(f); f.connect(gn); gn.connect(master); s.start(t0, Math.random() * .5); s.stop(t0 + dur + .05);
}
const GAP = { bow: .07, hit: .05, clash: .08, boom: .12, coin: .06, zap: .1, magic: .08 };
function sfx(n) {
  if (S.mute || !AC || (G && G.demo)) return;
  const now = AC.currentTime; if (lastS[n] && now - lastS[n] < (GAP[n] || .05)) return; lastS[n] = now;
  switch (n) {
    case 'bow': noise(.05, .12, 'bandpass', 2600); tone('triangle', 520, 260, .08, .05); break;
    case 'boom': noise(.45, .45, 'lowpass', 420); tone('sine', 110, 38, .35, .35); break;
    case 'thud': tone('sine', 160, 60, .12, .2); noise(.08, .1, 'lowpass', 900); break;
    case 'zap': tone('sawtooth', 1400, 180, .18, .06); noise(.12, .08, 'highpass', 3000); break;
    case 'magic': tone('sine', 620, 1250, .16, .07); tone('triangle', 930, 1800, .12, .03, .02); break;
    case 'frost': tone('sine', 1800, 900, .25, .05); noise(.2, .05, 'highpass', 5000); break;
    case 'coin': tone('sine', 1320, 1320, .05, .04); tone('sine', 1760, 1760, .09, .04, .05); break;
    case 'build': noise(.14, .25, 'lowpass', 700); tone('square', 140, 90, .1, .05); break;
    case 'up': [523, 659, 784].forEach((f, i) => tone('triangle', f, f, .18, .06, i * .07)); break;
    case 'sell': [784, 523].forEach((f, i) => tone('triangle', f, f, .15, .05, i * .08)); break;
    case 'horn': tone('sawtooth', 146, 146, 1.1, .12, 0, 700); tone('sawtooth', 220, 218, 1.1, .08, .05, 800); break;
    case 'hurt': tone('sine', 220, 70, .4, .22); break;
    case 'clash': noise(.04, .06, 'highpass', 3500); tone('square', 1900, 1500, .03, .015); break;
    case 'stomp': tone('sine', 75, 32, .3, .4); noise(.2, .15, 'lowpass', 300); break;
    case 'eagle': tone('sawtooth', 1500, 800, .5, .05, 0, 2500); tone('sawtooth', 1700, 1000, .4, .04, .35, 2500); break;
    case 'light': [880, 1109, 1319, 1760].forEach((f, i) => tone('sine', f, f, .7, .05, i * .05)); break;
    case 'gallop': for (let i = 0; i < 4; i++) noise(.05, .12, 'lowpass', 500, i * .11); break;
    case 'win': [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, .5, .08, i * .16)); break;
    case 'lose': [392, 330, 262, 196].forEach((f, i) => tone('sawtooth', f, f * .98, .6, .05, i * .22, 900)); break;
    case 'roar': tone('sawtooth', 90, 45, 1.2, .2, 0, 500); noise(1, .2, 'lowpass', 400); break;
  }
}

/* ================= effects ================= */
function part(x, y, o) { if (G.parts.length > 700) return; G.parts.push({ x, y, vx: 0, vy: 0, t: 0, T: .6, s: 2, col: '#fff', g: 0, ...o }); }
function burst(x, y, n, col, sp = 80, o = {}) { for (let i = 0; i < n; i++) { const a = rnd(TAU), v = rnd(sp * .3, sp); part(x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * .6, T: rnd(.3, .7), s: rnd(1.5, 3.2), col, ...o }); } }
function txt(x, y, s, col, big) { G.texts.push({ x, y, s, col, t: 0, T: big ? 1.6 : 1, big }); }
function ring(x, y, r0, r1, T, col, w = 3) { G.fx.push({ k: 'ring', x, y, r0, r1, t: 0, T, col, w }); }

/* ================= combat ================= */
function hurt(e, amt, type) {
  if (e.dead) return 0;
  let a = amt;
  if (type === 'phys') a *= 1 - (e.armor != null ? e.armor : e.def.armor); else if (type === 'magic') a *= 1 - e.def.mres;
  e.hp -= a; e.flash = .08;
  if (e.hp <= 0) kill(e);
  return a;
}
function kill(e) {
  e.dead = true;
  if (!G.demo) {
    const b = Math.round(e.def.bounty * 1.3 * (1 + .08 * CU('treasury')) * (G.endless ? 1 + (G.wave - 1) * .03 : 1));
    G.gold += b; G.kills++; txt(e.x, e.y - (EH[e.type] || 30) * .7, '+' + b, '#ffd85a');
    sfx('coin');
  }
  G.fx.push({ k: 'corpse', e: { ...e }, t: 0, T: e.def.boss ? 1.6 : .6 });
  burst(e.x, e.y - (e.def.flying ? 30 : 8), e.def.boss ? 40 : 8, e.type === 'balrog' ? '#ff7a22' : '#3b3328', e.def.boss ? 160 : 60, { g: 160 });
  if (e.def.boss) { ring(e.x, e.y, 10, 160, .8, 'rgba(255,220,160,1)', 5); sfx('boom'); }
}
function spawnEnemy(ty, pi, hpMul, sm, el) {
  const def = EN[ty], p = G.paths[pi], q = posAt(p, 0);
  const e = { id: ++G.uid, type: ty, def, pi, d: 0, off: def.boss ? 0 : rnd(-12, 12), x: q.x, y: q.y, hp: def.hp * hpMul, maxHp: def.hp * hpMul, face: Math.cos(q.a) < 0 ? -1 : 1, slow: 0, slowT: 0, stun: 0, burn: 0, burnT: 0, flash: 0, block: null, atk: rnd(.5, 1), t: rnd(10), swing: 0, dead: false, sm: sm || 1, elite: el || 0 };
  if (e.elite && ty === 'mumak') e.armor = def.armor + .2;
  if (e.elite && ty === 'balrog') e.immune = 1;
  G.enemies.push(e);
  if (e.elite && !G.seen[ty + '*'] && !G.demo) { G.seen[ty + '*'] = 1; G.seen[ty] = 1; toast(ty, true); G.banner = { s: def.name + ' returns', sub: ELITE[ty].tag, t: 0, T: 3 }; sfx(ty === 'balrog' ? 'roar' : 'horn'); }
  if (!G.seen[ty] && !G.demo) { G.seen[ty] = 1; toast(ty); if (def.boss) { G.banner = { s: def.name, sub: 'has entered the field', t: 0, T: 3 }; sfx(ty === 'balrog' ? 'roar' : 'horn'); } }
}
function hurtUnit(u, amt) {
  if (u.dead) return;
  u.hp -= amt * (1 - u.armor); u.flash = .08;
  if (u.hp <= 0) {
    u.dead = true; u.resp = u.tw ? TS(u.tw).resp : 0; u.tgt = null;
    for (const e of G.enemies) if (e.block === u) e.block = null;
    burst(u.x, u.y - 10, 8, '#9aa0a8', 60, { g: 120 });
    if (!u.tw) u.gone = true;
  }
}

function targets(t, range, air, ground, n, mode) {
  const L = [];
  for (const e of G.enemies) {
    if (e.dead) continue;
    if (e.def.flying ? !air : !ground) continue;
    const ey = e.def.flying ? e.y - 20 : e.y;
    if (d2(t.x, t.y - 10, e.x, ey) <= range * range) L.push(e);
  }
  const rem = e => G.paths[e.pi].len - e.d;
  mode = mode || 'first';
  if (mode === 'first') L.sort((a, b) => rem(a) - rem(b));
  else if (mode === 'last') L.sort((a, b) => rem(b) - rem(a));
  else if (mode === 'strong') L.sort((a, b) => b.hp - a.hp);
  else L.sort((a, b) => d2(t.x, t.y, a.x, a.y) - d2(t.x, t.y, b.x, b.y));
  return L.slice(0, n || 1);
}
function aimY(e) { return e.y - (e.def.flying ? (EH[e.type] || 40) * .55 : (EH[e.type] || 30) * .45); }
function predict(e, T) {
  const p = G.paths[e.pi], sp = e.block || e.stun > 0 ? 0 : e.def.spd * (e.sm || 1) * (1 - e.slow);
  const q = posAt(p, e.d + sp * T); return { x: q.x - Math.sin(q.a) * e.off, y: q.y + Math.cos(q.a) * e.off };
}

/* ================= units (soldiers) ================= */
function unitStats(tw) { const s = TS(tw), m = 1 + .15 * CU('steel'), dm = 1 + .1 * CU('steel'); return { hp: s.hp * m, dmg: s.dmg * dm, rate: s.rate, armor: s.armor, ranged: s.ranged ? s.ranged * (1 + .12 * CU('bow')) : 0 }; }
function homes(cx, cy, n) { const out = []; for (let i = 0; i < n; i++) { const a = i / n * TAU + .4; out.push(n === 1 ? [cx, cy] : [cx + Math.cos(a) * 15, cy + Math.sin(a) * 9]); } return out; }
function syncUnits(tw) {
  const s = TS(tw), us = unitStats(tw), look = tw.br === 0 ? 'guard' : tw.br === 1 ? 'ranger' : 'gondor';
  while (tw.units.length < s.n) { const u = { tw, x: tw.x, y: tw.y, hx: 0, hy: 0, hp: us.hp, max: us.hp, cd: 0, tgt: null, dead: false, resp: 0, face: 1, t: rnd(5), swing: 0, flash: 0, scd: 0 }; tw.units.push(u); G.units.push(u); }
  const hs = homes(tw.rally.x, tw.rally.y, tw.units.length);
  tw.units.forEach((u, i) => { Object.assign(u, { max: us.hp, hp: u.dead ? u.hp : us.hp, dmg: us.dmg, rate: us.rate, armor: us.armor, ranged: us.ranged, look, hx: hs[i][0], hy: hs[i][1] }); });
}
function updateUnits(dt) {
  for (const u of G.units) {
    u.t += dt; if (u.flash > 0) u.flash -= dt; if (u.swing > 0) u.swing -= dt;
    if (u.life != null) { u.life -= dt; if (u.life <= 0) { u.gone = true; for (const e of G.enemies) if (e.block === u) e.block = null; burst(u.x, u.y - 8, 6, '#ccd', 40); continue; } }
    if (u.dead) {
      if (u.gone) continue;
      u.resp -= dt; if (u.resp <= 0) { u.dead = false; u.web = 0; u.hp = u.max; u.x = u.tw.x; u.y = u.tw.y + 4; }
      continue;
    }
    if (u.web > 0) { u.web -= dt; u.moving = false; continue; }
    if (u.hp < u.max && !u.tgt) u.hp = Math.min(u.max, u.hp + u.max * .04 * dt);
    const er = 62;
    if (u.tgt && (u.tgt.dead || d2(u.tgt.x, u.tgt.y, u.hx, u.hy) > (er + 30) ** 2)) { if (u.tgt.block === u) u.tgt.block = null; u.tgt = null; }
    if (!u.tgt) {
      let best = null, bd = 1e9, any = null, ad = 1e9;
      for (const e of G.enemies) {
        if (e.dead || e.def.flying || e.def.boss) continue;
        const dh = d2(e.x, e.y, u.hx, u.hy); if (dh > er * er) continue;
        const dd = d2(e.x, e.y, u.x, u.y);
        if (!e.block && dd < bd) { bd = dd; best = e; }
        if (dd < ad) { ad = dd; any = e; }
      }
      u.tgt = best || any;
    }
    const mv = (tx, ty, sp) => { const dx = tx - u.x, dy = ty - u.y, L = Math.hypot(dx, dy); if (L < 1) return true; const k = Math.min(L, sp * dt) / L; u.x += dx * k; u.y += dy * k; if (Math.abs(dx) > 1) u.face = dx < 0 ? -1 : 1; u.moving = true; return false; };
    u.moving = false;
    if (u.tgt) {
      const e = u.tgt, reach = e.def.r + 8, dd = Math.hypot(e.x - u.x, e.y - u.y);
      if (dd > reach) {
        const ox = (u.x < e.x ? -1 : 1) * reach * .8;
        mv(e.x + ox, e.y, 78);
      } else {
        if (!e.block || e.block.dead) e.block = u;
        u.face = e.x < u.x ? -1 : 1;
        u.cd -= dt;
        if (u.cd <= 0) { u.cd = u.rate; u.swing = .3; hurt(e, u.dmg, 'phys'); sfx('clash'); part(lerp(u.x, e.x, .6), e.y - 12, { vx: rnd(-40, 40), vy: rnd(-60, -20), T: .2, s: 1.6, col: '#fff6c0' }); }
      }
    } else mv(u.hx, u.hy, 70);
    if (u.ranged && (!u.tgt || Math.hypot(u.tgt.x - u.x, u.tgt.y - u.y) > u.tgt.def.r + 10)) {
      u.scd -= dt;
      if (u.scd <= 0) {
        const L = targets({ x: u.x, y: u.y + 10 }, 150, true, true, 1, 'first');
        if (L.length) { u.scd = 1.1; const e = L[0]; u.face = e.x < u.x ? -1 : 1; G.shots.push({ k: 'arrow', x: u.x, y: u.y - 16, tg: e, lx: e.x, ly: aimY(e), spd: 560, dmg: u.ranged, dt: 'phys' }); sfx('bow'); }
      }
    }
  }
  if (G.units.some(u => u.gone)) G.units = G.units.filter(u => !u.gone);
}

/* ================= riders ================= */
function spawnRider(tw, k) {
  const s = TS(tw), np = nearestOnPath(G.paths, tw.rally.x, tw.rally.y), m = 1 + .15 * CU('steel');
  G.riders.push({ tw, pi: np.pi, d: np.d, x: tw.x, y: tw.y, hp: s.hp * m, max: s.hp * m, dmg: s.dmg * (1 + .1 * CU('steel')), knock: s.knock || 0, hit: new Set(), t: rnd(3), col: ['#6b4a2a', '#8a6038', '#4a3424', '#d8d0c0'][(k + tw.id) % 4], off: (k % 2 ? 1 : -1) * (6 + (k >> 1) * 4), face: 1, enter: .35 });
  sfx('gallop');
}
function updateRiders(dt) {
  for (const r of G.riders) {
    r.t += dt;
    const p = G.paths[r.pi];
    if (r.web > 0) { r.web -= dt; continue; }
    if (r.enter > 0) { r.enter -= dt; const q = posAt(p, r.d); r.x = lerp(r.x, q.x, .25); r.y = lerp(r.y, q.y, .25); continue; }
    r.d -= 150 * dt;
    const q = posAt(p, r.d), tx = q.x - Math.sin(q.a) * r.off, ty = q.y + Math.cos(q.a) * r.off;
    r.face = tx < r.x ? -1 : 1; r.x = tx; r.y = ty;
    if (Math.random() < .3) part(r.x - r.face * 10, r.y, { vx: -r.face * 20, vy: -10, T: .5, s: rnd(2, 4), col: 'rgba(170,150,110,.6)' });
    for (const e of G.enemies) {
      if (e.dead || e.def.flying || r.hit.has(e.id)) continue;
      if (d2(e.x, e.y, r.x, r.y) < (e.def.r + 13) ** 2) {
        r.hit.add(e.id); hurt(e, r.dmg, 'phys'); sfx('clash');
        burst(e.x, e.y - 10, 5, '#fff2c0', 70);
        r.hp -= e.def.boss ? r.hp : e.def.dmg * 1.6 + 6;
        if (r.knock && !e.def.boss) { e.d = Math.max(0, e.d - r.knock); e.stun = Math.max(e.stun, .3); }
        if (r.hp <= 0) break;
      }
    }
    if (r.hp <= 0 || r.d <= 0) { r.gone = true; burst(r.x, r.y - 12, 10, '#a08a6a', 60, { g: 100 }); }
  }
  if (G.riders.some(r => r.gone)) G.riders = G.riders.filter(r => !r.gone);
}

/* ================= defences ================= */
function canPlace(type, x, y) {
  if (x < 20 || x > W - 20 || y < 30 || y > H - 12) return 'Too close to the edge';
  const gb = G.goalBox; if (x > gb[0] - 16 && x < gb[2] + 16 && y > gb[1] - 10 && y < gb[3] + 20) return 'Too close to the stronghold';
  const np = nearestOnPath(G.paths, x, y);
  if (np.dist < PATHW / 2 + 17) return 'Cannot build on the road';
  if (G.riverPts) for (const q of G.riverPts) if (d2(q.x, q.y, x, y) < 48 * 48) return 'Cannot build in the river';
  for (const o of G.obst) if (d2(o.x, o.y, x, y) < (o.r + 15) ** 2) return 'Something is in the way';
  for (const t of G.towers) if (d2(t.x, t.y, x, y) < 42 * 42) return 'Too close to another defence';
  if ((type === 'barracks' || type === 'stable') && np.dist > TW[type].lv[0].range - 20) return 'Must be near the road';
  return null;
}
function placeTower(type, x, y) {
  const d = TW[type], cost = d.lv[0].cost;
  const t = { id: ++G.uid, type, x, y, lv: 0, br: null, spent: cost, cd: .3, cd2: 1, ang: -.6, fire: 0, mode: 'first', units: [], haste: 1, t: rnd(10) };
  if (type === 'barracks' || type === 'stable') { const np = nearestOnPath(G.paths, x, y); t.rally = { x: np.x, y: np.y }; }
  G.towers.push(t); G.gold -= G.demo ? 0 : cost; G.built++;
  if (type === 'barracks') syncUnits(t);
  burst(x, y, 14, 'rgba(160,140,100,.8)', 70); ring(x, y, 6, 34, .4, 'rgba(255,240,200,1)', 2);
  sfx('build'); recalcAuras();
  return t;
}
function upgrade(t, b) {
  const d = TW[t.type]; let cost;
  if (b != null) { if (t.lv < 2 || t.br != null) return; cost = d.br[b].cost; if (G.gold < cost) return; t.br = b; }
  else { const n = NS(t); if (!n) return; cost = n.cost; if (G.gold < cost) return; if (t.br != null) t.mr = (t.mr || 0) + 1; else t.lv++; }
  if (t.br != null && t.mr === WONDER_REQ && !hasWonder(t.type) && !G.demo) toastMsg('A Wonder can now be raised from this ' + TW[t.type].name + ': ' + WONDERS[t.type].name);
  G.gold -= cost; t.spent += cost;
  if (t.type === 'barracks') syncUnits(t);
  ring(t.x, t.y - 10, 8, 46, .6, 'rgba(255,215,110,1)', 3);
  for (let i = 0; i < 18; i++) part(t.x + rnd(-20, 20), t.y - rnd(0, 50), { vy: -rnd(20, 60), T: rnd(.5, 1), s: rnd(1.5, 3), col: 'rgba(255,225,140,1)', glow: 1 });
  sfx('up'); recalcAuras(); uiDirty = true;
}
/* ================= wonders ================= */
const wonderCost = () => WONDER_BASE * 2 ** G.towers.filter(t => t.wonder).length;
const hasWonder = ty => G.towers.some(t => t.wonder && t.type === ty);
function raiseWonder(t) {
  const c = wonderCost();
  if (t.wonder || t.br == null || (t.mr || 0) < WONDER_REQ || hasWonder(t.type) || G.gold < c) return;
  G.gold -= c; t.spent += c; t.wonder = 1; t.wt = 1.5;
  const w = WONDERS[t.type];
  G.banner = { s: w.name, sub: 'A Wonder of Middle-earth is raised', t: 0, T: 3 };
  for (let i = 0; i < 3; i++) ring(t.x, t.y - 10, 10, 90 + i * 40, .6 + i * .25, 'rgba(255,220,120,1)', 4);
  for (let i = 0; i < 60; i++) part(t.x + rnd(-30, 30), t.y - rnd(0, 80), { vy: -rnd(30, 110), vx: rnd(-30, 30), T: rnd(.7, 1.6), s: rnd(2, 4), col: 'rgba(255,225,140,1)', glow: 1 });
  sfx('win'); uiDirty = true;
}
function wonderTick(t, s, dm, dt) {
  if (t.type === 'archer' || t.type === 'farm') return;
  t.wt = (t.wt || 0) - dt * (t.haste || 1); if (t.wt > 0) return;
  const live = G.enemies.filter(e => !e.dead);
  if (!live.length) { t.wt = .5; return; }
  if (t.type === 'barracks') {
    t.wt = 20; G.sweeps = G.sweeps || [];
    G.paths.forEach((p, pi) => G.sweeps.push({ pi, d: p.len + 30, hit: new Set(), t: 0 }));
    txt(t.x, t.y - 80, 'The Dead are summoned!', '#b8ffd0', true); sfx('horn');
  } else if (t.type === 'catapult') {
    let best = null; const v = e => (e.def.boss ? 1e12 : 0) + e.hp;
    for (const e of live) if (!best || v(e) > v(best)) best = e;
    t.wt = 5; t.fire = 1;
    hurt(best, best.def.boss ? best.maxHp * .07 : best.hp + 1, 'true');
    G.fx.push({ k: 'beam', x1: t.x, y1: t.y - 44, x2: best.x, y2: aimY(best), t: 0, T: .5 });
    burst(best.x, aimY(best), 14, 'rgba(255,210,120,1)', 110, { glow: 1 }); sfx('thud');
  } else if (t.type === 'wizard') {
    const R = 330, hit = live.filter(e => d2(e.x, e.y, t.x, t.y) < R * R);
    if (!hit.length) { t.wt = .5; return; }
    t.wt = 10; t.fire = 1;
    for (const e of hit) { hurt(e, s.dmg * dm * 10 * (e.type === 'balrog' ? 3 : 1), 'magic'); if (!e.immune) e.stun = Math.max(e.stun, e.def.boss ? .6 : 2); }
    G.fx.push({ k: 'light', x: t.x, y: t.y - 50, t: 0, T: 1.3, r: R }); G.shake = Math.max(G.shake, .3); sfx('light');
  } else if (t.type === 'ent') {
    const R = Math.max(230, s.range * 1.8), hit = live.filter(e => !e.def.flying && d2(e.x, e.y, t.x, t.y) < R * R);
    if (!hit.length) { t.wt = .5; return; }
    t.wt = 18; t.fire = 1;
    for (const e of hit) {
      e.d = Math.max(0, e.d - (e.def.boss ? 30 : 140)); if (e.block) e.block = null;
      hurt(e, e.maxHp * (e.def.boss ? .02 : .15), 'phys'); e.slow = Math.max(e.slow, .5); e.slowT = 2;
      burst(e.x, e.y - 6, 6, 'rgba(120,180,240,1)', 90);
    }
    for (let i = 0; i < 3; i++) ring(t.x, t.y, 20, R * (.6 + i * .2), .8 + i * .2, 'rgba(110,170,235,1)', 5);
    sfx('frost');
  } else if (t.type === 'stable') {
    if (!live.some(e => !e.def.flying)) { t.wt = .5; return; }
    t.wt = 25; t.fire = 1;
    for (let k = 0; k < 24; k++) G.pend.push({ at: G.time + k * .16, tw: t, k: k % 8 });
    txt(t.x, t.y - 80, 'Forth, Eorlingas!', '#ffe9a8', true); sfx('horn');
  }
}
function updateSweeps(dt) {
  if (!G.sweeps || !G.sweeps.length) return;
  for (const s of G.sweeps) {
    s.t += dt; s.d -= 300 * dt;
    for (const e of G.enemies) {
      if (e.dead || e.pi !== s.pi || s.hit.has(e.id) || Math.abs(e.d - s.d) > 36) continue;
      s.hit.add(e.id); hurt(e, e.maxHp * (e.def.boss ? .06 : .6), 'true');
      burst(e.x, aimY(e), 6, 'rgba(150,255,190,1)', 70, { glow: 1 });
    }
  }
  G.sweeps = G.sweeps.filter(s => s.d > -40);
}
function sell(t) {
  const v = Math.floor(t.spent * .7); G.gold += v; txt(t.x, t.y - 30, '+' + v, '#ffd85a');
  for (const u of t.units) { u.gone = true; u.dead = true; for (const e of G.enemies) if (e.block === u) e.block = null; }
  G.units = G.units.filter(u => !u.gone);
  G.towers = G.towers.filter(x => x !== t);
  burst(t.x, t.y - 10, 18, 'rgba(160,140,100,.8)', 90, { g: 120 });
  sfx('sell'); G.sel = null; recalcAuras(); uiDirty = true;
}
function recalcAuras() {
  for (const t of G.towers) t.haste = 1;
  for (const f of G.towers) if (f.type === 'farm' && f.br === 1) for (const t of G.towers) if (t !== f && d2(t.x, t.y, f.x, f.y) < TW.farm.br[1].aura ** 2) t.haste = 1 + TW.farm.br[1].haste;
}

function updateTowers(dt) {
  for (const t of G.towers) {
    t.t += dt; if (t.fire > 0) t.fire = Math.max(0, t.fire - dt * 2.5);
    if (t.scorch > 0) { t.scorch -= dt; if (Math.random() < .3) part(t.x + rnd(-14, 14), t.y - rnd(10, 40), { vy: -rnd(20, 40), T: rnd(.5, 1), s: rnd(3, 5), col: 'rgba(60,55,50,.5)', grow: 1 }); continue; }
    const s = TS(t), dm = dmgMul(t.type);
    if (t.wonder) wonderTick(t, s, dm, dt);
    t.cd -= dt * t.haste;
    if (t.type === 'archer') {
      if (t.cd > 0) continue;
      const L = targets(t, s.range * (t.wonder ? 1.25 : 1), true, true, t.wonder ? 80 : s.multi || 1, t.mode);
      if (!L.length) continue;
      t.cd = s.rate; t.fire = .4;
      t.ang = Math.atan2(aimY(L[0]) - (t.y - 36), L[0].x - t.x);
      L.forEach((e, i) => {
        let dmg = s.dmg * dm, crit = s.crit && Math.random() < s.crit; if (crit) dmg *= 3;
        const oy = t.br === 1 ? 56 : 40;
        G.shots.push({ k: 'arrow', x: t.x + (t.wonder ? (i % 5 - 2) * 7 : s.multi ? (i - 1) * 12 : 0), y: t.y - oy, tg: e, lx: e.x, ly: aimY(e), spd: t.br === 1 ? 900 : 640, dmg, dt: 'phys', crit, gold: t.br === 1 });
      });
      sfx('bow');
    } else if (t.type === 'catapult') {
      if (t.cd > 0) continue;
      if (t.br === 1) {
        const L = targets(t, s.range, true, true, 1, t.mode); if (!L.length) continue;
        const e = L[0], ey = aimY(e), a = Math.atan2(ey - (t.y - 12), e.x - t.x);
        t.ang = a; t.cd = s.rate; t.fire = 1;
        G.shots.push({ k: 'bolt', x: t.x + Math.cos(a) * 20, y: t.y - 12 + Math.sin(a) * 20, vx: Math.cos(a) * 820, vy: Math.sin(a) * 820, left: s.range + 60, dmg: s.dmg * dm, hit: new Set() });
        sfx('thud');
      } else {
        const L = targets(t, s.range, false, true, 1, t.mode); if (!L.length) continue;
        const e = L[0], T = .75 + Math.hypot(e.x - t.x, e.y - t.y) / 500, p = predict(e, T);
        t.ang = Math.atan2(p.y - t.y, p.x - t.x); t.cd = s.rate; t.fire = 1;
        const f = Math.cos(t.ang) < 0 ? -1 : 1;
        G.shots.push({ k: 'rock', sx: t.x - f * 18, sy: t.y - 30, tx: p.x, ty: p.y, t: 0, T, dmg: s.dmg * dm, rad: s.splash * (1 + .06 * CU('craft')), burn: s.burn ? s.burn * dm : 0, h: 120 });
        sfx('thud');
      }
    } else if (t.type === 'wizard') {
      if (t.cd > 0) continue;
      const L = targets(t, s.range, true, true, 1, t.mode); if (!L.length) continue;
      const e = L[0], h = 40 + (t.br != null ? 3 : t.lv) * 7, oy = t.y - h - 28 - (t.br != null ? 3 : t.lv) * 2;
      t.cd = s.rate; t.fire = 1;
      if (s.chain) {
        let cur = e, px = t.x, py = oy, dmg = s.dmg * dm; const hit = new Set();
        for (let i = 0; i < s.chain && cur; i++) {
          hit.add(cur.id); const cy = aimY(cur);
          G.fx.push({ k: 'zap', pts: jag(px, py, cur.x, cy), t: 0, T: .22 });
          hurt(cur, dmg, 'magic'); burst(cur.x, cy, 4, 'rgba(200,230,255,1)', 60, { glow: 1 });
          px = cur.x; py = cy; dmg *= .85;
          let nb = null, nd = 120 * 120; for (const o of G.enemies) { if (o.dead || hit.has(o.id)) continue; const dd = d2(o.x, aimY(o), px, py); if (dd < nd) { nd = dd; nb = o; } }
          cur = nb;
        }
        sfx('zap');
      } else {
        G.shots.push({ k: 'orb', x: t.x, y: oy, tg: e, lx: e.x, ly: aimY(e), spd: 430, dmg: s.dmg * dm, dt: 'magic', frost: s.frost || 0, col: s.frost ? 'rgba(120,210,255,1)' : 'rgba(200,170,255,1)' });
        sfx(s.frost ? 'frost' : 'magic');
      }
    } else if (t.type === 'ent') {
      for (const e of G.enemies) { if (e.dead || e.def.flying) continue; if (d2(t.x, t.y, e.x, e.y) < s.range * s.range) { e.slow = Math.max(e.slow, s.slow * (e.def.boss ? .6 : 1)); e.slowT = .2; } }
      if (t.cd <= 0) {
        let any = false;
        for (const e of G.enemies) { if (e.dead || e.def.flying) continue; if (d2(t.x, t.y, e.x, e.y) < s.range * s.range) { any = true; hurt(e, s.dmg * dm, 'phys'); if (s.root) e.stun = Math.max(e.stun, s.root * (e.def.boss ? .3 : 1)); } }
        if (any) { t.cd = s.rate; t.fire = 1; ring(t.x, t.y, 10, s.range, .5, t.br === 0 ? 'rgba(140,200,90,1)' : 'rgba(150,120,70,1)', 4); burst(t.x, t.y, 16, 'rgba(120,100,60,.8)', 120); sfx('stomp'); }
      }
      if (s.hurl) {
        t.cd2 -= dt * t.haste;
        if (t.cd2 <= 0) {
          const L = targets(t, s.hrange, false, true, 1, 'strong');
          if (L.length) { const e = L[0], T = .9, p = predict(e, T); t.cd2 = 2.5; t.fire = 1; G.shots.push({ k: 'rock', sx: t.x, sy: t.y - 70, tx: p.x, ty: p.y, t: 0, T, dmg: s.hurl * dm, rad: 36, h: 140, big: 1 }); }
        }
      }
    } else if (t.type === 'stable') {
      if (t.cd > 0) continue;
      let near = false; for (const e of G.enemies) if (!e.dead && !e.def.flying) { near = true; break; }
      if (!near) { t.cd = .5; continue; }
      t.cd = s.every; t.fire = 1;
      for (let k = 0; k < s.n; k++) G.pend.push({ at: G.time + k * .3, tw: t, k });
    }
  }
  for (const p of G.pend) if (p.at <= G.time && G.towers.includes(p.tw)) { spawnRider(p.tw, p.k); p.done = 1; } else if (!G.towers.includes(p.tw)) p.done = 1;
  if (G.pend.length) G.pend = G.pend.filter(p => !p.done);
}
function jag(x0, y0, x1, y1) { const pts = [[x0, y0]], n = 6; for (let i = 1; i < n; i++) { const k = i / n; pts.push([lerp(x0, x1, k) + rnd(-9, 9), lerp(y0, y1, k) + rnd(-9, 9)]); } pts.push([x1, y1]); return pts; }

/* ================= projectiles ================= */
function updateShots(dt) {
  for (const s of G.shots) {
    if (s.k === 'arrow' || s.k === 'orb') {
      if (s.tg && !s.tg.dead) { s.lx = s.tg.x; s.ly = aimY(s.tg); }
      const dx = s.lx - s.x, dy = s.ly - s.y, L = Math.hypot(dx, dy); s.ang = Math.atan2(dy, dx);
      if (L < s.spd * dt + 6) {
        s.done = 1;
        if (s.tg && !s.tg.dead) {
          const dealt = hurt(s.tg, s.dmg, s.dt);
          if (s.crit) txt(s.lx, s.ly - 14, Math.round(dealt) + '!', '#fff1a8');
          if (s.k === 'orb') burst(s.lx, s.ly, 6, s.col, 60, { glow: 1 });
          else part(s.lx, s.ly, { T: .15, s: 2.5, col: '#fff6d0' });
        }
        if (s.frost) {
          for (const e of G.enemies) if (!e.dead && e !== s.tg && d2(e.x, aimY(e), s.lx, s.ly) < s.frost * s.frost) hurt(e, s.dmg * .5, 'magic');
          for (const e of G.enemies) if (!e.dead && d2(e.x, aimY(e), s.lx, s.ly) < s.frost * s.frost) { e.slow = Math.max(e.slow, e.def.boss ? .3 : .5); e.slowT = 2.5; e.frozen = 2.5; }
          ring(s.lx, s.ly, 5, s.frost, .4, 'rgba(160,220,255,1)', 3); burst(s.lx, s.ly, 12, 'rgba(200,240,255,1)', 90, { glow: 1 });
        }
      } else { s.x += dx / L * s.spd * dt; s.y += dy / L * s.spd * dt; if (s.k === 'orb' && Math.random() < .7) part(s.x, s.y, { T: .3, s: rnd(1.5, 3), col: s.col, glow: 1 }); }
    } else if (s.k === 'rock') {
      s.t += dt;
      if (s.burn && Math.random() < .6) { const k = s.t / s.T; part(lerp(s.sx, s.tx, k), lerp(s.sy, s.ty, k) - Math.sin(Math.PI * k) * s.h, { vy: -20, T: .3, s: rnd(2, 4), col: 'rgba(255,150,50,1)', glow: 1 }); }
      if (s.t >= s.T) {
        s.done = 1;
        for (const e of G.enemies) { if (e.dead || e.def.flying) continue; const dd = Math.hypot(e.x - s.tx, e.y - s.ty); if (dd < s.rad + e.def.r * .5) { hurt(e, s.dmg * (dd < s.rad * .5 ? 1 : .6), 'phys'); if (s.burn) { e.burn = Math.max(e.burn, s.burn); e.burnT = 3; } } }
        burst(s.tx, s.ty, s.big ? 22 : 14, s.burn ? 'rgba(255,140,40,1)' : 'rgba(140,120,90,.9)', s.burn ? 140 : 110, { g: 180, glow: s.burn ? 1 : 0 });
        ring(s.tx, s.ty, 4, s.rad, .35, s.burn ? 'rgba(255,170,80,1)' : 'rgba(200,180,140,1)', 3);
        G.fx.push({ k: 'crater', x: s.tx, y: s.ty, r: s.rad * .45, t: 0, T: 3, burn: !!s.burn });
        sfx('boom');
      }
    } else if (s.k === 'bolt') {
      s.x += s.vx * dt; s.y += s.vy * dt; s.left -= Math.hypot(s.vx, s.vy) * dt;
      for (const e of G.enemies) { if (e.dead || s.hit.has(e.id)) continue; if (d2(e.x, aimY(e), s.x, s.y) < (e.def.r + 10) ** 2) { s.hit.add(e.id); hurt(e, s.dmg, 'phys'); burst(e.x, aimY(e), 5, '#fff2c0', 70); } }
      if (s.left <= 0 || s.x < -40 || s.x > W + 40 || s.y < -40 || s.y > H + 40) s.done = 1;
    }
  }
  G.shots = G.shots.filter(s => !s.done);
}

/* ================= enemies ================= */
function updateEnemies(dt) {
  for (const e of G.enemies) {
    if (e.dead) continue;
    e.t += dt; if (e.flash > 0) e.flash -= dt; if (e.swing > 0) e.swing -= dt; if (e.frozen > 0) e.frozen -= dt;
    if (e.burnT > 0) { e.burnT -= dt; hurt(e, e.burn * dt, 'true'); if (Math.random() < .25) part(e.x + rnd(-6, 6), e.y - rnd(5, 20), { vy: -40, T: .4, s: rnd(2, 3.5), col: 'rgba(255,140,40,1)', glow: 1 }); if (e.dead) continue; }
    if (e.slowT > 0) e.slowT -= dt; else e.slow = 0;
    if (e.def.heal) { e.ht = (e.ht || 2.5) - dt; if (e.ht <= 0) { e.ht = 3; let any = 0; for (const o of G.enemies) if (!o.dead && o !== e && o.hp < o.maxHp && d2(o.x, o.y, e.x, e.y) < 80 * 80) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * .12); any = 1; part(o.x, o.y - 20, { vy: -30, T: .6, s: 2.5, col: 'rgba(255,80,60,1)', glow: 1 }); } if (any) ring(e.x, e.y - 5, 5, 80, .5, 'rgba(255,90,60,1)', 2); } }
    if (e.def.boss && e.def.dmg) { // trample / burn soldiers nearby
      for (const u of G.units) if (!u.dead && d2(u.x, u.y, e.x, e.y) < (e.def.r + (e.immune ? 50 : 22)) ** 2) hurtUnit(u, e.def.dmg * dt);
      if (e.type === 'balrog' && Math.random() < .5) part(e.x + rnd(-30, 30), e.y - rnd(10, 90), { vy: -rnd(30, 70), vx: rnd(-10, 10), T: rnd(.4, .9), s: rnd(2, 5), col: 'rgba(255,120,30,1)', glow: 1 });
    }
    if (e.rallyT > 0) e.rallyT -= dt;
    if (e.immune) { e.slow = 0; e.stun = 0; e.frozen = 0; }
    if (e.def.boss && !(e.stun > 0)) bossAbility(e, dt);
    if (e.stun > 0) { e.stun -= dt; continue; }
    if (e.block && (e.block.dead || e.block.gone)) e.block = null;
    if (e.block && !e.def.flying && Math.hypot(e.block.x - e.x, e.block.y - e.y) < e.def.r + 16) {
      e.face = e.block.x < e.x ? -1 : 1;
      e.atk -= dt;
      if (e.atk <= 0) { e.atk = e.type === 'troll' ? 1.6 : 1.1; e.swing = .3; hurtUnit(e.block, e.def.dmg); }
      continue;
    }
    const p = G.paths[e.pi];
    e.d += e.def.spd * (e.sm || 1) * (1 - e.slow) * (e.rallyT > 0 ? 1.25 : 1) * dt;
    if (e.d >= p.len) {
      e.dead = true; e.leaked = true;
      if (!G.demo) { G.lives -= e.def.lives; sfx('hurt'); G.shake = .3; txt(e.x, e.y - 30, '-' + e.def.lives, '#ff7a64', true); }
      continue;
    }
    const q = posAt(p, e.d), off = e.def.flying ? e.off * 1.6 : e.off;
    const tx = q.x - Math.sin(q.a) * off, ty = q.y + Math.cos(q.a) * off;
    const k = Math.min(1, dt * 10); e.x += (tx - e.x) * k; e.y += (ty - e.y) * k;
    const c = Math.cos(q.a); if (c < -.2) e.face = -1; else if (c > .2) e.face = 1;
  }
  G.enemies = G.enemies.filter(e => !e.dead);
}

/* ================= waves ================= */
function callWave() {
  ensureWaves();
  if (G.wave >= G.waves.length || G.over) return;
  if (G.wave > 0 && G.nextT != null) { const b = Math.round(G.nextT * 1.5); if (b > 0) { G.gold += b; txt(W / 2, 120, 'Early call +' + b, '#ffd85a', true); } }
  const w = G.waves[G.wave]; G.wave++;
  const hm = w.hp * (G.heroic ? 1.4 : 1);
  for (const g of w.groups) for (let k = 0; k < g.c; k++) G.spawns.push({ at: G.time + g.delay + k * g.gap, ty: g.ty, pi: g.pi, hp: EN[g.ty].boss ? 1 + (hm - 1) * (G.endless ? .6 : .35) : hm, sm: w.sm || 1, el: g.el || 0 });
  G.lastHm = hm;
  ensureWaves();
  G.nextT = null;
  if (!G.demo) {
    let inc = 0; for (const t of G.towers) if (t.type === 'farm') { const v = farmInc(t); inc += v; txt(t.x, t.y - 40, '+' + v, '#ffd85a'); }
    let aid = G.wave > 1 ? 15 + 4 * G.wave : 0;
    if (hasWonder('farm')) { const it = Math.round(Math.min(G.gold * .05, 200 + 40 * G.wave)); if (it > 0) { aid += it; const f = G.towers.find(t => t.wonder && t.type === 'farm'); txt(f.x, f.y - 62, 'Interest +' + it, '#ffd85a', true); } }
    G.gold += inc + aid;
    G.banner = { s: 'Wave ' + G.wave, sub: !G.endless && G.wave === G.waves.length ? 'The final assault' : G.endless && G.wave % 10 === 0 ? (BOSSLINE[(w.groups.find(g => EN[g.ty].boss) || {}).ty] || 'The darkness deepens') : (inc + aid ? 'The Free Peoples send ' + (inc + aid) + ' gold' : ''), t: 0, T: 2.2 };
    sfx('horn'); uiDirty = true;
  }
}
function updateWaves(dt) {
  for (const s of G.spawns) if (s.at <= G.time) { spawnEnemy(s.ty, s.pi, s.hp, s.sm, s.el); s.done = 1; }
  if (G.spawns.length) G.spawns = G.spawns.filter(s => !s.done);
  if (G.wave > 0 && G.wave < G.waves.length && !G.spawns.length) {
    if (G.nextT == null) G.nextT = G.enemies.length ? 30 : 15;
    G.nextT -= dt; if (G.nextT <= 0) { G.nextT = 0; callWave(); }
  }
  if (G.demo) { if (!G.spawns.length && G.enemies.length < 6) { if (G.wave >= G.waves.length) G.wave = 0; G.nextT = null; callWave(); } return; }
  if (!G.over && G.lives <= 0) { G.lives = 0; endGame(false); }
  else if (!G.over && !G.endless && G.wave === G.waves.length && !G.spawns.length && !G.enemies.length) endGame(true);
}

/* ================= spells ================= */
function cast(id, x, y) {
  const sp = SPELLS[id], pm = spellMul();
  if (G.cd[id] > 0) return false;
  if (id === 'rangers') {
    const np = nearestOnPath(G.paths, x, y); if (np.dist > 90) { toastMsg('Call the Dúnedain onto the road'); return false; }
    const hs = homes(np.x, np.y, sp.n), m = 1 + .15 * CU('steel');
    hs.forEach(([hx, hy]) => G.units.push({ tw: null, x: hx + rnd(-30, 30), y: hy - 40, hx, hy, hp: sp.hp * m * pm, max: sp.hp * m * pm, dmg: sp.dmg * pm, rate: .9, armor: .2, cd: 0, tgt: null, dead: false, resp: 0, face: 1, t: rnd(5), swing: 0, flash: 0, look: 'dunedain', life: sp.life, scd: 0 }));
    burst(np.x, np.y, 20, 'rgba(200,210,190,.8)', 90); sfx('horn');
  } else if (id === 'eagles') {
    G.fx.push({ k: 'eagles', x, y, t: 0, T: 2, done: false }); sfx('eagle');
  } else if (id === 'light') {
    G.fx.push({ k: 'light', x, y, t: 0, T: 1.2 }); sfx('light');
    for (const e of G.enemies) if (!e.dead && d2(e.x, e.y, x, y) < sp.r * sp.r) { hurt(e, sp.dmg * pm * (e.type === 'nazgul' || e.type === 'witch' ? 4 : 1), 'magic'); e.stun = Math.max(e.stun, sp.stun * (e.def.boss ? .4 : 1)); }
  }
  G.cd[id] = sp.cd * (1 - .12 * CU('wings'));
  return true;
}

/* ================= fx update ================= */
/* ================= boss abilities ================= */
function summon(ty, e, back) {
  spawnEnemy(ty, e.pi, G.lastHm || 1, e.sm); const s = G.enemies[G.enemies.length - 1];
  s.d = Math.max(0, e.d - back); const q = posAt(G.paths[e.pi], s.d); s.x = q.x - Math.sin(q.a) * s.off; s.y = q.y + Math.cos(q.a) * s.off;
  burst(s.x, s.y - 6, 5, 'rgba(60,50,40,.8)', 50);
}
function pin(x, y, r, secs, kind) {
  let any = 0;
  for (const u of G.units) if (!u.dead && d2(u.x, u.y, x, y) < r * r) { u.web = secs; u.webK = kind; any = 1; if (u.tgt) { if (u.tgt.block === u) u.tgt.block = null; u.tgt = null; } }
  for (const rd of G.riders) if (d2(rd.x, rd.y, x, y) < r * r) { rd.web = secs; rd.webK = kind; any = 1; }
  return any;
}
function bossAbility(e, dt) {
  const ty = e.type, el = e.elite || 0;
  if (ty === 'gothmog') {
    for (const o of G.enemies) if (o !== e && !o.def.boss && d2(o.x, o.y, e.x, e.y) < 140 * 140) o.rallyT = .3;
    e.sumT = (e.sumT == null ? 3 : e.sumT) - dt;
    if (e.sumT <= 0) {
      e.sumT = el ? 5 : 8;
      for (let i = 0; i < (el ? 4 : 5); i++) summon(el ? 'uruk' : 'orc', e, rnd(10, 45));
      ring(e.x, e.y, 10, 90, .5, 'rgba(160,220,120,1)', 3); txt(e.x, e.y - 72, el ? 'Uruk-hai!' : 'To war!', '#c8ff9a'); sfx('horn');
    }
  } else if (ty === 'shelob') {
    e.webT = (e.webT == null ? 2 : e.webT) - dt;
    if (e.webT <= 0) { e.webT = el ? 3.5 : 5; if (pin(e.x, e.y, 130, 2.5, 'web')) { ring(e.x, e.y, 10, 130, .5, 'rgba(240,240,240,1)', 2); sfx('frost'); } }
    if (e.brood == null) e.brood = 1;
    while (e.hp / e.maxHp < e.brood - .2 && e.brood > .25) { e.brood -= .2; for (let i = 0; i < (el ? 10 : 6); i++) summon('spider', e, rnd(-25, 30)); burst(e.x, e.y - 20, 14, '#2a2620', 90); }
  } else if (ty === 'drake') {
    if (e.breath > 0) e.breath -= dt;
    e.fireT = (e.fireT == null ? 2.5 : e.fireT) - dt;
    if (e.fireT <= 0) {
      let best = null, bd = 220 * 220;
      for (const t of G.towers) { const dd = d2(t.x, t.y, e.x, e.y); if (dd < bd) { bd = dd; best = t; } }
      if (!best) { e.fireT = .5; return; }
      const R = el ? 95 : 70; e.fireT = el ? 4 : 6; e.breath = .7; e.face = best.x < e.x ? -1 : 1;
      for (const t of G.towers) if (d2(t.x, t.y, best.x, best.y) < R * R) t.scorch = 4;
      const mx = e.x + e.face * 68, my = e.y - 80;
      for (let i = 0; i < 36; i++) { const k = Math.random(); part(lerp(mx, best.x, k), lerp(my, best.y - 20, k), { vx: rnd(-30, 30), vy: rnd(-40, 0), T: rnd(.4, .9), s: rnd(3, 6), col: 'rgba(255,120,30,1)', glow: 1 }); }
      ring(best.x, best.y, 10, R, .5, 'rgba(255,140,50,1)', 4); sfx('boom');
    }
  } else if (ty === 'witch' && el) {
    e.fearT = (e.fearT == null ? 3 : e.fearT) - dt;
    if (e.fearT <= 0) { e.fearT = 6; if (pin(e.x, e.y, 170, 2, 'fear')) { ring(e.x, e.y - 40, 10, 170, .7, 'rgba(120,170,120,1)', 3); sfx('eagle'); } }
  }
}

function updateFx(dt) {
  updateSweeps(dt);
  for (const p of G.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.vx *= .98; }
  G.parts = G.parts.filter(p => p.t < p.T);
  for (const t of G.texts) { t.t += dt; t.y -= (t.big ? 18 : 30) * dt; }
  G.texts = G.texts.filter(t => t.t < t.T);
  for (const f of G.fx) {
    f.t += dt;
    if (f.k === 'eagles' && !f.done && f.t > f.T * .5) {
      f.done = true; const r = SPELLS.eagles.r, dmg = SPELLS.eagles.dmg * spellMul();
      for (const e of G.enemies) if (!e.dead && d2(e.x, e.y, f.x, f.y) < r * r) { hurt(e, dmg, 'true'); e.stun = Math.max(e.stun, e.def.boss ? .3 : 1); }
      ring(f.x, f.y, 10, r, .5, 'rgba(255,240,200,1)', 5); burst(f.x, f.y, 30, '#8a6a3a', 160, { g: 60 }); burst(f.x, f.y, 14, '#f4e6c0', 120);
      G.shake = .25; sfx('boom');
    }
  }
  G.fx = G.fx.filter(f => f.t < f.T);
  // ambience
  const th = THEMES[G.m.theme];
  if (G.amb.length < 40 && Math.random() < .25) {
    if (th.amb === 'leaf') G.amb.push({ x: rnd(-50, W), y: -10, vx: rnd(15, 35), vy: rnd(18, 30), t: 0, T: 30, r: rnd(TAU), c: ['#c9a93a', '#8fbf4a', '#d08a3a'][(Math.random() * 3) | 0] });
    else if (th.amb === 'grass') G.amb.push({ x: rnd(W), y: rnd(H), vx: rnd(5, 15), vy: rnd(-4, 4), t: 0, T: 8, r: 0, c: '#fff6c8' });
    else if (th.amb === 'ember') G.amb.push({ x: rnd(W), y: H + 5, vx: rnd(-8, 8), vy: -rnd(20, 45), t: 0, T: 18, r: 0, c: '#ff8a3a' });
    else if (th.amb === 'ash') G.amb.push({ x: rnd(W), y: -10, vx: rnd(-10, 6), vy: rnd(12, 24), t: 0, T: 40, r: 0, c: '#b8b2aa' });
  }
  for (const a of G.amb) { a.t += dt; a.x += (a.vx + Math.sin(a.t * 1.7 + a.r) * 10) * dt; a.y += a.vy * dt; a.r += dt * 2; }
  G.amb = G.amb.filter(a => a.t < a.T && a.y < H + 20 && a.y > -20 && a.x < W + 60);
  for (const c of G.clouds) { c.x += c.v * dt; if (c.x > W + 300) { c.x = -300; c.y = rnd(H); } }
  if (G.smoke && Math.random() < .15) part(G.smoke[0] + rnd(-2, 2), G.smoke[1], { vx: rnd(4, 12), vy: -rnd(12, 22), T: 3, s: rnd(3, 6), col: 'rgba(220,220,215,.35)', grow: 1 });
  if (G.shake > 0) G.shake -= dt;
}

function update(dt) {
  G.time += dt;
  for (const k in G.cd) if (G.cd[k] > 0) G.cd[k] -= dt;
  updateWaves(dt); updateTowers(dt); updateUnits(dt); updateRiders(dt); updateShots(dt); updateEnemies(dt); updateFx(dt);
  if (G.banner) { G.banner.t += dt; if (G.banner.t > G.banner.T) G.banner = null; }
}
