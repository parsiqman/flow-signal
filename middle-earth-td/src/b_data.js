<script>
{
'use strict';
/* ================= utilities ================= */
const W = 1280, H = 720, PATHW = 46, TAU = Math.PI * 2;
const $ = id => document.getElementById(id);
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const d2 = (ax, ay, bx, by) => (ax - bx) ** 2 + (ay - by) ** 2;
function seeded(s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ================= foes ================= */
// spd px/s, armor reduces physical, mres reduces magic, cost = wave budget points
const EN = {
  goblin: { name: 'Moria Goblin', hp: 30, spd: 58, armor: 0, mres: 0, bounty: 4, lives: 1, r: 9, dmg: 3, cost: 1, info: 'Quick and numberless. Weak alone, deadly in swarms.' },
  orc: { name: 'Orc Warrior', hp: 72, spd: 42, armor: .1, mres: 0, bounty: 7, lives: 1, r: 11, dmg: 6, cost: 2, info: 'The rank and file of the Dark Lord.' },
  warg: { name: 'Warg Rider', hp: 95, spd: 84, armor: .05, mres: 0, bounty: 10, lives: 1, r: 14, dmg: 8, cost: 3, info: 'Fast wolf-riders that slip past slow towers.' },
  crow: { name: 'Crebain', hp: 26, spd: 76, armor: 0, mres: 0, bounty: 3, lives: 1, r: 8, flying: true, cost: 1.2, info: 'Flying spies of Isengard. Soldiers, catapults and Ents cannot reach them.' },
  uruk: { name: 'Uruk-hai', hp: 190, spd: 36, armor: .5, mres: 0, bounty: 15, lives: 1, r: 12, dmg: 14, cost: 5, info: 'Heavy armour turns arrows and stones. Use wizards.' },
  shaman: { name: 'Orc Shaman', hp: 130, spd: 40, armor: 0, mres: .6, bounty: 14, lives: 1, r: 11, dmg: 5, cost: 5, heal: true, info: 'Resists magic and mends the orcs around it. Use steel.' },
  troll: { name: 'Cave Troll', hp: 720, spd: 27, armor: .3, mres: .1, bounty: 45, lives: 3, r: 22, dmg: 40, cost: 14, info: 'Huge and thick-skinned. Crushes soldiers; costs 3 lives if it breaks through.' },
  nazgul: { name: 'Nazgûl', hp: 480, spd: 44, armor: .2, mres: .35, bounty: 45, lives: 2, r: 20, flying: true, cost: 18, info: 'A Ringwraith on a fell beast. The Light of Eärendil burns it.' },
  mumak: { name: 'Mûmak of Harad', hp: 3200, spd: 19, armor: .35, mres: .2, bounty: 250, lives: 6, r: 40, dmg: 60, cost: 70, boss: true, info: 'A towering war-beast. Tramples soldiers and costs 6 lives.' },
  witch: { name: 'The Witch-king', hp: 6000, spd: 28, armor: .3, mres: .45, bounty: 400, lives: 12, r: 32, flying: true, cost: 150, boss: true, info: 'Lord of the Nazgûl. No man can hinder him.' },
  balrog: { name: 'Balrog of Morgoth', hp: 8000, spd: 21, armor: .4, mres: .3, bounty: 500, lives: 12, r: 42, dmg: 120, cost: 180, boss: true, info: 'A demon of the ancient world, of shadow and flame. Burns all soldiers near it.' },
  spider: { name: 'Mirkwood Spider', hp: 55, spd: 70, armor: .1, mres: 0, bounty: 4, lives: 1, r: 10, dmg: 6, cost: 1.4, info: 'Fast, many-legged hunters out of the dark of Mirkwood.' },
  harad: { name: 'Haradrim', hp: 115, spd: 44, armor: .25, mres: .1, bounty: 9, lives: 1, r: 11, dmg: 10, cost: 3.2, info: 'Spearmen of the South in scarlet and gold.' },
  gothmog: { name: 'Gothmog of Morgul', hp: 7000, spd: 24, armor: .45, mres: .25, bounty: 450, lives: 12, r: 26, dmg: 80, cost: 160, boss: true, info: 'Lieutenant of Minas Morgul. Drives the foes around him faster and calls up fresh orcs.' },
  shelob: { name: 'Shelob', hp: 9000, spd: 26, armor: .5, mres: .2, bounty: 500, lives: 12, r: 34, dmg: 100, cost: 170, boss: true, info: 'The great spider of Cirith Ungol. Webs your soldiers fast and spills her brood as she is wounded.' },
  drake: { name: 'Fire-drake of the North', hp: 8000, spd: 30, armor: .45, mres: .4, bounty: 500, lives: 12, r: 36, flying: true, cost: 180, boss: true, info: 'A winged dragon of the Grey Mountains. Its fire scorches your defences and silences them for a time.' },
};

/* ================= defences ================= */
const TW = {
  archer: {
    name: 'Elven Archers', key: '1', air: true, desc: 'Swift arrows from the golden wood. Hits fliers.',
    lv: [{ cost: 70, dmg: 9, rate: .8, range: 150 }, { cost: 60, dmg: 13, rate: .7, range: 160 }, { cost: 100, dmg: 19, rate: .6, range: 170 }],
    br: [{ name: 'Galadhrim Volley', cost: 190, dmg: 22, rate: .5, range: 180, multi: 3, desc: 'Three archers, three targets at once.' },
    { name: 'Mirkwood Marksmen', cost: 200, dmg: 80, rate: 1.05, range: 250, crit: .25, desc: 'Very long range; 1 in 4 shots deals triple damage.' }]
  },
  barracks: {
    name: 'Gondor Barracks', key: '2', desc: 'Sends soldiers to block the road. Cannot reach fliers.',
    lv: [{ cost: 90, n: 3, hp: 60, dmg: 5, rate: 1, armor: .1, range: 160, resp: 10 }, { cost: 80, n: 3, hp: 95, dmg: 8, rate: .95, armor: .2, range: 160, resp: 9 }, { cost: 120, n: 4, hp: 130, dmg: 11, rate: .9, armor: .3, range: 170, resp: 9 }],
    br: [{ name: 'Guards of the Citadel', cost: 210, n: 5, hp: 240, dmg: 16, rate: .85, armor: .5, range: 180, resp: 9, desc: 'Five mailed knights of Minas Tirith. Hard as the White Wall.' },
    { name: 'Rangers of Ithilien', cost: 200, n: 4, hp: 150, dmg: 13, rate: .8, armor: .25, range: 180, resp: 6, ranged: 16, desc: 'Four rangers who shoot arrows (also at fliers) as well as fight.' }]
  },
  catapult: {
    name: 'Dwarven Catapult', key: '3', desc: 'Hurls stones that crush whole packs. Ground only.',
    lv: [{ cost: 110, dmg: 30, rate: 2.4, range: 175, splash: 50 }, { cost: 100, dmg: 44, rate: 2.2, range: 185, splash: 55 }, { cost: 150, dmg: 62, rate: 2, range: 195, splash: 62 }],
    br: [{ name: 'Fire-pots of Erebor', cost: 220, dmg: 85, rate: 1.9, range: 205, splash: 75, burn: 14, desc: 'Blazing pots that leave foes burning.' },
    { name: 'Iron Hills Ballista', cost: 230, dmg: 130, rate: 1.6, range: 270, pierce: true, air: true, desc: 'A great bolt that skewers every foe in a line, fliers included.' }]
  },
  wizard: {
    name: 'Istari Tower', key: '4', air: true, magic: true, desc: 'Magic bolts that ignore armour. Hits fliers.',
    lv: [{ cost: 130, dmg: 24, rate: 1.4, range: 140 }, { cost: 120, dmg: 37, rate: 1.3, range: 150 }, { cost: 170, dmg: 54, rate: 1.2, range: 160 }],
    br: [{ name: 'The White Wizard', cost: 240, dmg: 75, rate: 1.25, range: 175, chain: 5, desc: 'Lightning that leaps between five foes.' },
    { name: 'The Blue Wizards', cost: 220, dmg: 62, rate: 1.05, range: 170, frost: 55, desc: 'Frost bolts that burst and slow foes by half.' }]
  },
  ent: {
    name: 'Ent Grove', key: '5', desc: 'Roots slow every foe nearby; the Ent stamps the ground. Ground only.',
    lv: [{ cost: 150, slow: .25, range: 110, dmg: 22, rate: 3 }, { cost: 130, slow: .3, range: 120, dmg: 34, rate: 3 }, { cost: 170, slow: .35, range: 130, dmg: 50, rate: 3 }],
    br: [{ name: 'Huorn Thicket', cost: 220, slow: .45, range: 150, dmg: 64, rate: 4, root: 1.2, desc: 'Dark trees that seize foes fast for a moment.' },
    { name: 'Elder Ent', cost: 240, slow: .35, range: 135, dmg: 50, rate: 3, hurl: 240, hrange: 220, desc: 'Also hurls boulders at the mightiest foe in reach.' }]
  },
  stable: {
    name: 'Rohirrim Stable', key: '6', desc: 'Riders charge back up the road, trampling all before them.',
    lv: [{ cost: 160, n: 1, every: 7, dmg: 40, hp: 120, range: 170 }, { cost: 140, n: 1, every: 5.5, dmg: 58, hp: 170, range: 170 }, { cost: 180, n: 2, every: 6, dmg: 75, hp: 210, range: 180 }],
    br: [{ name: 'Éored of Rohan', cost: 220, n: 4, every: 7, dmg: 85, hp: 250, range: 190, desc: 'Four riders thunder out at each call.' },
    { name: 'Spears of the Mark', cost: 220, n: 2, every: 5, dmg: 150, hp: 320, range: 190, knock: 26, desc: 'Lances that hit hard and hurl foes backwards.' }]
  },
  farm: {
    name: 'Hobbit Farmstead', key: '7', eco: true, desc: 'Pays gold at the start of every wave.',
    lv: [{ cost: 100, inc: 25 }, { cost: 110, inc: 40 }, { cost: 150, inc: 60 }],
    br: [{ name: 'The Green Dragon', cost: 200, inc: 115, desc: 'The finest inn in the Shire. Pays handsomely.' },
    { name: 'Took Provisions', cost: 180, inc: 60, aura: 150, haste: .2, desc: 'Second breakfasts: defences nearby attack 20% faster.' }]
  },
};
// Wonders: one per tower type, raised from a legendary tower at Mastery ★3. Each one owned doubles the next one's price.
const WONDER_BASE = 4000, WONDER_REQ = 3;
const WONDERS = {
  archer: { name: "Lórien's Mallorn Fort", desc: 'Every volley strikes every foe in range, and its reach grows by a quarter.' },
  barracks: { name: 'Army of the Dead', desc: 'Every 20 seconds the Dead of Dunharrow sweep the whole road, tearing 60% of the health from every foe they pass (6% from bosses).' },
  catapult: { name: 'The Black Arrow', desc: 'Every 5 seconds a black arrow strikes the mightiest foe anywhere on the map: 7% of a boss\'s health, or a lesser foe slain outright.' },
  wizard: { name: 'Gandalf the White', desc: 'Every 10 seconds a blinding light stuns every foe nearby and deals ten times his magic damage. Balrogs take triple.' },
  ent: { name: 'Flooding of Isengard', desc: 'Every 18 seconds the dam is loosed: nearby foes are swept far back down the road and battered.' },
  stable: { name: 'Ride of the Rohirrim', desc: 'Every 25 seconds a great charge of 24 riders thunders down the road.' },
  farm: { name: "Bag End's Treasury", desc: 'Each time you sound the horn, your unspent gold earns 5% interest (up to 200 + 40 per wave).' },
};
const TORDER = ['archer', 'barracks', 'catapult', 'wizard', 'ent', 'stable', 'farm'];

const SPELLS = {
  eagles: { name: 'The Eagles', cd: 50, r: 110, dmg: 300 },
  rangers: { name: 'Dúnedain', cd: 30, n: 3, hp: 150, dmg: 12, life: 22 },
  light: { name: 'Light of Eärendil', cd: 40, r: 130, dmg: 70, stun: 2.5 },
};

const COUNCIL = [
  { id: 'bow', name: 'Bowstrings of Lórien', d: 'Archers and rangers deal +12% damage per rank.' },
  { id: 'steel', name: 'Steel of Gondor', d: 'Soldiers and riders get +15% health and +10% damage per rank.' },
  { id: 'craft', name: 'Craft of Erebor', d: 'Catapults deal +12% damage and blast 6% wider per rank.' },
  { id: 'istari', name: 'Wisdom of the Istari', d: 'Wizards and Ents deal +12% damage per rank.' },
  { id: 'lembas', name: 'Stores of Lembas', d: 'Begin each battle with +50 gold per rank.' },
  { id: 'hope', name: 'Hope of Men', d: '+3 lives per rank.' },
  { id: 'wings', name: 'Wings of Manwë', d: 'Spells recharge 12% faster and hit 15% harder per rank.' },
  { id: 'treasury', name: 'Treasury of Thráin', d: 'Foes drop 8% more gold and farms pay 10% more per rank.' },
];

/* ================= maps ================= */
const MAPS = [
  {
    name: "The Shire's Edge", sub: 'Goblins and orcs creep toward Hobbiton. A gentle first defence.',
    theme: 'shire', seed: 11, nw: 12, gold: 280, b0: 9, hpg: .075, hpq: .002,
    paths: [[[1330, 520], [1150, 520], [1060, 430], [1080, 300], [1180, 220], [1130, 110], [970, 85], [830, 150], [790, 285], [880, 410], [830, 530], [690, 610], [530, 590], [460, 470], [520, 335], [470, 205], [330, 165], [215, 245], [205, 385], [130, 470]]],
    roster: [['goblin', 0, 3], ['orc', .1, 3], ['warg', .4, 2], ['troll', .8, .6]],
    special: { 8: [['warg', 8]], 12: [['troll', 3]] },
  },
  {
    name: 'Fords of Isen', sub: 'Saruman empties Isengard. Uruk-hai, crebain and wargs ride for the Deep.',
    theme: 'rohan', seed: 23, nw: 15, gold: 330, b0: 11, hpg: .075, hpq: .0025,
    paths: [[[-40, 130], [160, 130], [265, 205], [300, 335], [225, 455], [255, 585], [400, 635], [545, 565], [605, 440], [705, 365], [825, 385], [900, 485], [1005, 560], [1125, 520], [1160, 400], [1085, 290], [1115, 170], [1190, 120]]],
    river: [[650, -30], [630, 120], [665, 260], [700, 400], [655, 560], [690, 760]],
    roster: [['orc', 0, 3], ['crow', .05, 2], ['uruk', .2, 3], ['warg', .3, 2], ['shaman', .5, 1.5], ['troll', .7, .7]],
    special: { 10: [['crow', 24]], 15: [['uruk', 12], ['troll', 3]] },
  },
  {
    name: 'Mines of Moria', sub: 'Drums in the deep. Endless goblins, trolls, and something worse.',
    theme: 'moria', seed: 37, nw: 18, gold: 360, b0: 13, hpg: .09, hpq: .003,
    paths: [[[1180, -40], [1185, 110], [1010, 165], [770, 120], [560, 155], [335, 115], [160, 185], [150, 320], [360, 340], [620, 300], [880, 335], [1115, 320], [1160, 455], [985, 530], [740, 495], [500, 530], [305, 505], [205, 600], [95, 625]]],
    roster: [['goblin', 0, 4], ['orc', .1, 3], ['shaman', .3, 1.5], ['troll', .35, 1], ['uruk', .5, 1.5]],
    special: { 9: [['troll', 5]], 18: [['balrog', 1]] },
  },
  {
    name: 'Pelennor Fields', sub: 'Mordor marches on Minas Tirith by two roads. Mûmakil, Nazgûl and their lord.',
    theme: 'pelennor', seed: 53, nw: 22, gold: 480, b0: 10.5, hpg: .075, hpq: .003,
    paths: [
      [[1330, 125], [1150, 140], [1045, 225], [925, 195], [815, 255], [720, 320], [615, 360], [480, 335], [360, 385], [255, 360], [140, 360]],
      [[1330, 615], [1160, 600], [1060, 520], [935, 565], [815, 500], [720, 420], [615, 360], [480, 335], [360, 385], [255, 360], [140, 360]]],
    roster: [['orc', 0, 3], ['uruk', .25, 2.2], ['warg', .1, 2], ['shaman', .3, 1.2], ['nazgul', .45, .8], ['troll', .4, 1]],
    special: { 10: [['mumak', 1]], 14: [['nazgul', 4]], 18: [['mumak', 2]], 22: [['witch', 1], ['mumak', 2]] },
  },
];

function genWaves(m) {
  const R = seeded(m.seed * 977), out = [];
  for (let n = 1; n <= m.nw; n++) {
    const t = (n - 1) / Math.max(1, m.nw - 1);
    let bud = m.b0 * Math.pow(1 + (n - 1) * .45, 1.3);
    const sp = m.special[n] || [], groups = [];
    for (const [ty, c] of sp) bud -= EN[ty].cost * c * .5;
    const pool = m.roster.filter(r => t >= r[1]);
    for (let k = 0; k < 3 && bud > .6; k++) {
      let tot = 0; for (const r of pool) tot += r[2] * (1 + r[1]);
      let x = R() * tot, pick = pool[0];
      for (const r of pool) { x -= r[2] * (1 + r[1]); if (x <= 0) { pick = r; break; } }
      const cost = EN[pick[0]].cost;
      const share = k === 2 ? bud : bud * (.45 + R() * .3);
      const c = Math.max(1, Math.round(share / cost));
      groups.push({ ty: pick[0], c }); bud -= c * cost;
    }
    for (const [ty, c] of sp) groups.push({ ty, c, sp: true });
    let delay = 0; const w = [];
    groups.forEach((g, i) => {
      const gap = clamp(1 - n * .012, .45, 1) * Math.max(.7, Math.sqrt(EN[g.ty].cost) * .75) * (g.sp && EN[g.ty].boss ? 4 : 1);
      const pi = m.paths.length > 1 ? (i + n) % m.paths.length : 0;
      w.push({ ty: g.ty, c: g.c, gap, delay, pi });
      delay += (m.paths.length > 1 && i % 2 === 0) ? 2 : g.c * gap * .7 + 2;
    });
    out.push({ groups: w, hp: 1 + (n - 1) * m.hpg + (n - 1) ** 2 * m.hpq });
  }
  return out;
}

/* ================= endless mode ================= */
// every map's foes, unlocked by wave number; a boss every 10th wave, troll squads every 5th from wave 25
const ENDLESS_ROSTER = [['goblin', 1, 3], ['orc', 1, 3], ['crow', 3, 1.5], ['warg', 4, 2], ['uruk', 6, 2.2], ['shaman', 8, 1.4], ['troll', 10, 1], ['spider', 12, 1.8], ['nazgul', 14, .8], ['harad', 16, 1.6]];
// waves 10-60 meet six bosses; from wave 70 they return in the same order, stronger each time round
const ENDLESS_BOSS = ['mumak', 'balrog', 'witch', 'gothmog', 'shelob', 'drake'];
const BOSSLINE = { mumak: 'The Mûmakil of Harad thunder in', balrog: 'Drums in the deep. It comes.', witch: 'The Lord of the Nazgûl rides', gothmog: 'Gothmog leads the host of Morgul', shelob: 'Something stirs in the dark of Cirith Ungol', drake: 'A dragon is loose from the North' };
const ELITE = {
  mumak: { tag: 'Armoured', info: 'Plated in bronze (more armour), with a Haradrim host at its feet.' },
  balrog: { tag: 'Shadow and flame', info: 'No slow, root or stun can hold it now, and its fire reaches further.' },
  witch: { tag: 'The Black Breath', info: 'Freezes your soldiers and riders with dread, and his Nazgûl ride with him.' },
  gothmog: { tag: 'Lord of Uruks', info: 'Now calls up Uruk-hai, and more often.' },
  shelob: { tag: 'Brood-mother', info: 'Webs more often and spills a far larger brood.' },
  drake: { tag: 'Wildfire', info: 'Breathes fire more often, over a wider area.' },
};
function endlessWave(m, n) {
  const R = seeded(m.seed * 7919 + n * 104729), groups = [];
  let bud = 10 * Math.pow(1 + (n - 1) * .5, 1.35);
  const pool = ENDLESS_ROSTER.filter(r => n >= r[1]), parts = n < 8 ? 2 : n < 20 ? 3 : 4;
  for (let k = 0; k < parts && bud > .6; k++) {
    let tot = 0; for (const r of pool) tot += r[2] * (1 + r[1] / 10);
    let x = R() * tot, pick = pool[0];
    for (const r of pool) { x -= r[2] * (1 + r[1] / 10); if (x <= 0) { pick = r; break; } }
    const cost = EN[pick[0]].cost, share = k === parts - 1 ? bud : bud * (.35 + R() * .3);
    const c = Math.max(1, Math.round(share / cost)); groups.push({ ty: pick[0], c }); bud -= c * cost;
  }
  if (n % 10 === 0) {
    const i = n / 10 - 1, k = Math.floor(i / ENDLESS_BOSS.length), b = ENDLESS_BOSS[i % ENDLESS_BOSS.length];
    groups.push({ ty: b, c: 1 + k, sp: 1, el: k });
    if (k && b === 'mumak') groups.push({ ty: 'harad', c: 8 + 4 * k, sp: 1 });
    if (k && b === 'witch') groups.push({ ty: 'nazgul', c: 2 + k, sp: 1 });
  }
  if (n >= 25 && n % 5 === 0 && n % 10) groups.push({ ty: 'troll', c: Math.floor(n / 10), sp: 1 });
  let delay = 0, sd = 6; const w = [];
  groups.forEach((g, i) => {
    const gap = clamp(1 - n * .015, .3, 1) * Math.max(.7, Math.sqrt(EN[g.ty].cost) * .75) * (EN[g.ty].boss ? 4 : 1);
    const pi = m.paths.length > 1 ? (i + n) % m.paths.length : 0;
    // bosses and their escorts march in early rather than queueing behind the whole horde
    if (g.sp) { w.push({ ty: g.ty, c: g.c, gap, delay: sd, pi, el: g.el || 0 }); sd += 3; return; }
    w.push({ ty: g.ty, c: g.c, gap, delay, pi, el: g.el || 0 });
    delay += (m.paths.length > 1 && i % 2 === 0) ? 2 : Math.min(18, g.c * gap * .6 + 1.5);
  });
  const hp = (1 + (n - 1) * .09 + (n - 1) ** 2 * .004) * Math.pow(1.035, Math.max(0, n - 25));
  return { groups: w, hp, sm: Math.min(1.4, 1 + (n - 1) * .006) };
}

/* ================= saved progress ================= */
const SKEY = 'middle-earth-td-v1';
let SAVE = { stars: {}, council: {}, best: {} };
function loadSave(hot) {
  try { const s = JSON.parse(localStorage.getItem(SKEY) || 'null'); if (s && s.stars) SAVE = { stars: s.stars, council: s.council || {}, best: s.best || {} }; } catch (e) { }
  if (hot && hot.save && hot.save.stars) {
    // keep whichever copy holds more stars
    const sum = o => Object.values(o.stars).reduce((a, b) => a + b, 0);
    if (sum(hot.save) > sum(SAVE)) SAVE = { stars: hot.save.stars, council: hot.save.council || {}, best: hot.save.best || SAVE.best || {} };
  }
}
function persist() { try { localStorage.setItem(SKEY, JSON.stringify(SAVE)); } catch (e) { } }
const CU = id => SAVE.council[id] || 0;
const starsEarned = () => Object.values(SAVE.stars).reduce((a, b) => a + b, 0);
const starsSpent = () => Object.values(SAVE.council).reduce((a, b) => a + b, 0);
const mapUnlocked = i => i === 0 || (SAVE.stars[(i - 1) + 'n'] || 0) > 0 || (SAVE.stars[(i - 1) + 'h'] || 0) > 0;
