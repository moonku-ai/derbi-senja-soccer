// Derbi Senja — rendering Canvas 2D (semua gambar digambar kode, tanpa aset).
import { CFG, TEAMS, FORMATIONS } from './config.js';
import { clamp, lerp } from './random.js';

const P = CFG.PITCH;
const GOAL_CY = P.y + P.h / 2;

// ---- Partikel ----
export function createFX() {
  return { parts: [], shake: 0, flash: 0 };
}
export function spawnBurst(fx, x, y, color, n, speed = 160) {
  for (let i = 0; i < n; i++) {
    if (fx.parts.length >= CFG.MAX_PARTICLES) return;
    const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8);
    fx.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.7 + Math.random() * 0.8, max: 1.5, color, size: 2 + Math.random() * 3, grav: 320 });
  }
}
export function spawnConfetti(fx, n = 120) {
  const colors = ['#f5d020', '#e8442e', '#2e6fe8', '#ffffff', '#ff8c42'];
  for (let i = 0; i < n; i++) {
    if (fx.parts.length >= CFG.MAX_PARTICLES) return;
    fx.parts.push({ x: Math.random() * CFG.W, y: -10 - Math.random() * 60, vx: (Math.random() - 0.5) * 40, vy: 60 + Math.random() * 90, life: 2.5 + Math.random(), max: 3.5, color: colors[i % colors.length], size: 3 + Math.random() * 3, grav: 26, spin: Math.random() * 6 });
  }
}
export function updateFX(fx, dt) {
  for (const p of fx.parts) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.grav || 0) * dt; p.vx *= 0.99;
  }
  fx.parts = fx.parts.filter((p) => p.life > 0);
  fx.shake = Math.max(0, fx.shake - dt * 2.2);
  fx.flash = Math.max(0, fx.flash - dt * 1.5);
}

// ---- Gambar dasar ----
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function drawPitch(ctx, m, tick) {
  // Langit senja di sekeliling lapangan + tribun.
  const sky = ctx.createLinearGradient(0, 0, 0, CFG.H);
  sky.addColorStop(0, '#2b1a4e'); sky.addColorStop(0.45, '#7a2d5e'); sky.addColorStop(0.75, '#e8643c'); sky.addColorStop(1, '#f5a623');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, CFG.W, CFG.H);
  // Matahari terbenam.
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath(); ctx.arc(1120, 52, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,217,122,0.25)';
  ctx.beginPath(); ctx.arc(1120, 52, 44, 0, Math.PI * 2); ctx.fill();
  // Tribun: strip penonton di atas & bawah lapangan.
  for (const sy of [0, CFG.H - 16]) {
    ctx.fillStyle = '#1c1233'; ctx.fillRect(0, sy, CFG.W, 16);
    for (let x = 4; x < CFG.W; x += 9) {
      const bob = Math.sin((tick + x) * 0.15) * (m.crowd > 80 ? 2 : 0.6);
      ctx.fillStyle = ['#e8442e', '#f5d020', '#2e6fe8', '#ffffff', '#ff8c42'][(x / 9 | 0) % 5];
      ctx.fillRect(x, sy + 5 + bob, 5, 7);
    }
  }
  // Lampu sorot.
  ctx.fillStyle = 'rgba(255,255,220,0.10)';
  ctx.beginPath(); ctx.moveTo(90, 0); ctx.lineTo(300, 0); ctx.lineTo(560, P.y + P.h); ctx.lineTo(240, P.y + P.h); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(980, 0); ctx.lineTo(1190, 0); ctx.lineTo(1040, P.y + P.h); ctx.lineTo(720, P.y + P.h); ctx.closePath(); ctx.fill();
  // Papan iklan.
  ctx.fillStyle = '#101018';
  ctx.fillRect(0, P.y - 16, CFG.W, 14);
  ctx.fillStyle = '#f5d020'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('DERBI SENJA  •  MAKE.FUN  •  SEPAK BOLA KAMPUNG  •  GARUDA vs ELANG  •  TURNAMEN SENJA', 12, P.y - 9);

  // Rumput: strip vertikal.
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3d9b4f' : '#358a45';
    ctx.fillRect(P.x + (i * P.w) / 12, P.y, P.w / 12 + 1, P.h);
  }
  // Garis lapangan.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
  ctx.strokeRect(P.x, P.y, P.w, P.h);
  ctx.beginPath(); ctx.moveTo(P.x + P.w / 2, P.y); ctx.lineTo(P.x + P.w / 2, P.y + P.h); ctx.stroke();
  ctx.beginPath(); ctx.arc(P.x + P.w / 2, GOAL_CY, 58, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(P.x + P.w / 2, GOAL_CY, 3, 0, Math.PI * 2); ctx.fill();
  for (const side of [0, 1]) {
    const gx = side === 0 ? P.x : P.x + P.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 130), GOAL_CY - 105, 130, 210); // kotak penalti
    ctx.strokeRect(Math.min(gx, gx + dir * 52), GOAL_CY - 58, 52, 116);   // kotak gawang
    ctx.beginPath(); ctx.arc(gx + dir * 92, GOAL_CY, 3, 0, Math.PI * 2); ctx.fill(); // titik penalti
  }
  // Gawang (jaring).
  for (const side of [0, 1]) {
    const gx = side === 0 ? P.x : P.x + P.w;
    const dir = side === 0 ? -1 : 1;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx + (dir < 0 ? -CFG.GOAL_DEPTH : 0), GOAL_CY - CFG.GOAL_H / 2, CFG.GOAL_DEPTH, CFG.GOAL_H);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.strokeRect(gx + (dir < 0 ? -CFG.GOAL_DEPTH : 0), GOAL_CY - CFG.GOAL_H / 2, CFG.GOAL_DEPTH, CFG.GOAL_H);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(gx + dir * (i * CFG.GOAL_DEPTH) / 4 * -1 * 0 + (dir < 0 ? -i * 6 : i * 6), GOAL_CY - CFG.GOAL_H / 2); ctx.lineTo(gx + (dir < 0 ? -i * 6 : i * 6), GOAL_CY + CFG.GOAL_H / 2); ctx.stroke();
    }
  }
}

