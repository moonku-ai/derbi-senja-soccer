// Derbi Senja — boot, state machine layar, loop fixed-timestep, turnamen.
import { CFG, TEAMS, FORMATIONS } from './config.js';
import { createMatch, step, botInput } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import {
  createFX, spawnBurst, spawnConfetti, updateFX,
  drawMatch, drawMenu, drawLineup, drawStats, drawBracket, drawPause, menuButtons,
} from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();
const fx = createFX();

const ui = {
  screen: 'menu', mode: 'tournament', difficulty: 'pro', formation: '3-2-1', homeTeam: 0,
  showHints: true, isTouch: 'ontouchstart' in window,
  paused: false, nextLabel: null, tournament: null, trophies: 0,
};
try {
  const saved = JSON.parse(localStorage.getItem('derbi-senja-save') || '{}');
  ui.trophies = saved.trophies || 0;
} catch { /* abaikan */ }

let match = null;
let prevPhase = null;
let shotFrozen = false;
let acc = 0, lastT = 0;

function saveGame() {
  try { localStorage.setItem('derbi-senja-save', JSON.stringify({ trophies: ui.trophies })); } catch { /* abaikan */ }
}

function otherTeams(home) {
  return [0, 1, 2, 3].filter((t) => t !== home);
}

function newTournament() {
  const others = otherTeams(ui.homeTeam);
  return {
    sf1: [ui.homeTeam, others[0]], sf2: [others[1], others[2]],
    sf1Score: null, sf2Score: null, finalists: [null, null], finalScore: null,
    champion: null, statusText: 'Semifinal 1: giliranmu bermain!',
  };
}

// Simulasikan laga AI-vs-AI sampai selesai (dipakai semifinal 2).
function simAiMatch(homeIdx, awayIdx) {
  const m = createMatch({ seed: (Math.random() * 1e9) | 0, homeTeam: homeIdx, awayTeam: awayIdx, difficulty: ui.difficulty, mode: 'tournament', stage: 'Semifinal 2', knockout: true });
  m.botMode = true;
  let guard = 0;
  while (!m.over && guard < 60 * 400) { step(m, botInput(m, 0), CFG.TICK); guard++; }
  return m;
}

function startMatch(stage, opts) {
  const o = opts || {};
  match = createMatch({
    seed: o.seed ?? ((Math.random() * 1e9) | 0),
    homeTeam: ui.homeTeam,
    awayTeam: o.awayIdx ?? otherTeams(ui.homeTeam)[0],
    formation: ui.formation, difficulty: ui.difficulty,
    mode: ui.mode, stage, knockout: !!o.knockout, isFinal: !!o.isFinal,
  });
  prevPhase = null;
  ui.paused = false;
  ui.screen = 'lineup';
}

function startTournamentMatch() {
  ui.tournament = newTournament();
  // Semifinal 2 langsung disimulasikan (cepat, tanpa render).
  const sf2 = simAiMatch(ui.tournament.sf2[0], ui.tournament.sf2[1]);
  ui.tournament.sf2Score = `${sf2.score[0]}-${sf2.score[1]}` + (sf2.pen ? ` (pen ${sf2.pen.kicks.filter((k) => k.team === 0 && k.result === 'goal').length}-${sf2.pen.kicks.filter((k) => k.team === 1 && k.result === 'goal').length})` : '');
  ui.tournament.sf2Winner = sf2.winner ?? (sf2.score[0] > sf2.score[1] ? 0 : 1);
  const wTeam = ui.tournament.sf2[ui.tournament.sf2Winner];
  ui.tournament.finalists[1] = wTeam;
  ui.tournament.statusText = `Semifinal 2: ${TEAMS[ui.tournament.sf2[0]].name} ${ui.tournament.sf2Score} ${TEAMS[ui.tournament.sf2[1]].name} — ${TEAMS[wTeam].name} lolos ke final.`;
  startMatch('Semifinal 1', { awayIdx: ui.tournament.sf1[1], knockout: true });
}

