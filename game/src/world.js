// Derbi Senja — simulasi pertandingan murni (tanpa DOM/canvas).
// Bisa diimpor Node untuk sim headless: createMatch + step + botInput.
import { CFG, TEAMS, FORMATIONS, buildSquad, COMMENTARY, pick, fill } from './config.js';
import { mulberry32, hashSeed, clamp, dist } from './random.js';

const P = CFG.PITCH;
const GOAL_CY = P.y + P.h / 2;

export function createMatch(opts) {
  const seed = opts.seed ?? Math.floor(Math.random() * 1e9);
  const rng = mulberry32(seed);
  const homeIdx = opts.homeTeam ?? 0;
  const awayIdx = opts.awayTeam ?? 1;
  const formation = FORMATIONS[opts.formation ?? '3-2-1'];
  const diff = opts.difficulty ?? 'pro'; // santai | pro | legenda
  const diffMul = { santai: 0.82, pro: 1.0, legenda: 1.18 }[diff];
  const homeSquad = buildSquad(homeIdx, rng);
  const awaySquad = buildSquad(awayIdx, rng);
  const benchHome = buildSquad(homeIdx, rng).slice(0, 3);
  const benchAway = buildSquad(awayIdx, rng).slice(0, 3);

  const mkPlayer = (team, i, squad) => {
    const spot = formation.spots[i];
    const dir = team === 0 ? 1 : -1;
    const hx = P.x + (team === 0 ? spot[0] : 1 - spot[0]) * P.w;
    const hy = P.y + spot[1] * P.h;
    return {
      team, idx: i, name: squad[i].name, role: squad[i].role,
      spd: squad[i].spd, sht: squad[i].sht, staAttr: squad[i].sta,
      x: hx, y: hy, vx: 0, vy: 0, hx, hy,
      stamina: 100, slideT: 0, stumbleT: 0, diveT: 0, diveX: 0, diveY: 0,
      faceX: dir, faceY: 0, kickCd: 0,
    };
  };
  const players = [];
  for (let i = 0; i < 7; i++) players.push(mkPlayer(0, i, homeSquad));
  for (let i = 0; i < 7; i++) players.push(mkPlayer(1, i, awaySquad));

  const m = {
    seed, rng, homeIdx, awayIdx, formationKey: opts.formation ?? '3-2-1',
    difficulty: diff, diffMul, mode: opts.mode ?? 'quick', // quick | tournament
    stage: opts.stage ?? 'Laga Cepat', isFinal: !!opts.isFinal, knockout: !!opts.knockout,
    phase: 'kickoff', phaseT: 0, half: 1,
    clockMin: 0, score: [0, 0],
    players, bench: [benchHome, benchAway],
    ball: { x: P.x + P.w / 2, y: GOAL_CY, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: 0, shotOutcome: null },
    stats: [
      { shots: 0, onTarget: 0, passes: 0, tackles: 0, fouls: 0, corners: 0, possTicks: 0 },
      { shots: 0, onTarget: 0, passes: 0, tackles: 0, fouls: 0, corners: 0, possTicks: 0 },
    ],
    events: [], crowd: 55, crowdTarget: 55,
    controlled: 6, // pemain home yang dikendalikan (default striker)
    kickoffTeam: 0, setPiece: null, aim: { x: 1, y: 0 },
    goalScorer: null, goalTimer: 0,
    pen: null, // state adu penalti
    subsUsed: [0, 0],
    tick: 0, over: false, winner: null, // winner: 0|1|null (seri)
    log(text) { m.events.push({ min: m.clockLabel(), text }); if (m.events.length > 40) m.events.shift(); },
    clockLabel() {
      const total = m.half <= 2 ? (m.half - 1) * 45 + m.clockMin : 90 + (m.half - 3) * 15 + m.clockMin;
      return `${Math.floor(total)}'`;
    },
    say(kind, vars) {
      const line = fill(pick(COMMENTARY[kind], m.rng), vars || {});
      m.events.push({ min: m.clockLabel(), text: line });
      if (m.events.length > 40) m.events.shift();
      m.ticker = line; m.tickerT = 4;
    },
    ticker: 'Selamat datang di Derbi Senja!', tickerT: 5,
  };
  resetPositions(m, 0);
  m.say('kickoff');
  return m;
}

export function resetPositions(m, kickoffTeam) {
  m.kickoffTeam = kickoffTeam;
  for (const p of m.players) {
    let hx = p.hx, hy = p.hy;
    // Penyerang tim kickoff maju ke lingkaran tengah.
    if (p.team === kickoffTeam && p.role === 'FW' && p.idx === 6) { hx = P.x + P.w / 2 - (p.team === 0 ? 24 : -24); hy = GOAL_CY; }
    if (p.team === kickoffTeam && p.role === 'FW' && p.idx === 5) { hx = P.x + P.w / 2 - (p.team === 0 ? 40 : -40); hy = GOAL_CY + 30; }
    p.x = hx; p.y = hy; p.vx = 0; p.vy = 0; p.slideT = 0; p.stumbleT = 0; p.diveT = 0;
  }
  m.ball.x = P.x + P.w / 2; m.ball.y = GOAL_CY; m.ball.vx = 0; m.ball.vy = 0; m.ball.z = 0; m.ball.vz = 0;
  m.ball.owner = m.players.find((p) => p.team === kickoffTeam && p.idx === 6) || null;
  m.ball.lastTouch = kickoffTeam;
  m.ball.shotOutcome = null;
}

