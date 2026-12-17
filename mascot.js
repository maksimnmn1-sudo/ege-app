// Пушистик — маскот приложения. Рисуется в SVG (прозрачный фон), у него есть настроения.
// Использование: mascotSVG('happy') → строка с <svg>. mountMascots() заполняет все [data-mascot].

let uid = 0;

const MOODS = {
  idle:  { pupil: [0, 2],   mouth: 'smile',  brows: false, blush: false },
  happy: { pupil: [0, -3],  mouth: 'grin',   brows: false, blush: true  },
  sad:   { pupil: [0, 7],   mouth: 'frown',  brows: 'sad', blush: false, tear: true },
  think: { pupil: [-7, -5], mouth: 'small',  brows: 'think', blush: false },
  wow:   { pupil: [0, 0],   mouth: 'o',      brows: false, blush: false },
  sleepy:{ pupil: [0, 8],   mouth: 'small',  brows: 'sad', blush: false, lids: true }
};

function mouthPath(kind) {
  switch (kind) {
    case 'grin':
      return '<path d="M80 118 Q100 146 120 118 Z" fill="#7a1f2b" stroke="#5a1520" stroke-width="2.5" stroke-linejoin="round"/>' +
             '<path d="M88 130 Q100 138 112 130 Q100 126 88 130Z" fill="#ff8aa0"/>';
    case 'frown':
      return '<path d="M86 130 Q100 116 114 130" fill="none" stroke="#6b2a14" stroke-width="4" stroke-linecap="round"/>';
    case 'small':
      return '<ellipse cx="100" cy="124" rx="5" ry="4" fill="#6b1f2b"/>';
    case 'o':
      return '<ellipse cx="100" cy="125" rx="6.5" ry="8" fill="#6b1f2b"/>';
    default: // smile
      return '<path d="M88 120 Q100 130 112 120" fill="none" stroke="#6b2a14" stroke-width="4" stroke-linecap="round"/>';
  }
}

export function mascotSVG(mood = 'idle', { legs = true } = {}) {
  const m = MOODS[mood] || MOODS.idle;
  const id = `pf${++uid}`;
  const [px, py] = m.pupil;

  const eye = (cx) => `
    <ellipse cx="${cx}" cy="88" rx="22" ry="24" fill="#fff" stroke="#e4dff0" stroke-width="1.5"/>
    <circle cx="${cx + px}" cy="${88 + py}" r="9" fill="#2a1710"/>
    <circle cx="${cx + px + 3}" cy="${88 + py - 3.5}" r="3" fill="#fff"/>
    ${m.lids ? `<path d="M${cx - 22} 88 Q${cx} 70 ${cx + 22} 88 L${cx + 22} 60 L${cx - 22} 60Z" fill="#f6b21a"/>` : ''}`;

  let brows = '';
  if (m.brows === 'sad') {
    brows = '<path d="M56 62 L84 70" stroke="#b36a12" stroke-width="5" stroke-linecap="round"/>' +
            '<path d="M144 62 L116 70" stroke="#b36a12" stroke-width="5" stroke-linecap="round"/>';
  } else if (m.brows === 'think') {
    brows = '<path d="M58 64 Q70 56 84 62" fill="none" stroke="#b36a12" stroke-width="5" stroke-linecap="round"/>' +
            '<path d="M116 66 L142 66" stroke="#b36a12" stroke-width="5" stroke-linecap="round"/>';
  }

  const blush = m.blush
    ? '<ellipse cx="62" cy="116" rx="11" ry="7" fill="#ff7a59" opacity="0.45"/><ellipse cx="138" cy="116" rx="11" ry="7" fill="#ff7a59" opacity="0.45"/>'
    : '';
  const tear = m.tear
    ? '<path d="M138 108 Q144 120 138 126 Q132 120 138 108Z" fill="#7ec8ff" stroke="#fff" stroke-width="1.5"/>'
    : '';

  const legsSvg = legs ? `
    <g class="pf-legs">
      <rect x="78" y="160" width="9" height="74" rx="4.5" fill="#e6b98a"/>
      <rect x="113" y="160" width="9" height="74" rx="4.5" fill="#e6b98a"/>
      <g>
        <path d="M64 236 Q64 226 80 226 L90 226 Q96 238 96 246 L96 252 L64 252Z" fill="#fff" stroke="#2f5bd8" stroke-width="3" stroke-linejoin="round"/>
        <rect x="64" y="246" width="32" height="7" rx="3" fill="#2f5bd8"/>
        <path d="M72 230 L80 226" stroke="#2f5bd8" stroke-width="3" stroke-linecap="round"/>
        <path d="M70 238 l3 7 l-6 -4.5 h7 l-6 4.5z" fill="#ffc83d"/>
      </g>
      <g>
        <path d="M136 236 Q136 226 120 226 L110 226 Q104 238 104 246 L104 252 L136 252Z" fill="#fff" stroke="#2f5bd8" stroke-width="3" stroke-linejoin="round"/>
        <rect x="104" y="246" width="32" height="7" rx="3" fill="#2f5bd8"/>
        <path d="M130 230 L120 226" stroke="#2f5bd8" stroke-width="3" stroke-linecap="round"/>
        <path d="M130 238 l3 7 l-6 -4.5 h7 l-6 4.5z" fill="#ffc83d"/>
      </g>
    </g>` : '';

  const vb = legs ? '0 0 200 262' : '0 0 200 190';

  return `
<svg class="pf-svg pf-${mood}" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <radialGradient id="${id}-g" cx="42%" cy="35%" r="75%">
      <stop offset="0%" stop-color="#ffe45c"/>
      <stop offset="55%" stop-color="#ffc21f"/>
      <stop offset="100%" stop-color="#f59a0c"/>
    </radialGradient>
    <filter id="${id}-f" x="-15%" y="-15%" width="130%" height="130%">
      <feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="2" seed="3" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="13" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="8" result="g"/>
      <feColorMatrix in="g" type="matrix" values="0 0 0 0 0.75  0 0 0 0 0.4  0 0 0 0 0  0 0 0 1.6 -0.55" result="speck"/>
      <feComposite in="speck" in2="d" operator="in" result="sp"/>
      <feMerge><feMergeNode in="d"/><feMergeNode in="sp"/></feMerge>
    </filter>
  </defs>
  <ellipse cx="100" cy="${legs ? 256 : 180}" rx="52" ry="5" fill="rgba(60,30,120,.16)"/>
  ${legsSvg}
  <g class="pf-body">
    <circle cx="100" cy="100" r="80" fill="url(#${id}-g)" filter="url(#${id}-f)"/>
    ${eye(72)}${eye(128)}
    ${brows}${blush}${mouthPath(m.mouth)}${tear}
  </g>
</svg>`;
}

export function setMascot(el, mood, opts) {
  if (!el) return;
  el.innerHTML = mascotSVG(mood, opts);
  el.dataset.mood = mood;
}

export function mountMascots(root = document) {
  root.querySelectorAll('[data-mascot]').forEach(el => {
    setMascot(el, el.dataset.mascot, { legs: el.dataset.legs !== 'false' });
  });
}