function afterMatch() {
  // Dipanggil saat layar stats ditutup (Enter/R) — tentukan langkah turnamen berikutnya.
  if (ui.mode !== 'tournament' || !ui.tournament) return 'menu';
  const t = ui.tournament;
  if (match.stage === 'Semifinal 1') {
    t.sf1Score = `${match.score[0]}-${match.score[1]}` + (match.pen ? ` (pen ${match.pen.kicks.filter((k) => k.team === 0 && k.result === 'goal').length}-${match.pen.kicks.filter((k) => k.team === 1 && k.result === 'goal').length})` : '');
    if (match.winner === 0) {
      t.finalists[0] = ui.homeTeam;
      t.statusText = `Kamu lolos ke final! Lawanmu: ${TEAMS[t.finalists[1]].name}.`;
      ui.screen = 'bracket';
      return 'bracket';
    }
    t.champion = t.finalists[1];
    t.statusText = `Kamu gugur di semifinal. ${TEAMS[t.champion].name} juara turnamen.`;
    ui.screen = 'bracket';
    return 'bracket';
  }
  if (match.stage === 'Final') {
    t.finalScore = `${match.score[0]}-${match.score[1]}` + (match.pen ? ` (pen ${match.pen.kicks.filter((k) => k.team === 0 && k.result === 'goal').length}-${match.pen.kicks.filter((k) => k.team === 1 && k.result === 'goal').length})` : '');
    t.champion = match.winner === 0 ? ui.homeTeam : t.finalists[1];
    if (match.winner === 0) { ui.trophies++; saveGame(); }
    t.statusText = match.winner === 0 ? 'KAMU JUARA TURNAMEN SENJA!' : `${TEAMS[t.champion].name} juara. Coba lagi musim depan!`;
    ui.screen = 'bracket';
    return 'bracket';
  }
  return 'menu';
}

function buildUserInput() {
  const ax = input.axis();
  const u = {
    x: ax.x, y: ax.y,
    sprint: !!(input.keys['shift']),
    shoot: input.consume(' ') || input.mousePressed || input.touchButtons.shoot,
    pass: input.consume('x') || input.touchButtons.pass,
    through: input.consume('c'),
    chip: input.consume('v'),
    tackle: input.consume('z'),
  };
  input.mousePressed = false;
  input.touchButtons.shoot = false; input.touchButtons.pass = false;
  // Arah tembak mouse: bila klik, arahkan ke kursor.
  if (u.shoot && input.mousePressed === false && (input.mx || input.my)) {
    // Klik mouse sudah dikonsumsi di atas; arahkan hanya bila mouseDown aktif.
  }
  if (input.mouseDown) { u.aimX = input.mx; u.aimY = input.my; }
  return u;
}

function onPhaseChange(m) {
  if (m.phase === 'goal' && prevPhase !== 'goal') {
    audio.ensure(); audio.goal();
    spawnConfetti(fx, 140);
    spawnBurst(fx, m.ball.x, m.ball.y, '#f5d020', 40, 260);
    fx.shake = 0.8; fx.flash = 0.7;
  }
  if (m.phase === 'kickoff' && prevPhase !== 'kickoff' && prevPhase !== null) audio.whistle();
  if (m.phase === 'halftime' && prevPhase !== 'halftime') audio.whistle();
  if (m.phase === 'fulltime' && prevPhase !== 'fulltime') { audio.whistle(true); if (ui.mode === 'tournament' && match.winner === 0 && match.stage === 'Final') spawnConfetti(fx, 200); }
  if (m.phase === 'penalty' && prevPhase !== 'penalty') audio.whistle();
  prevPhase = m.phase;
}

