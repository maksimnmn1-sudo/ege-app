// Дополнительные «живые» штуки: звуки, конфетти, тосты, достижения, тема, отсчёт до ЕГЭ.
// Ничего не требует сервера.

// ---------- звуки (синтез через WebAudio, без файлов) ----------
let actx = null;
function audio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  actx = actx || new AC();
  if (actx.state === 'suspended') actx.resume();
  return actx;
}

function tone(freq, start, dur, type = 'sine', vol = 0.14) {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

const SOUNDS = {
  correct: () => { tone(660, 0, 0.12); tone(880, 0.09, 0.18); },
  wrong:   () => { tone(220, 0, 0.18, 'sawtooth', 0.09); tone(165, 0.12, 0.25, 'sawtooth', 0.09); },
  win:     () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.22, 'triangle')),
  unlock:  () => [784, 988, 1175].forEach((f, i) => tone(f, i * 0.09, 0.2, 'sine', 0.16)),
  tick:    () => tone(900, 0, 0.05, 'square', 0.04)
};

export function playSound(name, storage) {
  if (storage && storage.soundOn === false) return;
  try { SOUNDS[name]?.(); } catch { /* звук необязателен */ }
}

// ---------- конфетти ----------
export function confetti(power = 1) {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:3000;';
  const dpr = window.devicePixelRatio || 1;
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const colors = ['#ffc21f', '#7c5cff', '#ff7eb6', '#3b7bff', '#25c28b', '#ff8a4c'];
  const n = Math.round(90 * power);
  const parts = Array.from({ length: n }, () => ({
    x: window.innerWidth / 2 + (Math.random() - 0.5) * 80,
    y: window.innerHeight * 0.45,
    vx: (Math.random() - 0.5) * 12,
    vy: -Math.random() * 12 - 4,
    size: 5 + Math.random() * 6,
    rot: Math.random() * 6,
    vr: (Math.random() - 0.5) * 0.4,
    color: colors[Math.floor(Math.random() * colors.length)]
  }));

  const t0 = performance.now();
  (function frame(now) {
    const age = now - t0;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    parts.forEach(p => {
      p.vy += 0.35;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - age / 1800);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    });
    if (age < 1800) requestAnimationFrame(frame);
    else canvas.remove();
  })(t0);
}

// ---------- тосты ----------
const toastQueue = [];
let toastBusy = false;

export function showToast(text, icon = '🏆') {
  toastQueue.push({ text, icon });
  if (!toastBusy) nextToast();
}

function nextToast() {
  const item = toastQueue.shift();
  if (!item) { toastBusy = false; return; }
  toastBusy = true;
  const el = document.createElement('div');
  el.className = 'pf-toast';
  el.innerHTML = `<span class="pf-toast-icon">${item.icon}</span><span>${item.text}</span>`;
  document.body.appendChild(el);
  setTimeout(() => el.classList.add('out'), 2300);
  setTimeout(() => { el.remove(); nextToast(); }, 2700);
}

// ---------- достижения и одежда ----------
export const ACHIEVEMENTS = [
  { id: 'first',   icon: '👣', title: 'Первый шаг',          desc: 'Ответь на первую карточку',     test: s => s.totalSwipes >= 1 },
  { id: 's50',     icon: '📚', title: 'Разогрев',            desc: 'Реши 50 карточек',              test: s => s.totalSwipes >= 50,  outfit: 'headphones' },
  { id: 's200',    icon: '🎓', title: 'Эрудит',              desc: 'Реши 200 карточек',             test: s => s.totalSwipes >= 200, outfit: 'bow' },
  { id: 'streak3', icon: '🔥', title: 'Три дня подряд',      desc: 'Серия 3 дня',                   test: s => s.streakDays >= 3,    outfit: 'glasses' },
  { id: 'streak7', icon: '👑', title: 'Неделя без пропусков', desc: 'Серия 7 дней',                 test: s => s.streakDays >= 7,    outfit: 'crown' },
  { id: 'combo5',  icon: '⚡', title: 'Комбо x5',            desc: '5 верных ответов подряд',       test: s => s.bestCombo >= 5,     outfit: 'beanie' },
  { id: 'combo10', icon: '🌪', title: 'Комбо x10',           desc: '10 верных ответов подряд',      test: s => s.bestCombo >= 10 },
  { id: 'goal',    icon: '🎯', title: 'Цель дня',            desc: 'Выполни дневную цель',          test: s => !!s.goalDoneDate },
  { id: 'share',   icon: '🎁', title: 'Друг Пушистика',      desc: 'Поделись приложением',          test: s => !!s.shareDate },
  { id: 'exam',    icon: '📝', title: 'Первый экзамен',      desc: 'Пройди мини-экзамен',           test: s => s.examsDone >= 1 },
  { id: 'exam90',  icon: '🏆', title: 'Отличник',            desc: 'Набери 90% в мини-экзамене',    test: s => s.examBestPct >= 90 }
];

export const OUTFITS = [
  { id: 'none',       icon: '🙂', title: 'Без аксессуаров', need: null },
  { id: 'headphones', icon: '🎧', title: 'Наушники',        need: 's50' },
  { id: 'glasses',    icon: '👓', title: 'Очки',            need: 'streak3' },
  { id: 'beanie',     icon: '🧢', title: 'Шапка',           need: 'combo5' },
  { id: 'bow',        icon: '🎀', title: 'Бабочка',         need: 's200' },
  { id: 'crown',      icon: '👑', title: 'Корона',          need: 'streak7' }
];

// Возвращает список только что открытых достижений (и помечает их в storage)
export function checkAchievements(storage) {
  storage.achievements = storage.achievements || {};
  const fresh = [];
  ACHIEVEMENTS.forEach(a => {
    if (!storage.achievements[a.id] && a.test(storage)) {
      storage.achievements[a.id] = Date.now();
      fresh.push(a);
    }
  });
  return fresh;
}

export function isOutfitUnlocked(storage, outfit) {
  return !outfit.need || !!storage.achievements?.[outfit.need];
}

// ---------- тема ----------
export function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'light');
  const tg = window.Telegram?.WebApp;
  if (tg?.platform && tg.platform !== 'unknown' && tg.isVersionAtLeast?.('6.1')) {
    try { tg.setHeaderColor?.(theme === 'dark' ? '#15112e' : '#f3edff'); } catch { /* не критично */ }
  }
}

// ---------- отсчёт до ЕГЭ ----------
export function daysUntil(dateStr) {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T09:00:00`);
  if (isNaN(target)) return null;
  return Math.ceil((target - new Date()) / 86400000);
}

export function pluralDays(n) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a >= 11 && a <= 14) return 'дней';
  if (b === 1) return 'день';
  if (b >= 2 && b <= 4) return 'дня';
  return 'дней';
}