function teamDir(team) { return team === 0 ? 1 : -1; }
function goalX(team) { return team === 0 ? P.x + P.w : P.x; } // gawang yang diserang tim `team`
function ownGoalX(team) { return team === 0 ? P.x : P.x + P.w; }

function nearestToBall(m, team) {
  let best = null, bd = 1e9;
  for (const p of m.players) {
    if (p.team !== team || p.role === 'GK') continue;
    const d = dist(p.x, p.y, m.ball.x, m.ball.y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}
function gkOf(m, team) { return m.players.find((p) => p.team === team && p.role === 'GK'); }

function movePlayer(m, p, ax, ay, sprint, dt) {
  if (p.stumbleT > 0) { ax = 0; ay = 0; }
  const staminaFactor = 0.62 + 0.38 * (p.stamina / 100);
  const maxSp = (150 + p.spd * 1.9) * staminaFactor * (sprint ? CFG.SPRINT_MULT : 1) * (m.ball.owner === p ? 0.93 : 1);
  p.vx += ax * 1500 * dt; p.vy += ay * 1500 * dt;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > maxSp) { p.vx *= maxSp / sp; p.vy *= maxSp / sp; }
  p.vx *= 0.88; p.vy *= 0.88;
  p.x = clamp(p.x + p.vx * dt, P.x - 6, P.x + P.w + 6);
  p.y = clamp(p.y + p.vy * dt, P.y - 6, P.y + P.h + 6);
  if (Math.hypot(ax, ay) > 0.1) { p.faceX = ax; p.faceY = ay; }
  if (sprint && Math.hypot(ax, ay) > 0.1) p.stamina = Math.max(0, p.stamina - CFG.STAMINA_DRAIN_SPRINT * dt);
  else p.stamina = Math.min(100, p.stamina + CFG.STAMINA_REGEN * dt);
  if (p.kickCd > 0) p.kickCd -= dt;
  if (p.slideT > 0) p.slideT -= dt;
  if (p.stumbleT > 0) p.stumbleT -= dt;
  if (p.diveT > 0) p.diveT -= dt;
}

function shootBall(m, shooter, dirX, dirY, power, kind) {
  const b = m.ball;
  const gk = gkOf(m, 1 - shooter.team);
  const gx = goalX(shooter.team);
  const distToGoal = Math.abs(gx - b.x);
  const onTargetBase = kind === 'chip' ? 0.62 : 0.68;
  const onTarget = m.rng() < onTargetBase - distToGoal / 2400;
  // Kiper lawan lebih lemah di Santai (manusia gampang gol), lebih kuat di Legenda.
  const gkMul = shooter.team === 0
    ? { santai: 0.7, pro: 1.0, legenda: 1.3 }[m.difficulty]
    : { santai: 1.3, pro: 1.0, legenda: 0.7 }[m.difficulty];
  let saveProb = clamp(0.55 + (90 - shooter.sht) * 0.004 + distToGoal / 4000, 0.3, 0.85) * gkMul;
  if (kind === 'chip') saveProb *= 0.55;
  const roll = m.rng();
  let outcome = 'goal';
  if (!onTarget) outcome = m.rng() < 0.12 ? 'post' : 'miss';
  else if (roll < saveProb) outcome = 'saved';
  const spread = (1 - shooter.sht / 130) * 46;
  const aimY = GOAL_CY + (m.rng() * 2 - 1) * (outcome === 'goal' || outcome === 'saved' ? CFG.GOAL_H / 2 - 14 : CFG.GOAL_H / 2 + 26) + (dirY * 30);
  const dx = gx - b.x, dy = aimY - b.y;
  const len = Math.hypot(dx, dy) || 1;
  const speed = (kind === 'chip' ? CFG.CHIP_SPEED : CFG.SHOT_SPEED) * (0.9 + 0.2 * power);
  b.vx = (dx / len) * speed; b.vy = (dy / len) * speed;
  b.z = kind === 'chip' ? 2 : 0; b.vz = kind === 'chip' ? 260 : 0;
  b.owner = null; b.lastTouch = shooter.team; b.shotOutcome = outcome;
  b.shotTeam = shooter.team;
  m.stats[shooter.team].shots++;
  if (outcome === 'goal' || outcome === 'saved') m.stats[shooter.team].onTarget++;
  // Kiper menyelam ke titik potong bila bola on-target.
  if (outcome === 'saved' && gk) {
    const t = Math.abs((gx - b.x) / (b.vx || 1));
    gk.diveX = clamp(b.x + b.vx * t * 0.55, P.x, P.x + P.w);
    gk.diveY = clamp(b.y + b.vy * t * 0.55, P.y, P.y + P.h);
    gk.diveT = 0.7;
  }
  m.crowdTarget = Math.min(100, m.crowdTarget + (outcome === 'goal' ? 25 : 12));
  if (outcome === 'goal' || outcome === 'saved') m.say(outcome === 'goal' ? 'shot' : 'save', { team: TEAMS[shooter.team === 0 ? m.homeIdx : m.awayIdx].name });
  return outcome;
}

function passBall(m, passer, target, speed, kind) {
  const b = m.ball;
  const lead = 0.22;
  const tx = target.x + target.vx * lead, ty = target.y + target.vy * lead;
  const dx = tx - b.x, dy = ty - b.y;
  const len = Math.hypot(dx, dy) || 1;
  b.vx = (dx / len) * speed; b.vy = (dy / len) * speed;
  b.owner = null; b.lastTouch = passer.team; b.shotOutcome = null;
  b.passTarget = target;
  m.stats[passer.team].passes++;
  if (kind === 'through') m.say('pass');
}

function bestPassTarget(m, passer) {
  const dir = teamDir(passer.team);
  let best = null, bs = -1e9;
  for (const p of m.players) {
    if (p.team !== passer.team || p === passer) continue;
    const dx = p.x - passer.x, dy = p.y - passer.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 30) continue;
    const forward = dx * dir;
    const score = forward * 1.4 - Math.abs(dy) * 0.5 - d * 0.35 + (p.role === 'FW' ? 30 : 0);
    if (score > bs) { bs = score; best = p; }
  }
  return best;
}