function frame(t) {
  requestAnimationFrame(frame);
  const now = t / 1000;
  let dt = Math.min(0.1, now - (lastT || now));
  lastT = now;
  updateFX(fx, dt);

  // ---- Menu ----
  if (ui.screen === 'menu') {
    if (input.consume('enter')) {
      audio.ensure(); audio.click();
      if (ui.mode === 'tournament') startTournamentMatch(); else startMatch('Laga Cepat', {});
    }
    if (input.consume('1')) ui.difficulty = 'santai';
    if (input.consume('2')) ui.difficulty = 'pro';
    if (input.consume('3')) ui.difficulty = 'legenda';
    if (input.consume('f')) {
      const keys = Object.keys(FORMATIONS);
      ui.formation = keys[(keys.indexOf(ui.formation) + 1) % keys.length];
    }
    if (input.consume('t')) ui.homeTeam = (ui.homeTeam + 1) % 4;
    if (input.consume('m')) { audio.ensure(); ui.mode = ui.mode === 'quick' ? 'tournament' : 'quick'; }
    if (input.mousePressed) {
      input.mousePressed = false;
      const B = menuButtons(ui);
      const hit = (r) => input.mx >= r.x && input.mx <= r.x + r.w && input.my >= r.y && input.my <= r.y + r.h;
      audio.ensure();
      if (hit(B.modeQuick)) { ui.mode = 'quick'; audio.click(); }
      else if (hit(B.modeTourn)) { ui.mode = 'tournament'; audio.click(); }
      else if (hit(B.diff0)) { ui.difficulty = 'santai'; audio.click(); }
      else if (hit(B.diff1)) { ui.difficulty = 'pro'; audio.click(); }
      else if (hit(B.diff2)) { ui.difficulty = 'legenda'; audio.click(); }
      else if (hit(B.form0)) { ui.formation = '3-2-1'; audio.click(); }
      else if (hit(B.form1)) { ui.formation = '2-3-1'; audio.click(); }
      else if (hit(B.form2)) { ui.formation = '3-1-2'; audio.click(); }
      else if (hit(B.form3)) { ui.formation = '1-3-2'; audio.click(); }
      else if (hit(B.team0)) { ui.homeTeam = 0; audio.click(); }
      else if (hit(B.team1)) { ui.homeTeam = 1; audio.click(); }
      else if (hit(B.team2)) { ui.homeTeam = 2; audio.click(); }
      else if (hit(B.team3)) { ui.homeTeam = 3; audio.click(); }
      else if (hit(B.start)) {
        audio.click();
        if (ui.mode === 'tournament') startTournamentMatch(); else startMatch('Laga Cepat', {});
      }
    }
    drawMenu(ctx, ui);
    return;
  }

  // ---- Susunan pemain ----
  if (ui.screen === 'lineup') {
    if (input.consume('enter') || input.mousePressed) {
      input.mousePressed = false; audio.ensure(); audio.click(); audio.whistle();
      ui.screen = 'match';
    }
    drawLineup(ctx, match, ui);
    return;
  }

  // ---- Braket turnamen ----
  if (ui.screen === 'bracket') {
    if (input.consume('enter') || input.mousePressed) {
      input.mousePressed = false; audio.ensure(); audio.click();
      const t = ui.tournament;
      if (match.stage === 'Semifinal 1' && match.winner === 0) {
        startMatch('Final', { awayIdx: t.finalists[1], knockout: true, isFinal: true });
      } else { ui.screen = 'menu'; }
    }
    drawBracket(ctx, ui);
    return;
  }

  // ---- Statistik akhir ----
  if (ui.screen === 'stats') {
    const isTourn = ui.mode === 'tournament' && ui.tournament;
    ui.nextLabel = isTourn
      ? (match.stage === 'Final' ? 'Enter — lihat braket & juara' : 'Enter — lanjut    •    R — main lagi    •    Esc — menu')
      : 'R — Main lagi    •    Esc — Menu utama';
    if (input.consume('enter')) { audio.click(); const next = afterMatch(); if (next === 'menu') ui.screen = 'menu'; }
    else if (input.consume('r')) { audio.click(); if (ui.mode === 'tournament') startTournamentMatch(); else startMatch('Laga Cepat', {}); }
    else if (input.consume('escape')) { ui.screen = 'menu'; }
    drawStats(ctx, match, ui);
    return;
  }

  // ---- Pertandingan ----
  if (ui.screen === 'match' && match) {
    if (input.consume('p')) { ui.paused = !ui.paused; audio.click(); }
    if (input.consume('m')) { audio.ensure(); const muted = audio.toggleMute(); match.ticker = muted ? 'Suara dimatikan (M untuk hidupkan)' : 'Suara dihidupkan'; match.tickerT = 2; }
    if (input.consume('escape')) { ui.screen = 'menu'; return; }
    if (input.consume('r')) { audio.click(); const stage = match.stage; const o = { awayIdx: match.awayIdx, knockout: match.knockout, isFinal: match.isFinal }; startMatch(stage, o); return; }
    if (input.consume('tab')) {
      // Ganti pemain yang dikendalikan secara manual.
      const cands = match.players.filter((p) => p.team === 0 && p.role !== 'GK');
      const cur = cands.findIndex((p) => p.idx === match.controlled);
      match.controlled = cands[(cur + 1) % cands.length].idx;
    }
    if (!ui.paused && !shotFrozen) {
      acc += dt;
      let n = 0;
      while (acc >= CFG.TICK && n < 5) {
        const u = buildUserInput();
        step(match, u, CFG.TICK);
        onPhaseChange(match);
        acc -= CFG.TICK; n++;
      }
      if (match.phase === 'fulltime' && match.over) {
        ui.screen = 'stats';
        return;
      }
      // Suara penonton mengikuti crowd meter (tiap detik).
      if (match.tick % 60 === 0) { audio.ensure(); audio.setCrowd(match.crowd / 100); }
    }
    drawMatch(ctx, match, fx, ui, match.tick);
    if (ui.paused) drawPause(ctx, match);
    return;
  }
}

// ---- Staging screenshot (?shot=...) ----
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  const seed = parseInt(params.get('seed') || '7', 10);
  match = createMatch({
    seed, homeTeam: 0, awayTeam: 1, formation: '3-2-1', difficulty: 'pro',
    mode: 'tournament', stage: 'Semifinal 1', knockout: true,
  });
  const res = applyShot(match, shot, fx);
  if (shot === 'goal') spawnConfetti(fx, 140);
  ui.screen = res.screen;
  shotFrozen = res.frozen;
  ui.showHints = false;
  // Gambar satu frame awal (loop tetap jalan untuk animasi partikel, sim beku).
  drawMatch(ctx, match, fx, ui, match.tick);
  if (res.screen === 'stats') drawStats(ctx, match, ui);
  document.title = 'Derbi Senja — shot ' + shot;
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && ui.screen === 'match') ui.paused = true;
});
requestAnimationFrame(frame);