function drawPlayer(ctx, m, p, tick) {
  const team = TEAMS[p.team === 0 ? m.homeIdx : m.awayIdx];
  const isControlled = m.controlled === p.idx && p.team === 0 && m.phase !== 'penalty';
  const hasBall = m.ball.owner === p;
  const bob = p.slideT > 0 ? 0 : Math.sin(tick * 0.12 + p.idx * 1.7 + p.team * 3) * 0.8;
  // Bayangan.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + CFG.PLAYER_R + 2, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
  // Ring pemain aktif / pemilik bola.
  if (isControlled) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(p.x, p.y + bob, CFG.PLAYER_R + 5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(p.x - 5, p.y - CFG.PLAYER_R - 12 + bob); ctx.lineTo(p.x + 5, p.y - CFG.PLAYER_R - 12 + bob); ctx.lineTo(p.x, p.y - CFG.PLAYER_R - 5 + bob); ctx.closePath(); ctx.fill();
  } else if (hasBall) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(p.x, p.y + bob, CFG.PLAYER_R + 3, 0, Math.PI * 2); ctx.stroke();
  }
  // Badan.
  const grad = ctx.createRadialGradient(p.x - 3, p.y - 4 + bob, 2, p.x, p.y + bob, CFG.PLAYER_R + 2);
  grad.addColorStop(0, team.color); grad.addColorStop(1, team.dark);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(p.x, p.y + bob, CFG.PLAYER_R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = team.kit; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(p.x, p.y + bob, CFG.PLAYER_R, 0, Math.PI * 2); ctx.stroke();
  // Nomor.
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.idx + 1), p.x, p.y + bob + 0.5);
  // Arah hadap.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(p.x, p.y + bob); ctx.lineTo(p.x + p.faceX * (CFG.PLAYER_R + 5), p.y + bob + p.faceY * (CFG.PLAYER_R + 5)); ctx.stroke();
  // Bar stamina (tipis, di bawah pemain).
  const w = 22;
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(p.x - w / 2, p.y + CFG.PLAYER_R + 5, w, 3);
  ctx.fillStyle = p.stamina > 50 ? '#7be382' : p.stamina > 25 ? '#f5d020' : '#e8442e';
  ctx.fillRect(p.x - w / 2, p.y + CFG.PLAYER_R + 5, (w * p.stamina) / 100, 3);
  // Nama pemain yang dikendalikan.
  if (isControlled) {
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 11px sans-serif';
    ctx.fillText(p.name.toUpperCase(), p.x, p.y - CFG.PLAYER_R - 20 + bob);
  }
  // Kiper: sarung tangan (titik kuning).
  if (p.role === 'GK') {
    ctx.fillStyle = '#f5d020';
    ctx.beginPath(); ctx.arc(p.x - 7, p.y + bob, 2.5, 0, Math.PI * 2); ctx.arc(p.x + 7, p.y + bob, 2.5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBall(ctx, m) {
  const b = m.ball;
  const shScale = 1 - clamp(b.z / 220, 0, 0.6);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(b.x, b.y + 4, 6 * shScale + 2, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(b.x, b.y - b.z, CFG.BALL_R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#222'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(b.x, b.y - b.z, CFG.BALL_R, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(b.x - 2, b.y - b.z - 1, 1.8, 0, Math.PI * 2); ctx.arc(b.x + 2.5, b.y - b.z + 1.5, 1.5, 0, Math.PI * 2); ctx.fill();
}

// ---- HUD ----
function drawHUD(ctx, m, ui) {
  const home = TEAMS[m.homeIdx], away = TEAMS[m.awayIdx];
  const cx = CFG.W / 2;
  // Panel skor (dua baris: skor, lalu jam + babak + tahap).
  ctx.fillStyle = 'rgba(10,10,24,0.88)';
  rr(ctx, cx - 210, 2, 420, 40, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1; rr(ctx, cx - 210, 2, 420, 40, 8); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = home.color; ctx.fillText(home.short, cx - 168, 14);
  ctx.fillStyle = '#ffffff'; ctx.fillText(`${m.score[0]}  -  ${m.score[1]}`, cx, 14);
  ctx.fillStyle = away.color; ctx.fillText(away.short, cx + 168, 14);
  ctx.font = 'bold 11px sans-serif'; ctx.fillStyle = '#f5d020';
  ctx.fillText(`${m.clockLabel()}  •  ${m.half <= 2 ? 'Babak ' + m.half : 'Extra ' + (m.half - 2)}  •  ${m.stage}`, cx, 31);
  // Crowd meter (kanan atas).
  ctx.fillStyle = 'rgba(10,10,24,0.8)'; rr(ctx, CFG.W - 178, 4, 170, 30, 8); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('PENONTON', CFG.W - 170, 13);
  ctx.fillStyle = 'rgba(255,255,255,0.2)'; rr(ctx, CFG.W - 170, 19, 120, 8, 4); ctx.fill();
  ctx.fillStyle = m.crowd > 75 ? '#ff8c42' : '#f5d020';
  rr(ctx, CFG.W - 170, 19, (120 * m.crowd) / 100, 8, 4); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.fillText(Math.round(m.crowd) + '%', CFG.W - 44, 23);
  // Statistik mini (kiri atas).
  const s0 = m.stats[0], s1 = m.stats[1];
  const poss0 = m.stats[0].possTicks + m.stats[1].possTicks > 0
    ? Math.round((m.stats[0].possTicks / (m.stats[0].possTicks + m.stats[1].possTicks)) * 100) : 50;
  ctx.fillStyle = 'rgba(10,10,24,0.8)'; rr(ctx, 8, 4, 232, 30, 8); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`TEMB ${s0.shots}-${s1.shots}  •  BOLA ${poss0}%-${100 - poss0}%  •  SDT ${s0.corners}-${s1.corners}`, 16, 13);
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = '10px sans-serif';
  ctx.fillText(`Operan ${s0.passes}-${s1.passes}  •  Tekel ${s0.tackles}-${s1.tackles}`, 16, 25);
  // Stamina pemain aktif (kiri bawah).
  const cp = m.players[m.controlled];
  if (cp && (m.phase === 'play' || m.phase === 'goal')) {
    ctx.fillStyle = 'rgba(10,10,24,0.8)'; rr(ctx, 8, CFG.H - 40, 210, 32, 8); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`${cp.name}  •  ${cp.role}  •  SPD ${cp.spd} SHT ${cp.sht}`, 16, CFG.H - 28);
    ctx.fillStyle = 'rgba(255,255,255,0.2)'; rr(ctx, 16, CFG.H - 20, 130, 7, 3); ctx.fill();
    ctx.fillStyle = cp.stamina > 50 ? '#7be382' : cp.stamina > 25 ? '#f5d020' : '#e8442e';
    rr(ctx, 16, CFG.H - 20, (130 * cp.stamina) / 100, 7, 3); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = '10px sans-serif';
    ctx.fillText('STAMINA', 152, CFG.H - 16);
  }
  // Ticker komentar (tengah bawah).
  if (m.tickerT > 0) {
    ctx.font = 'bold 12px sans-serif';
    const text = m.ticker.length > 84 ? m.ticker.slice(0, 81) + '…' : m.ticker;
    ctx.fillStyle = 'rgba(10,10,24,0.85)';
    const tw = Math.min(760, 24 + ctx.measureText('♪ ' + text).width);
    rr(ctx, cx - tw / 2, CFG.H - 34, tw, 24, 12); ctx.fill();
    ctx.fillStyle = '#ffd97a'; ctx.textAlign = 'center';
    ctx.fillText('♪ ' + text, cx, CFG.H - 21);
  }
  // Hint kontrol (kanan bawah, memudar).
  if (ui.showHints && m.tick < 60 * 14) {
    ctx.fillStyle = 'rgba(10,10,24,0.75)'; rr(ctx, CFG.W - 268, CFG.H - 40, 260, 32, 8); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.font = '10px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('WASD gerak • Shift sprint • Spasi tembak', CFG.W - 260, CFG.H - 28);
    ctx.fillText('X oper • C terobosan • V chip • Z tekel • P jeda', CFG.W - 260, CFG.H - 16);
  }
  // Panah aim saat set piece / tembakan bebas.
  if (m.setPiece && m.setPiece.type === 'freekick') {
    const b = m.ball, dir = m.setPiece.team === 0 ? 1 : -1;
    ctx.strokeStyle = '#f5d020'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x + dir * 130, GOAL_CY + (m.aim?.y || 0) * 60); ctx.stroke();
    ctx.setLineDash([]);
  }
  // Hint eksekusi set piece untuk tim user.
  if (m.setPiece && m.setPiece.team === 0) {
    const label = { freekick: 'TENDANGAN BEBAS — Spasi tembak / X oper', corner: 'TENDANGAN SUDUT — Spasi / X untuk eksekusi', throwin: 'LEMPARAN KE DALAM — X untuk oper', goalkick: 'TENDANGAN GAWANG — X untuk oper' }[m.setPiece.type] || '';
    ctx.fillStyle = 'rgba(10,10,24,0.85)';
    const tw = 24 + ctx.measureText(label).width;
    rr(ctx, CFG.W / 2 - tw / 2, 44, tw, 24, 12); ctx.fill();
    ctx.fillStyle = '#f5d020'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(label, CFG.W / 2, 57);
  }
  // Overlay fase.
  if (m.phase === 'kickoff') {
    centerLabel(ctx, 'KICK-OFF', `${m.half <= 2 ? 'Babak ' + m.half : 'Extra Time'} — ${TEAMS[m.kickoffTeam === 0 ? m.homeIdx : m.awayIdx].name} memulai`);
  } else if (m.phase === 'halftime') {
    centerLabel(ctx, 'TURUN MINUM', `${TEAMS[m.homeIdx].name} ${m.score[0]} - ${m.score[1]} ${TEAMS[m.awayIdx].name}`);
  } else if (m.phase === 'goal') {
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, CFG.W, CFG.H);
    ctx.textAlign = 'center';
    ctx.font = 'bold 64px sans-serif'; ctx.fillStyle = '#f5d020';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 8;
    ctx.strokeText('GOOOL!', cx, 200); ctx.fillText('GOOOL!', cx, 200);
    ctx.font = 'bold 20px sans-serif'; ctx.fillStyle = '#ffffff';
    ctx.fillText(`${m.goalScorer ? m.goalScorer + '  •  ' : ''}${TEAMS[m.lastGoalTeam === 0 ? m.homeIdx : m.awayIdx].name}  ${m.score[0]} - ${m.score[1]}`, cx, 240);
  } else if (m.phase === 'penalty') {
    drawPenalty(ctx, m);
  } else if (m.phase === 'fulltime') {
    // Layar akhir digambar main.js (stats screen) — di sini hanya banner.
    centerLabel(ctx, 'PELUIT PANJANG', `${TEAMS[m.homeIdx].name} ${m.score[0]} - ${m.score[1]} ${TEAMS[m.awayIdx].name}`);
  }
}

function centerLabel(ctx, big, small) {
  const cx = CFG.W / 2;
  ctx.fillStyle = 'rgba(10,10,24,0.72)'; ctx.fillRect(0, 150, CFG.W, 96);
  ctx.textAlign = 'center';
  ctx.font = 'bold 40px sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText(big, cx, 190);
  ctx.font = '16px sans-serif'; ctx.fillStyle = '#ffd97a';
  ctx.fillText(small, cx, 222);
}

function drawPenalty(ctx, m) {
  const pen = m.pen;
  const cx = CFG.W / 2;
  ctx.fillStyle = 'rgba(10,10,24,0.82)'; ctx.fillRect(0, 120, CFG.W, 190);
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px sans-serif'; ctx.fillStyle = '#f5d020';
  ctx.fillText('ADU PENALTI', cx, 152);
  ctx.font = '15px sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText(pen.msg, cx, 180);
  // Skor penalti: 5 lingkaran per tim.
  for (let t = 0; t < 2; t++) {
    ctx.font = 'bold 13px sans-serif'; ctx.fillStyle = TEAMS[t === 0 ? m.homeIdx : m.awayIdx].color;
    ctx.fillText(TEAMS[t === 0 ? m.homeIdx : m.awayIdx].short, cx - 190 + t * 330, 210);
    for (let i = 0; i < 5; i++) {
      const k = pen.kicks.filter((kk) => kk.team === t)[i];
      const x = cx - 150 + t * 330 + i * 26;
      ctx.beginPath(); ctx.arc(x, 210, 9, 0, Math.PI * 2);
      ctx.fillStyle = !k ? 'rgba(255,255,255,0.2)' : k.result === 'goal' ? '#7be382' : '#e8442e';
      ctx.fill();
      if (k) { ctx.fillStyle = '#101018'; ctx.font = 'bold 10px sans-serif'; ctx.fillText(k.result === 'goal' ? '✓' : '✗', x, 211); }
    }
  }
  if (!pen.done) {
    ctx.font = '14px sans-serif'; ctx.fillStyle = '#ffd97a';
    ctx.fillText(pen.turn === 0
      ? 'Giliranmu menendang: ← → pilih sudut, SPASI untuk menembak'
      : 'Giliran lawan menendang: ← → pilih arah terjangan kiper, SPASI siap!', cx, 250);
    // Indikator arah.
    const ax = cx + pen.aimX * 70;
    ctx.fillStyle = '#f5d020';
    ctx.beginPath(); ctx.moveTo(ax, 268); ctx.lineTo(ax - 8, 282); ctx.lineTo(ax + 8, 282); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.strokeRect(cx - 100, 258, 200, 34);
  } else {
    ctx.font = 'bold 20px sans-serif'; ctx.fillStyle = '#7be382';
    ctx.fillText(`${TEAMS[pen.winner === 0 ? m.homeIdx : m.awayIdx].name} MENANG ADU PENALTI!`, cx, 250);
  }
}

// ---- Layar menu / susunan / statistik / braket ----
export function menuButtons(ui) {
  // Rect tombol menu (dipakai render + hit-test klik).
  return {
    modeQuick: { x: 330, y: 168, w: 290, h: 52, id: 'mode-quick' },
    modeTourn: { x: 660, y: 168, w: 290, h: 52, id: 'mode-tourn' },
    diff0: { x: 330, y: 250, w: 200, h: 44, id: 'diff-santai' },
    diff1: { x: 545, y: 250, w: 200, h: 44, id: 'diff-pro' },
    diff2: { x: 760, y: 250, w: 200, h: 44, id: 'diff-legenda' },
    form0: { x: 330, y: 322, w: 150, h: 40, id: 'form-3-2-1' },
    form1: { x: 490, y: 322, w: 150, h: 40, id: 'form-2-3-1' },
    form2: { x: 650, y: 322, w: 150, h: 40, id: 'form-3-1-2' },
    form3: { x: 810, y: 322, w: 150, h: 40, id: 'form-1-3-2' },
    team0: { x: 330, y: 392, w: 150, h: 40, id: 'team-0' },
    team1: { x: 490, y: 392, w: 150, h: 40, id: 'team-1' },
    team2: { x: 650, y: 392, w: 150, h: 40, id: 'team-2' },
    team3: { x: 810, y: 392, w: 150, h: 40, id: 'team-3' },
    start: { x: 490, y: 440 - 6, w: 300, h: 30, id: 'start' },
  };
}

export function drawMenu(ctx, ui) {
  const sky = ctx.createLinearGradient(0, 0, 0, CFG.H);
  sky.addColorStop(0, '#241640'); sky.addColorStop(0.5, '#6e2a58'); sky.addColorStop(1, '#e8643c');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, CFG.W, CFG.H);
  // Lapangan mini hiasan bawah.
  ctx.fillStyle = '#2f7d3e'; ctx.fillRect(0, 420, CFG.W, 60);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.strokeRect(60, 428, CFG.W - 120, 44);
  ctx.beginPath(); ctx.arc(CFG.W / 2, 450, 22, 0, Math.PI * 2); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = 'bold 58px sans-serif'; ctx.fillStyle = '#f5d020';
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 8;
  ctx.strokeText('DERBI SENJA', CFG.W / 2, 92); ctx.fillText('DERBI SENJA', CFG.W / 2, 92);
  ctx.font = 'bold 19px sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText('7 lawan 7  •  Turnamen Kampung  •  Adu Penalti  •  Suara Penonton', CFG.W / 2, 126);
  ctx.font = '14px sans-serif'; ctx.fillStyle = '#ffd97a';
  ctx.fillText('Sepak bola jalanan di bawah lampu sorot — kalahkan tiga tim kampung dan angkat trofi!', CFG.W / 2, 150);

  const B = menuButtons(ui);
  const btn = (r, label, active, sub) => {
    ctx.fillStyle = active ? '#f5d020' : 'rgba(10,10,24,0.82)';
    rr(ctx, r.x, r.y, r.w, r.h, 9); ctx.fill();
    ctx.strokeStyle = active ? '#ffffff' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = active ? 2.5 : 1;
    rr(ctx, r.x, r.y, r.w, r.h, 9); ctx.stroke();
    ctx.fillStyle = active ? '#101018' : '#ffffff';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + (sub ? -6 : 1));
    if (sub) { ctx.font = '11px sans-serif'; ctx.fillStyle = active ? '#333' : 'rgba(255,255,255,0.7)'; ctx.fillText(sub, r.x + r.w / 2, r.y + r.h / 2 + 12); }
  };
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff'; ctx.font = 'bold 13px sans-serif';
  ctx.fillText('MODE', 330, 160);
  btn(B.modeQuick, '⚽  LAGA CEPAT', ui.mode === 'quick', 'Satu pertandingan');
  btn(B.modeTourn, '🏆  TURNAMEN SENJA', ui.mode === 'tournament', 'Semifinal → Final');
  ctx.fillText('KESULITAN  (1 / 2 / 3)', 330, 242);
  btn(B.diff0, 'Santai', ui.difficulty === 'santai');
  btn(B.diff1, 'Pro', ui.difficulty === 'pro');
  btn(B.diff2, 'Legenda', ui.difficulty === 'legenda');
  ctx.fillText('FORMASI  (F untuk ganti)', 330, 314);
  Object.keys(FORMATIONS).forEach((k, i) => btn(B['form' + i], k, ui.formation === k, FORMATIONS[k].label.split(' ')[1]));
  ctx.fillText('TIMMU  (T untuk ganti)', 330, 384);
  TEAMS.forEach((t, i) => btn(B['team' + i], t.name.split(' ')[0], ui.homeTeam === i, `Rating ${t.rating}`));
  btn(B.start, '▶  MULAI PERTANDINGAN  (Enter)', true);
  ctx.textAlign = 'center'; ctx.font = '12px sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('WASD/Arrows gerak  •  Shift sprint  •  Spasi tembak  •  X oper  •  C terobosan  •  V chip  •  Z tekel  •  P jeda  •  M bisu', CFG.W / 2, 470);
}

