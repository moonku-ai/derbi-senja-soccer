// Sim headless Derbi Senja: AI-vs-AI (kedua tim bot) per difficulty.
// node test-balance.mjs — keluar: skor tiap laga + rata-rata gol.
import { createMatch, step, botInput } from './game/src/world.js';
import { CFG } from './game/src/config.js';

const diffs = ['santai', 'pro', 'legenda'];
for (const diff of diffs) {
  const results = [];
  for (let s = 0; s < 5; s++) {
    const m = createMatch({ seed: 100 + s * 17, homeTeam: 0, awayTeam: 1, difficulty: diff, mode: 'quick', stage: 'Laga Cepat' });
    m.botMode = true;
    let guard = 0;
    while (!m.over && guard < 60 * 400) { step(m, botInput(m, 0), CFG.TICK); guard++; }
    if (!m.over) { console.log(diff, 'seed', 100 + s * 17, 'TIDAK SELESAI phase=', m.phase, 'half=', m.half, 'clock=', m.clockMin.toFixed(1)); continue; }
    results.push(m.score);
    const poss = m.stats[0].possTicks + m.stats[1].possTicks;
    console.log(diff, 'seed', 100 + s * 17, `skor ${m.score[0]}-${m.score[1]}`, `shots ${m.stats[0].shots}-${m.stats[1].shots}`, `passes ${m.stats[0].passes}-${m.stats[1].passes}`, `poss ${Math.round(m.stats[0].possTicks / poss * 100)}%`, `fouls ${m.stats[0].fouls}-${m.stats[1].fouls}`, `corners ${m.stats[0].corners}-${m.stats[1].corners}`, `ticks=${m.tick}`);
  }
  if (results.length) {
    const gh = results.reduce((a, r) => a + r[0], 0) / results.length;
    const ga = results.reduce((a, r) => a + r[1], 0) / results.length;
    console.log(`>> ${diff}: rata-rata home ${gh.toFixed(1)} — away ${ga.toFixed(1)} (n=${results.length})`);
  }
}
// Uji turnamen: semifinal 1 + penalti bila seri.
const tm = createMatch({ seed: 555, homeTeam: 0, awayTeam: 2, difficulty: 'pro', mode: 'tournament', stage: 'Semifinal 1', knockout: true });
tm.botMode = true;
let g = 0;
while (!tm.over && g < 60 * 500) { step(tm, botInput(tm, 0), CFG.TICK); g++; }
console.log('turnamen SF1:', tm.score, 'phase=', tm.phase, 'winner=', tm.winner, 'pen=', tm.pen ? tm.pen.kicks.length + ' tendangan' : 'tidak ada', 'ticks=', tm.tick);