function trySteal(m, tackler) {
  const b = m.ball;
  if (!b.owner || b.owner.team === tackler.team) return;
  const carrier = b.owner;
  if (dist(tackler.x, tackler.y, carrier.x, carrier.y) > CFG.STEAL_RANGE + 8) return;
  // Pelanggaran bila tekel dari belakang (arah tackler berlawanan arah gerak carrier).
  const behind = (tackler.vx * carrier.vx + tackler.vy * carrier.vy) < -40 && m.rng() < CFG.FOUL_CHANCE_SLIDE * 1.6;
  if (behind || (tackler.slideT > 0 && m.rng() < CFG.FOUL_CHANCE_SLIDE)) {
    m.stats[tackler.team].fouls++;
    m.say('foul', { team: TEAMS[carrier.team === 0 ? m.homeIdx : m.awayIdx].name });
    startSetPiece(m, 'freekick', carrier.team, carrier.x, carrier.y);
    return;
  }
  // Rebut bola: kontes, bukan otomatis berhasil.
  const roll = m.rng();
  if (roll < 0.55) {
    b.owner = tackler;
    carrier.stumbleT = 0.35;
    m.stats[tackler.team].tackles++;
    b.lastTouch = tackler.team;
    m.say('tackle', { team: TEAMS[tackler.team === 0 ? m.homeIdx : m.awayIdx].name });
  } else if (roll < 0.8) {
    // Bola lepas (loose ball) — perebutan berlanjut.
    const dx = b.x - tackler.x, dy = b.y - tackler.y, len = Math.hypot(dx, dy) || 1;
    b.owner = null; b.vx = (dx / len) * 200; b.vy = (dy / len) * 200; b.lastTouch = tackler.team;
    carrier.stumbleT = 0.2;
    m.stats[tackler.team].tackles++;
  } else {
    // Carrier lolos — tackler terpeleset.
    tackler.stumbleT = 0.3;
  }
}

function startSetPiece(m, type, team, x, y) {
  m.phase = type; m.phaseT = 0;
  m.setPiece = { type, team, x: clamp(x, P.x + 10, P.x + P.w - 10), y: clamp(y, P.y + 10, P.y + P.h - 10), wait: 0 };
  m.ball.x = m.setPiece.x; m.ball.y = m.setPiece.y;
  m.ball.vx = 0; m.ball.vy = 0; m.ball.z = 0; m.ball.vz = 0; m.ball.owner = null; m.ball.shotOutcome = null;
  m.ball.lastTouch = team;
  if (type === 'corner') m.stats[team].corners++;
  if (type === 'corner') m.say('corner', { team: TEAMS[team === 0 ? m.homeIdx : m.awayIdx].name });
  // Taker = pemain terdekat (bukan GK).
  let taker = null, bd = 1e9;
  for (const p of m.players) {
    if (p.team !== team || p.role === 'GK') continue;
    const d = dist(p.x, p.y, m.ball.x, m.ball.y);
    if (d < bd) { bd = d; taker = p; }
  }
  m.setPiece.taker = taker;
  if (taker) { taker.x = m.ball.x + (team === 0 ? -26 : 26); taker.y = m.ball.y; taker.vx = 0; taker.vy = 0; }
}

