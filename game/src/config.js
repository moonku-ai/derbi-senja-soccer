// Derbi Senja — konfigurasi & data tim. Semua angka tuning ada di sini.
export const CFG = {
  W: 1280, H: 480,
  PITCH: { x: 30, y: 34, w: 1220, h: 412 }, // lapangan (canvas 1280x480)
  GOAL_H: 132,          // lebar mulut gawang (px)
  GOAL_DEPTH: 26,
  PLAYER_R: 11,
  BALL_R: 6,
  HALF_LEN_S: 100,      // 1 babak = 100 detik nyata (jam 0-45')
  EXTRA_LEN_S: 30,      // extra time per babak
  TICK: 1 / 60,
  FRICTION: 0.985,      // bola per tick (60Hz)
  BALL_MAX_SPEED: 780,
  SHOT_SPEED: 640,
  PASS_SPEED: 420,
  THROUGH_SPEED: 520,
  CHIP_SPEED: 380,
  TACKLE_RANGE: 26,
  STEAL_RANGE: 20,
  SPRINT_MULT: 1.32,
  STAMINA_DRAIN_SPRINT: 9,   // per detik
  STAMINA_REGEN: 4.5,
  STAMINA_MIN_SPEED: 0.62,   // faktor kecepatan saat stamina habis
  FOUL_CHANCE_SLIDE: 0.12,
  GK_DIVE_SPEED: 560,
  MAX_PARTICLES: 500,
};

export const TEAMS = [
  { id: 'garuda', name: 'Garuda Senja', short: 'GRD', color: '#e8442e', dark: '#8f1d10', kit: '#f5d020', rating: 82 },
  { id: 'elang', name: 'Elang Biru', short: 'ELG', color: '#2e6fe8', dark: '#123a7d', kit: '#ffffff', rating: 80 },
  { id: 'macan', name: 'Macan Putih', short: 'MAC', color: '#f2f2f2', dark: '#8a8a8a', kit: '#111111', rating: 78 },
  { id: 'naga', name: 'Naga Merah', short: 'NAG', color: '#c1121f', dark: '#6d0a12', kit: '#ffd23e', rating: 84 },
];

// Nama pemain kampung (asli, bukan pemain sungguhan).
const NAMES = [
  'Budi', 'Agus', 'Slamet', 'Joko', 'Rudi', 'Dedi', 'Andi', 'Fajar', 'Rizky', 'Hendra',
  'Yoga', 'Eko', 'Tono', 'Bambang', 'Wawan', 'Irfan', 'Dimas', 'Galih', 'Putra', 'Arif',
  'Sigit', 'Hadi', 'Rian', 'Bagas', 'Fikri', 'Ilham', 'Raka', 'Doni',
];
const ROLES = ['GK', 'DF', 'DF', 'MF', 'MF', 'FW', 'FW'];

// Formasi: posisi relatif (0..1 dari gawang sendiri) per peran, untuk 7 pemain.
export const FORMATIONS = {
  '3-2-1': { label: '3-2-1 Seimbang', spots: [[0.06, 0.5], [0.24, 0.22], [0.24, 0.5], [0.24, 0.78], [0.48, 0.3], [0.48, 0.7], [0.72, 0.5]] },
  '2-3-1': { label: '2-3-1 Menyerang', spots: [[0.06, 0.5], [0.22, 0.3], [0.22, 0.7], [0.46, 0.2], [0.46, 0.5], [0.46, 0.8], [0.74, 0.5]] },
  '3-1-2': { label: '3-1-2 Dua Striker', spots: [[0.06, 0.5], [0.24, 0.22], [0.24, 0.5], [0.24, 0.78], [0.5, 0.5], [0.74, 0.32], [0.74, 0.68]] },
  '1-3-2': { label: '1-3-2 Sayap Lebar', spots: [[0.06, 0.5], [0.22, 0.5], [0.45, 0.16], [0.45, 0.5], [0.45, 0.84], [0.74, 0.32], [0.74, 0.68]] },
};

export function buildSquad(teamIdx, rng) {
  // rng: fungsi () => [0,1). Atribut 55-92, GK lebih lambat tapi refleks tinggi.
  const used = new Set();
  const players = [];
  for (let i = 0; i < 7; i++) {
    let name = NAMES[Math.floor(rng() * NAMES.length)];
    while (used.has(name)) name = NAMES[Math.floor(rng() * NAMES.length)];
    used.add(name);
    const base = TEAMS[teamIdx].rating;
    const jitter = () => Math.round((rng() * 14 - 7));
    players.push({
      name,
      role: ROLES[i],
      spd: Math.max(52, Math.min(95, base - 6 + jitter() + (ROLES[i] === 'FW' ? 4 : 0))),
      sht: Math.max(50, Math.min(95, base - 8 + jitter() + (ROLES[i] === 'FW' ? 8 : 0))),
      sta: Math.max(55, Math.min(95, base - 4 + jitter())),
    });
  }
  return players;
}

export const COMMENTARY = {
  kickoff: ['Peluit dibunyikan! Derbi Senja dimulai!', 'Bola bergulir, kedua tim langsung menekan!', 'Suasana kampung membara malam ini!'],
  goal: ['GOOOL! {team} mencetak gol!', 'GOOOL! Tendangan keras tak terbendung!', 'GOOOL! Penonton meledak! {scorer} namanya bergema!'],
  save: ['Penyelamatan gemilang kiper {team}!', 'Kiper terbang! Bola ditepis keluar!', 'Tepisan krusial di depan gawang!'],
  shot: ['Tembakan keras {team}!', 'Peluang emas! Bola meluncur ke gawang!'],
  foul: ['Pelanggaran! Wasit meniup peluit.', 'Tekel keras, tendangan bebas untuk {team}.'],
  corner: ['Tendangan sudut untuk {team}.', 'Bola mati di sudut lapangan, semua naik!'],
  halftime: ['Babak pertama usai. Istirahat sejenak.', 'Peluit turun minum dibunyikan.'],
  fulltime: ['Peluit panjang! Pertandingan berakhir!', 'Laga usai! Terima kasih penonton!'],
  sub: ['Pergantian pemain: {name} masuk, segar bugar.', 'Pelatih memasukkan tenaga baru: {name}.'],
  penalty: ['Adu penalti! Jantung berdegup kencang.', 'Penalti penentu! Semua mata tertuju ke titik putih.'],
  tackle: ['Tekel bersih! Bola direbut {team}.', 'Rebutan sengit di tengah lapangan!'],
  pass: ['Umpan terobosan cantik!', 'Operan satu-dua mengalir deras.'],
};

export function pick(arr, rng) { return arr[Math.floor(rng() * arr.length)]; }
export function fill(template, vars) {
  return template.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}