export function drawLineup(ctx, m, ui) {
  ctx.fillStyle = 'rgba(16,12,32,0.96)'; ctx.fillRect(0, 0, CFG.W, CFG.H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px sans-serif'; ctx.fillStyle = '#f5d020';
  ctx.fillText('SUSUNAN PEMAIN', CFG.W / 2, 56);
  ctx.font = '16px sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText(`${m.stage}  •  Formasi ${m.formationKey}  •  Kesulitan ${m.difficulty}`, CFG.W / 2, 84);
  const drawTeam = (teamIdx, x0, label) => {
    const team = TEAMS[teamIdx];
    ctx.textAlign = 'left';
    ctx.font = 'bold 18px sans-serif'; ctx.fillStyle = team.color;
    ctx.fillText(`${team.name}  (${team.short})`, x0, 120);
    ctx.fillStyle = '#ffffff'; ctx.font = '12px sans-serif';
    ctx.fillText('Rating ' + team.rating, x0 + 260, 120);
    const squad = m.players.filter((p) => p.team === (teamIdx === m.homeIdx ? 0 : 1));
    squad.forEach((p, i) => {
      const y = 140 + i * 38;
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; rr(ctx, x0, y, 380, 32, 6); ctx.fill();
      ctx.fillStyle = team.color;
      ctx.beginPath(); ctx.arc(x0 + 18, y + 16, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(String(p.idx + 1), x0 + 18, y + 17);
      ctx.textAlign = 'left'; ctx.font = 'bold 13px sans-serif';
      ctx.fillText(`${p.name}  •  ${p.role}`, x0 + 38, y + 14);
      // Bar atribut SPD / SHT / STA.
      const bars = [['SPD', p.spd, '#7be382'], ['SHT', p.sht, '#ff8c42'], ['STA', p.staAttr, '#5ec8f5']];
      bars.forEach(([lab, val, col], bi) => {
        const bx = x0 + 38 + bi * 112;
        ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = '9px sans-serif';
        ctx.fillText(lab, bx, y + 26);
        ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(bx + 26, y + 20, 62, 6);
        ctx.fillStyle = col; ctx.fillRect(bx + 26, y + 20, (62 * val) / 100, 6);
      });
    });
  };
  drawTeam(m.homeIdx, 90, 'home');
  drawTeam(m.awayIdx, 800, 'away');
  ctx.textAlign = 'center'; ctx.font = 'bold 17px sans-serif'; ctx.fillStyle = '#f5d020';
  ctx.fillText('▶  TEKAN ENTER / KLIK UNTUK KICK-OFF', CFG.W / 2, 448);
  ctx.font = '12px sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('Dua pemain paling lelah diganti pemain segar saat turun minum.', CFG.W / 2, 470);
}

export function drawStats(ctx, m, ui) {
  ctx.fillStyle = 'rgba(16,12,32,0.95)'; ctx.fillRect(0, 0, CFG.W, CFG.H);
  const home = TEAMS[m.homeIdx], away = TEAMS[m.awayIdx];
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px sans-serif'; ctx.fillStyle = '#f5d020';
  ctx.fillText(m.mode === 'tournament' ? m.stage + ' — HASIL AKHIR' : 'HASIL AKHIR', CFG.W / 2, 52);
  ctx.font = 'bold 44px sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText(`${home.short}  ${m.score[0]} - ${m.score[1]}  ${away.short}`, CFG.W / 2, 108);
  ctx.font = '16px sans-serif'; ctx.fillStyle = '#ffd97a';
  const verdict = m.winner === 0 ? `${home.name} MENANG!` : m.winner === 1 ? `${away.name} menang. Coba lagi!` : 'IMBANG!';
  ctx.fillText(verdict, CFG.W / 2, 136);
  if (m.pen && m.pen.kicks.length) {
    const g0 = m.pen.kicks.filter((k) => k.team === 0 && k.result === 'goal').length;
    const g1 = m.pen.kicks.filter((k) => k.team === 1 && k.result === 'goal').length;
    ctx.fillStyle = '#ffffff'; ctx.font = '14px sans-serif';
    ctx.fillText(`Adu penalti ${g0} - ${g1}`, CFG.W / 2, 158);
  }
  // Tabel statistik.
  const s0 = m.stats[0], s1 = m.stats[1];
  const poss0 = s0.possTicks + s1.possTicks > 0 ? Math.round((s0.possTicks / (s0.possTicks + s1.possTicks)) * 100) : 50;
  const rows = [
    ['Tembakan', s0.shots, s1.shots], ['Tepat sasaran', s0.onTarget, s1.onTarget],
    ['Operan', s0.passes, s1.passes], ['Tekel berhasil', s0.tackles, s1.tackles],
    ['Pelanggaran', s0.fouls, s1.fouls], ['Tendangan sudut', s0.corners, s1.corners],
    ['Penguasaan bola', poss0 + '%', (100 - poss0) + '%'],
  ];
  ctx.font = 'bold 14px sans-serif';
  rows.forEach(([label, a, b], i) => {
    const y = 188 + i * 26;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.02)';
    ctx.fillRect(330, y - 16, 620, 24);
    ctx.fillStyle = home.color; ctx.textAlign = 'right'; ctx.fillText(String(a), 480, y);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.fillText(label, 640, y);
    ctx.fillStyle = away.color; ctx.textAlign = 'left'; ctx.fillText(String(b), 800, y);
  });
  // Log kejadian terakhir.
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffd97a'; ctx.font = 'bold 13px sans-serif';
  ctx.fillText('JALANNYA PERTANDINGAN', 330, 392);
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '12px sans-serif';
  m.events.slice(-4).forEach((e, i) => ctx.fillText(`${e.min}  ${e.text}`, 330, 410 + i * 15));
  ctx.textAlign = 'center'; ctx.font = 'bold 16px sans-serif'; ctx.fillStyle = '#f5d020';
  const next = ui.nextLabel || 'R — Main lagi    •    Esc — Menu utama';
  ctx.fillText(next, CFG.W / 2, 470);
}

export function drawBracket(ctx, ui) {
  ctx.fillStyle = 'rgba(16,12,32,0.96)'; ctx.fillRect(0, 0, CFG.W, CFG.H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px sans-serif'; ctx.fillStyle = '#f5d020';
  ctx.fillText('🏆  TURNAMEN SENJA', CFG.W / 2, 60);
  ctx.font = '16px sans-serif'; ctx.fillStyle = '#ffffff';
  const t = ui.tournament;
  const row = (y, label, a, b, score) => {
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; rr(ctx, 340, y, 600, 46, 8); ctx.fill();
    ctx.textAlign = 'left'; ctx.font = 'bold 15px sans-serif'; ctx.fillStyle = '#ffd97a';
    ctx.fillText(label, 360, y + 28);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${TEAMS[a].name}  vs  ${TEAMS[b].name}`, 520, y + 28);
    ctx.textAlign = 'right'; ctx.fillStyle = '#7be382';
    ctx.fillText(score || '—', 920, y + 28);
  };
  row(110, 'SEMIFINAL 1', t.sf1[0], t.sf1[1], t.sf1Score);
  row(170, 'SEMIFINAL 2', t.sf2[0], t.sf2[1], t.sf2Score);
  row(240, 'FINAL', t.finalists[0], t.finalists[1], t.finalScore);
  ctx.textAlign = 'center'; ctx.font = 'bold 18px sans-serif'; ctx.fillStyle = '#ffffff';
  if (t.champion !== null && t.champion !== undefined) {
    ctx.fillStyle = '#f5d020';
    ctx.fillText(`🏆  JUARA TURNAMEN: ${TEAMS[t.champion].name}!`, CFG.W / 2, 340);
    ctx.font = '15px sans-serif'; ctx.fillStyle = '#ffffff';
    ctx.fillText('Trofi Derbi Senja dibawa pulang ke kampung!', CFG.W / 2, 368);
  } else {
    ctx.fillText(t.statusText || 'Menunggu hasil semifinal…', CFG.W / 2, 340);
  }
  ctx.font = 'bold 16px sans-serif'; ctx.fillStyle = '#f5d020';
  ctx.fillText('▶  TEKAN ENTER UNTUK LANJUT', CFG.W / 2, 440);
}

export function drawPause(ctx, m) {
  ctx.fillStyle = 'rgba(8,8,20,0.72)'; ctx.fillRect(0, 0, CFG.W, CFG.H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 40px sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText('JEDA', CFG.W / 2, 150);
  ctx.font = '15px sans-serif'; ctx.fillStyle = '#ffd97a';
  ctx.fillText('P — lanjut    •    R — mulai ulang    •    Esc — menu utama    •    M — bisu', CFG.W / 2, 190);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 14px sans-serif';
  ctx.fillText('KEJADIAN TERAKHIR', CFG.W / 2, 240);
  ctx.font = '13px sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.9)';
  m.events.slice(-6).forEach((e, i) => ctx.fillText(`${e.min}  ${e.text}`, CFG.W / 2, 266 + i * 20));
}

// Gambar satu frame pertandingan lengkap.
export function drawMatch(ctx, m, fx, ui, tick) {
  ctx.save();
  if (fx.shake > 0) ctx.translate((Math.random() - 0.5) * fx.shake * 8, (Math.random() - 0.5) * fx.shake * 8);
  drawPitch(ctx, m, tick);
  // Urutkan pemain berdasarkan y (yang bawah digambar belakangan).
  const sorted = [...m.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, m, p, tick);
  drawBall(ctx, m);
  // Partikel.
  for (const p of fx.parts) {
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  if (fx.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${fx.flash * 0.25})`; ctx.fillRect(0, 0, CFG.W, CFG.H); }
  drawHUD(ctx, m, ui);
  // Tombol sentuh (hanya bila perangkat sentuh).
  if (ui.isTouch) {
    ctx.fillStyle = 'rgba(10,10,24,0.6)';
    rr(ctx, CFG.W - 220, CFG.H - 110, 100, 60, 10); ctx.fill();
    rr(ctx, CFG.W - 110, CFG.H - 110, 100, 60, 10); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('TEMBAK', CFG.W - 170, CFG.H - 76);
    ctx.fillText('OPER', CFG.W - 60, CFG.H - 76);
  }
}