function executeSetPiece(m, taker, input) {
  const sp = m.setPiece;
  const b = m.ball;
  if (sp.type === 'corner' || sp.type === 'freekick') {
    // Arah: ke gawang lawan (tendangan langsung) atau ke kotak penalti.
    const dir = teamDir(sp.team);
    const gx = goalX(sp.team);
    let tx, ty;
    if (sp.type === 'freekick' && Math.abs(gx - b.x) < 320) { tx = gx; ty = GOAL_CY + (m.rng() * 2 - 1) * 40; shootBall(m, taker, dir, (ty - b.y) / 200, 1, 'free'); }
    else {
      tx = gx - dir * 150; ty = GOAL_CY + (m.rng() * 2 - 1) * 90;
      const dx = tx - b.x, dy = ty - b.y, len = Math.hypot(dx, dy) || 1;
      b.vx = (dx / len) * 520; b.vy = (dy / len) * 520;
      b.lastTouch = sp.team;
    }
  } else if (sp.type === 'throwin') {
    const target = bestPassTarget(m, taker);
    if (target) passBall(m, taker, target, CFG.PASS_SPEED, 'throw');
    else { b.vx = teamDir(sp.team) * 260; b.vy = 0; }
  } else { // goalkick
    const target = bestPassTarget(m, taker);
    if (target) passBall(m, taker, target, CFG.PASS_SPEED * 1.15, 'goalkick');
    else { b.vx = teamDir(sp.team) * 420; b.vy = (m.rng() * 2 - 1) * 160; }
  }
  m.phase = 'play'; m.phaseT = 0; m.setPiece = null;
}

function doGoal(m, team) {
  m.score[team]++;
  m.lastGoalTeam = team;
  m.phase = 'goal'; m.phaseT = 0; m.goalTimer = 3.2;
  const scorer = m.ball.owner || nearestToBall(m, team);
  m.goalScorer = scorer ? scorer.name : '';
  m.say('goal', { team: TEAMS[team === 0 ? m.homeIdx : m.awayIdx].name, scorer: m.goalScorer });
  m.crowd = 100; m.crowdTarget = 100;
  m.events.push({ min: m.clockLabel(), text: `GOL! ${TEAMS[team === 0 ? m.homeIdx : m.awayIdx].name} ${m.score[0]}-${m.score[1]}` });
}

function checkOutOfBounds(m) {
  const b = m.ball;
  if (m.phase !== 'play') return;
  // Garis gawang.
  if (b.x < P.x - 4 || b.x > P.x + P.w + 4) {
    const attackingRight = b.x > P.x + P.w + 4;
    const attackTeam = attackingRight ? 0 : 1;
    const inMouth = Math.abs(b.y - GOAL_CY) < CFG.GOAL_H / 2 && b.z < 26;
    // Gol HANYA dari tembakan yang diputuskan 'goal' (bukan dribble/operan liar).
    if (inMouth && b.shotOutcome === 'goal') { doGoal(m, attackTeam); return; }
    if (b.shotOutcome === 'post') { b.vx = -b.vx * 0.4; b.x = clamp(b.x, P.x + 2, P.x + P.w - 2); b.shotOutcome = null; return; }
    // Tembakan yang ditepis kiper tapi lolos = sepak pojok (defleksi).
    const last = b.lastTouch;
    const defendTeam = attackingRight ? 1 : 0;
    if (b.shotOutcome === 'saved') {
      startSetPiece(m, 'corner', attackTeam, attackingRight ? P.x + P.w - 14 : P.x + 14, b.y < GOAL_CY ? P.y + 14 : P.y + P.h - 14);
      return;
    }
    // Corner bila sentuhan terakhir tim bertahan, goal kick bila tim menyerang.
    if (last === defendTeam) {
      startSetPiece(m, 'corner', attackTeam, attackingRight ? P.x + P.w - 14 : P.x + 14, b.y < GOAL_CY ? P.y + 14 : P.y + P.h - 14);
    } else {
      startSetPiece(m, 'goalkick', defendTeam, attackingRight ? P.x + P.w - 60 : P.x + 60, GOAL_CY + (b.y < GOAL_CY ? -40 : 40));
    }
    return;
  }
  // Garis samping.
  if (b.y < P.y - 4 || b.y > P.y + P.h + 4) {
    const throwTeam = 1 - b.lastTouch;
    startSetPiece(m, 'throwin', throwTeam, clamp(b.x, P.x + 20, P.x + P.w - 20), b.y < P.y ? P.y + 12 : P.y + P.h - 12);
  }
}

