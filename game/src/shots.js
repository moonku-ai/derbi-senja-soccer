// Staging screenshot deterministik: ?shot=play|attack|goal|end&seed=N
// Menjalankan simulasi bot-vs-bot sampai keadaan tengah aksi yang diinginkan,
// lalu membekukan (main.js tidak lagi melangkah saat shot aktif).
import { CFG } from './config.js';
import { step, botInput } from './world.js';

const P = CFG.PITCH;

function runBotTicks(m, n) {
  m.botMode = true;
  for (let i = 0; i < n; i++) {
    step(m, botInput(m, 0), CFG.TICK);
    if (m.over) break;
  }
}

export function applyShot(m, kind, fx) {
  m.botMode = true; // staging: semua set piece dieksekusi otomatis
  if (kind === 'play') {
    // Main ~35 detik: bola hidup di tengah lapangan.
    runBotTicks(m, 60 * 35);
    m.phase = 'play';
    return { screen: 'match', frozen: true };
  }
  if (kind === 'attack') {
    // Cari momen: pemain home menguasai bola di sepertiga akhir, atau tembakan melayang.
    for (let i = 0; i < 60 * 170; i++) {
      step(m, botInput(m, 0), CFG.TICK);
      const b = m.ball;
      const attacking = b.owner && b.owner.team === 0 && b.x > P.x + P.w - 380;
      const flyingShot = !b.owner && b.shotOutcome && b.shotTeam === 0 && b.x > P.x + P.w - 420;
      if (attacking || flyingShot) break;
      if (m.over) break;
    }
    m.phase = 'play';
    return { screen: 'match', frozen: true };
  }
  if (kind === 'goal') {
    // Cari gol home; bila tak kunjung gol dalam 170 dtk, paksa keadaan gol.
    let scored = false;
    for (let i = 0; i < 60 * 170; i++) {
      const before = m.score[0];
      step(m, botInput(m, 0), CFG.TICK);
      if (m.score[0] > before) { scored = true; break; }
      if (m.over) break;
    }
    if (!scored) {
      m.score[0] = 1; m.lastGoalTeam = 0;
      m.goalScorer = 'Budi';
      m.phase = 'goal'; m.phaseT = 0; m.goalTimer = 2.4;
      m.setPiece = null; // bersihkan set piece basi bila gol dipaksa
      m.ball.x = P.x + P.w - 30; m.ball.y = P.y + P.h / 2; m.ball.owner = null;
    } else {
      m.goalTimer = 2.4; // bekukan di tengah selebrasi
    }
    if (fx) { fx.shake = 0.7; fx.flash = 0.6; }
    return { screen: 'match', frozen: true };
  }
  if (kind === 'end') {
    // Mainkan laga penuh sampai peluit panjang.
    for (let i = 0; i < 60 * 260; i++) {
      step(m, botInput(m, 0), CFG.TICK);
      if (m.over) break;
    }
    if (!m.over) { m.phase = 'fulltime'; m.over = true; m.winner = m.score[0] >= m.score[1] ? 0 : 1; }
    return { screen: 'stats', frozen: true };
  }
  return { screen: 'match', frozen: false };
}