function doHalftimeSubs(m) {
  for (let t = 0; t < 2; t++) {
    if (m.subsUsed[t] >= 2 || m.bench[t].length === 0) continue;
    const outfield = m.players.filter((p) => p.team === t && p.role !== 'GK')
      .sort((a, b) => a.stamina - b.stamina);
    const out = outfield[0];
    const sub = m.bench[t].shift();
    if (!out || !sub || out.stamina > 45) continue;
    out.name = sub.name; out.spd = sub.spd; out.sht = sub.sht; out.staAttr = sub.sta;
    out.stamina = 100;
    m.subsUsed[t]++;
    m.say('sub', { name: sub.name });
  }
}

function endHalf(m) {
  if (m.half === 1) {
    m.half = 2; m.clockMin = 0; m.phase = 'halftime'; m.phaseT = 0;
    m.say('halftime');
    doHalftimeSubs(m);
    resetPositions(m, 1);
    return;
  }
  if (m.half === 2) {
    if (m.knockout && m.score[0] === m.score[1]) {
      m.half = 3; m.clockMin = 0; m.phase = 'extratime'; m.phaseT = 0;
      m.say('penalty', {});
      resetPositions(m, 0);
      return;
    }
    return finishMatch(m);
  }
  if (m.half === 3) { m.half = 4; m.clockMin = 0; m.phase = 'extratime'; m.phaseT = 0; resetPositions(m, 1); return; }
  if (m.half === 4) {
    if (m.score[0] === m.score[1]) { startPenalties(m); return; }
    return finishMatch(m);
  }
}

function finishMatch(m) {
  m.phase = 'fulltime'; m.phaseT = 0; m.over = true;
  m.winner = m.score[0] > m.score[1] ? 0 : m.score[0] < m.score[1] ? 1 : null;
  m.say('fulltime');
}

function startPenalties(m) {
  m.phase = 'penalty'; m.phaseT = 0;
  m.pen = { round: 1, kicks: [], turn: 0, sub: 'aim', aimX: 0, t: 0, done: false, winner: null, msg: 'Adu penalti dimulai!' };
  m.say('penalty');
}

// ---- Adu penalti: satu tendangan ----
function resolvePenaltyKick(m) {
  const pen = m.pen;
  const shooterTeam = pen.turn;
  const shooterIsUser = shooterTeam === 0;
  const aim = pen.aimX; // -1 kiri, 0 tengah, 1 kanan
  const gkDive = Math.floor(m.rng() * 3) - 1;
  const shooter = m.players.find((p) => p.team === shooterTeam && p.role === 'FW') || m.players[shooterTeam * 7 + 6];
  const missChance = shooterIsUser ? 0.1 : 0.12;
  let result;
  if (m.rng() < missChance) result = 'miss';
  else if (gkDive === aim && m.rng() < 0.72) result = 'saved';
  else result = 'goal';
  pen.kicks.push({ team: shooterTeam, result, aim, gkDive });
  if (result === 'goal') m.score[shooterTeam]++;
  pen.msg = result === 'goal' ? `GOOOL penalti ${TEAMS[shooterTeam === 0 ? m.homeIdx : m.awayIdx].name}!`
    : result === 'saved' ? 'Ditepis kiper! Penyelamatan penalti!' : 'Melenceng! Bola keluar!';
  pen.sub = 'done'; pen.t = 0;
  // Cek pemenang: setelah 5 ronde tiap tim, atau tak terkejar.
  const k0 = pen.kicks.filter((k) => k.team === 0).length;
  const k1 = pen.kicks.filter((k) => k.team === 1).length;
  const g0 = pen.kicks.filter((k) => k.team === 0 && k.result === 'goal').length;
  const g1 = pen.kicks.filter((k) => k.team === 1 && k.result === 'goal').length;
  const rounds = Math.max(k0, k1);
  let win = null;
  if (rounds >= 5 && k0 === k1) { if (g0 !== g1) win = g0 > g1 ? 0 : 1; }
  else if (rounds >= 3) {
    if (g0 > g1 + (5 - k1)) win = 0;
    if (g1 > g0 + (5 - k0)) win = 1;
  }
  if (win !== null) { pen.done = true; pen.winner = win; }
}

// ---- Bot: input otomatis untuk satu tim ----
export function botInput(m, team) {
  const b = m.ball;
  const hasBall = b.owner && b.owner.team === team;
  const me = hasBall ? b.owner : nearestToBall(m, team);
  if (!me) return { x: 0, y: 0, sprint: false };
  const dir = teamDir(team);
  const gx = goalX(team);
  const out = { x: 0, y: 0, sprint: false, shoot: false, pass: false, through: false, chip: false, tackle: false };
  const toGoal = Math.abs(gx - b.x);
  if (hasBall && b.owner === me) {
    // Dribel ke gawang; tembak bila dekat, oper bila ditekan.
    const presser = nearestToBall(m, 1 - team);
    const pressed = presser && dist(presser.x, presser.y, me.x, me.y) < 46;
    if (toGoal < 280 && Math.abs(me.y - GOAL_CY) < 200) { out.shoot = true; out.x = dir; out.y = clamp((GOAL_CY - me.y) / 120, -1, 1); return out; }
    if (toGoal < 400 && m.rng() < 0.006) { out.shoot = true; out.x = dir; out.y = clamp((GOAL_CY - me.y) / 160, -1, 1); return out; }
    if (pressed && m.rng() < 0.3) { out.pass = true; return out; }
    if (m.rng() < 0.02) { out.through = true; return out; }
    out.x = dir; out.y = clamp((GOAL_CY - me.y) / 260, -1, 1) * 0.7;
    out.sprint = toGoal > 320 && m.rng() < 0.6;
    return out;
  }
  if (hasBall) {
    // Rekan: lari ke posisi serang.
    const tx = me.hx + dir * 90, ty = me.hy;
    out.x = clamp((tx - me.x) / 60, -1, 1); out.y = clamp((ty - me.y) / 60, -1, 1);
    return out;
  }
  // Bertahan: yang terdekat menekan pembawa bola, sisanya ke posisi.
  const isPresser = me === nearestToBall(m, team);
  if (isPresser) {
    out.x = clamp((b.x - me.x) / 40, -1, 1); out.y = clamp((b.y - me.y) / 40, -1, 1);
    out.sprint = dist(me.x, me.y, b.x, b.y) > 120;
    if (b.owner && dist(me.x, me.y, b.owner.x, b.owner.y) < CFG.TACKLE_RANGE + 6 && m.rng() < 0.35) out.tackle = true;
    return out;
  }
  const tx = me.hx + (b.x - (P.x + P.w / 2)) * 0.28;
  const ty = me.hy + (b.y - GOAL_CY) * 0.3;
  out.x = clamp((tx - me.x) / 60, -1, 1); out.y = clamp((ty - me.y) / 60, -1, 1);
  return out;
}

// ---- Langkah simulasi utama ----
export function step(m, userInput, dt) {
  m.tick++;
  const b = m.ball;
  if (m.tickerT > 0) m.tickerT -= dt;
  m.crowd += (m.crowdTarget - m.crowd) * 0.02;
  m.crowdTarget = Math.max(30, m.crowdTarget - dt * 0.6);

  if (m.phase === 'penalty') { stepPenalty(m, userInput, dt); return; }
  if (m.phase === 'goal') {
    m.phaseT += dt; m.goalTimer -= dt;
    updateBallFree(m, dt);
    if (m.goalTimer <= 0) {
      m.phase = 'kickoff'; m.phaseT = 0;
      resetPositions(m, 1 - (m.lastGoalTeam ?? 0)); // kickoff oleh tim yang kebobolan
    }
    return;
  }
  if (m.phase === 'kickoff') {
    m.phaseT += dt;
    if (m.phaseT > 1.1) { m.phase = 'play'; m.phaseT = 0; }
    return;
  }
  if (m.phase === 'halftime') {
    m.phaseT += dt;
    if (m.phaseT > 6) { m.phase = 'kickoff'; m.phaseT = 0; }
    return;
  }
  if (m.phase === 'extratime') {
    m.phaseT += dt;
    if (m.phaseT > 1.2) { m.phase = 'play'; m.phaseT = 0; }
    return;
  }
  if (m.phase === 'fulltime' || m.phase === 'end') return;

  // Set piece: taker mengeksekusi (user: tombol; bot/headless: otomatis setelah 0.9 dtk).
  if (m.setPiece) {
    const sp = m.setPiece;
    sp.wait += dt;
    const taker = sp.taker;
    const isUserPiece = sp.team === 0 && !m.botMode;
    const doIt = isUserPiece
      ? (userInput && (userInput.shoot || userInput.pass || userInput.through))
      : sp.wait > 0.9;
    if (doIt && taker) { executeSetPiece(m, taker, userInput); return; }
    // Pemain lain diam di tempat (kecuali kiper jaga gawang).
    for (const p of m.players) {
      if (p === taker) continue;
      if (p.role === 'GK') movePlayer(m, p, clamp((ownGoalX(p.team) + teamDir(p.team) * 26 - p.x) / 40, -1, 1) * 0.3, clamp((GOAL_CY - p.y) / 40, -1, 1) * 0.3, false, dt);
    }
    return;
  }

  // --- Fase play ---
  const halfLen = m.half <= 2 ? CFG.HALF_LEN_S : CFG.EXTRA_LEN_S;
  m.clockMin += dt * (45 / halfLen);
  const halfEnd = m.half <= 2 ? 45 : 15;
  if (m.clockMin >= halfEnd) { m.clockMin = halfEnd; endHalf(m); return; }

  // Possession.
  if (b.owner) m.stats[b.owner.team].possTicks++;

  // Pilih pemain yang dikendalikan user (home): pemilik bola, atau terdekat saat bertahan.
  if (b.owner && b.owner.team === 0) m.controlled = b.owner.idx;
  else if (!b.owner || b.owner.team === 1) {
    const near = nearestToBall(m, 0);
    if (near) m.controlled = near.idx;
  }

  // Gerakkan semua pemain.
  for (const p of m.players) {
    if (p.role === 'GK') { moveGK(m, p, dt); continue; }
    let inp;
    if (p.team === 0 && p.idx === m.controlled && !m.botMode) inp = userInput || { x: 0, y: 0 };
    else inp = botInputFor(m, p);
    applyPlayerInput(m, p, inp, dt);
  }

  // Bola: dribel / bebas / tangkapan.
  if (b.owner) {
    const o = b.owner;
    b.x = o.x + o.faceX * 15; b.y = o.y + o.faceY * 15;
    b.vx = 0; b.vy = 0; b.z = 0;
  } else {
    updateBallFree(m, dt);
    // Tangkapan bola liar oleh pemain terdekat.
    if (Math.hypot(b.vx, b.vy) < 520 && b.z < 14) {
      for (const p of m.players) {
        if (p.slideT > 0 || p.stumbleT > 0) continue;
        if (dist(p.x, p.y, b.x, b.y) < 17) {
          if (b.passTarget && b.passTarget !== p && b.passTarget.team === p.team) continue;
          b.owner = p; b.lastTouch = p.team; b.shotOutcome = null; b.passTarget = null;
          b.vx = 0; b.vy = 0;
          break;
        }
      }
    }
  }

  // Kiper tangkap tembakan yang diselamatkan (kadang hanya menepis keluar → pojok).
  if (b.shotOutcome === 'saved') {
    const gk = gkOf(m, 1 - b.shotTeam);
    if (gk && dist(gk.x, gk.y, b.x, b.y) < 30) {
      if (m.rng() < 0.35) {
        // Tepisan: bola melenting menyamping melewati garis gawang (→ sepak pojok).
        b.vx = b.vx * 0.25;
        b.vy = (m.rng() < 0.5 ? -1 : 1) * (220 + m.rng() * 160);
        b.x += b.vx * 0.05; b.y += b.vy * 0.05;
      } else {
        b.owner = gk; b.shotOutcome = null; b.vx = 0; b.vy = 0; b.z = 0;
        m.say('save', { team: TEAMS[gk.team === 0 ? m.homeIdx : m.awayIdx].name });
      }
    }
  }

  checkOutOfBounds(m);
}

function stepPenalty(m, userInput, dt) {
  const pen = m.pen;
  pen.t += dt;
  if (pen.done) {
    if (pen.t > 3.5) { m.phase = 'fulltime'; m.over = true; m.winner = pen.winner; m.say('fulltime'); }
    return;
  }
  if (pen.sub === 'aim') {
    // User menendang (giliran tim 0) atau memilih arah terjangan kiper (giliran tim 1).
    if (pen.turn === 0) {
      if (userInput) {
        if (userInput.x < -0.3) pen.aimX = -1;
        else if (userInput.x > 0.3) pen.aimX = 1;
        else pen.aimX = 0;
        if (userInput.shoot || userInput.pass) { pen.sub = 'flight'; pen.t = 0; resolvePenaltyKick(m); }
      }
    } else {
      // Giliran lawan menendang: user memilih arah terjangan kiper.
      if (userInput) {
        if (userInput.x < -0.3) pen.aimX = -1;
        else if (userInput.x > 0.3) pen.aimX = 1;
        else pen.aimX = 0;
        if (userInput.shoot || userInput.pass || pen.t > 2.5) {
          // Kiper user terjun ke pen.aimX; lawan menembak acak — pakai aimX sebagai dive user.
          const shooterAim = Math.floor(m.rng() * 3) - 1;
          const shooter = m.players.find((p) => p.team === 1 && p.role === 'FW');
          let result = 'goal';
          if (m.rng() < 0.12) result = 'miss';
          else if (pen.aimX === shooterAim && m.rng() < 0.72) result = 'saved';
          pen.kicks.push({ team: 1, result, aim: shooterAim, gkDive: pen.aimX });
          if (result === 'goal') m.score[1]++;
          pen.msg = result === 'goal' ? `GOOOL penalti ${TEAMS[m.awayIdx].name}!` : result === 'saved' ? 'Ditepis kiper! Penyelamatan penalti!' : 'Melenceng! Bola keluar!';
          pen.sub = 'done'; pen.t = 0;
          const k0 = pen.kicks.filter((k) => k.team === 0).length;
          const k1 = pen.kicks.filter((k) => k.team === 1).length;
          const g0 = pen.kicks.filter((k) => k.team === 0 && k.result === 'goal').length;
          const g1 = pen.kicks.filter((k) => k.team === 1 && k.result === 'goal').length;
          const rounds = Math.max(k0, k1);
          let win = null;
          if (rounds >= 5 && k0 === k1) { if (g0 !== g1) win = g0 > g1 ? 0 : 1; }
          else if (rounds >= 3) {
            if (g0 > g1 + (5 - k1)) win = 0;
            if (g1 > g0 + (5 - k0)) win = 1;
          }
          if (win !== null) { pen.done = true; pen.winner = win; }
        }
      }
    }
    return;
  }
  if (pen.sub === 'done' || pen.sub === 'flight') {
    if (pen.t > 1.6 && !pen.done) { pen.turn = 1 - pen.turn; pen.sub = 'aim'; pen.t = 0; pen.aimX = 0; }
  }
}

function moveGK(m, gk, dt) {
  const b = m.ball;
  const gx = ownGoalX(gk.team);
  const dir = teamDir(gk.team);
  // Posisi: di garis gawang, bergeser mengikuti bola.
  const targetX = gx + dir * 16;
  const targetY = clamp(GOAL_CY + (b.y - GOAL_CY) * 0.32, GOAL_CY - CFG.GOAL_H / 2 + 8, GOAL_CY + CFG.GOAL_H / 2 - 8);
  if (gk.diveT > 0) {
    gk.x = gk.diveX; gk.y = gk.diveY;
    return;
  }
  const ax = clamp((targetX - gk.x) / 30, -1, 1);
  const ay = clamp((targetY - gk.y) / 30, -1, 1);
  movePlayer(m, gk, ax, ay, false, dt);
  // Kiper keluar menangkap bola liar di dekat gawang.
  if (!b.owner && dist(gk.x, gk.y, b.x, b.y) < 60 && Math.abs(b.x - gx) < 130) {
    movePlayer(m, gk, clamp((b.x - gk.x) / 30, -1, 1), clamp((b.y - gk.y) / 30, -1, 1), false, dt);
  }
}

function botInputFor(m, p) {
  // Bot per pemain: gunakan kebijakan tim, tapi hanya pemain relevan yang aktif.
  const b = m.ball;
  const team = p.team;
  const hasBall = b.owner && b.owner.team === team;
  if (hasBall && b.owner === p) return botInput(m, team);
  if (!hasBall && p === nearestToBall(m, team)) return botInput(m, team);
  // Pemain lain: kembali ke posisi formasi (bergeser mengikuti bola).
  const dir = teamDir(team);
  const tx = p.hx + (b.x - (P.x + P.w / 2)) * 0.26;
  const ty = p.hy + (b.y - GOAL_CY) * 0.3;
  return { x: clamp((tx - p.x) / 60, -1, 1), y: clamp((ty - p.y) / 60, -1, 1), sprint: false };
}

function applyPlayerInput(m, p, inp, dt) {
  if (!inp) inp = { x: 0, y: 0 };
  const b = m.ball;
  const isOwner = b.owner === p;
  movePlayer(m, p, inp.x || 0, inp.y || 0, !!inp.sprint, dt);
  if (p.kickCd > 0) return;
  if (isOwner) {
    if (inp.shoot) {
      // Arah tembak: mouse (diisi main.js ke inp.aimX/aimY) atau ke gawang.
      let dx, dy;
      if (inp.aimX !== undefined) { dx = inp.aimX - b.x; dy = inp.aimY - b.y; }
      else { dx = goalX(p.team) - b.x; dy = GOAL_CY - b.y + (inp.y || 0) * 60; }
      const len = Math.hypot(dx, dy) || 1;
      shootBall(m, p, dx / len, dy / len, 1, inp.chip ? 'chip' : 'shot');
      p.kickCd = 0.5;
      return;
    }
    if (inp.through) {
      const fwd = m.players.filter((q) => q.team === p.team && q !== p)
        .sort((a, c) => (c.x - p.x) * teamDir(p.team) - (a.x - p.x) * teamDir(p.team))[0];
      if (fwd) { passBall(m, p, fwd, CFG.THROUGH_SPEED, 'through'); p.kickCd = 0.4; }
      return;
    }
    if (inp.pass) {
      const target = bestPassTarget(m, p);
      if (target) { passBall(m, p, target, CFG.PASS_SPEED, 'pass'); p.kickCd = 0.35; }
      return;
    }
  } else if (inp.tackle && p.slideT <= 0) {
    p.slideT = 0.45;
    const carrier = b.owner;
    if (carrier && carrier.team !== p.team) {
      const dx = carrier.x - p.x, dy = carrier.y - p.y;
      const len = Math.hypot(dx, dy) || 1;
      p.vx = (dx / len) * 520; p.vy = (dy / len) * 520;
    }
    trySteal(m, p);
    p.kickCd = 0.8;
  }
}

function updateBallFree(m, dt) {
  const b = m.ball;
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (b.z > 0 || b.vz > 0) {
    b.z += b.vz * dt; b.vz -= 900 * dt;
    if (b.z <= 0) { b.z = 0; b.vz = 0; b.vx *= 0.7; b.vy *= 0.7; }
  }
  const f = Math.pow(CFG.FRICTION, dt * 60);
  b.vx *= f; b.vy *= f;
  if (Math.hypot(b.vx, b.vy) < 8) { b.vx = 0; b.vy = 0; }
}
