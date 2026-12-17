// Stylized vector busts, drawn from each character's palette.
const cache = {};
export function portrait(id, c, mood = 0) {
  const key = id + mood; if (cache[key]) return cache[key];
  const { skin, hair, style, top, col, extra = [] } = c;
  const hairBack = {
    long: `<path d="M58 70 Q50 140 62 196 L138 196 Q150 140 142 70 Q100 30 58 70Z" fill="${hair}"/>`,
    curls: `<g fill="${hair}">${[[60, 80], [140, 80], [56, 110], [144, 110], [62, 140], [138, 140], [70, 56], [130, 56], [100, 42], [84, 46], [116, 46]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="20"/>`).join('')}</g>`,
    braids: `<path d="M64 80 L60 190 L72 190 L76 90Z M136 80 L140 190 L128 190 L124 90Z" fill="${hair}"/>`,
    bun: `<circle cx="100" cy="40" r="18" fill="${hair}"/>`,
  }[style] || '';
  const hairFront = {
    crop: `<path d="M66 78 Q70 44 100 42 Q132 44 134 78 Q124 60 100 60 Q76 60 66 78Z" fill="${hair}"/>`,
    long: `<path d="M64 84 Q66 44 100 42 Q136 44 136 84 Q118 58 92 62 Q76 66 64 84Z" fill="${hair}"/>`,
    messy: `<path d="M62 80 Q60 40 100 38 Q142 40 138 80 L130 64 L122 74 L112 60 L102 72 L92 58 L82 72 L74 60Z" fill="${hair}"/>`,
    curls: `<path d="M66 80 Q70 50 100 48 Q130 50 134 80 Q120 64 100 64 Q80 64 66 80Z" fill="${hair}"/>`,
    slick: `<path d="M66 76 Q68 42 104 42 Q134 46 134 74 Q120 56 92 56 Q74 58 66 76Z" fill="${hair}"/><path d="M80 52 Q104 44 128 58" stroke="rgba(255,255,255,.25)" stroke-width="2" fill="none"/>`,
    bun: `<path d="M66 80 Q68 46 100 46 Q132 46 134 80 Q118 60 100 60 Q82 60 66 80Z" fill="${hair}"/>`,
    braids: `<path d="M66 80 Q68 46 100 46 Q132 46 134 80 Q118 60 100 60 Q82 60 66 80Z" fill="${hair}"/><path d="M80 52 L80 66 M92 48 L92 62 M108 48 L108 62 M120 52 L120 66" stroke="rgba(0,0,0,.35)" stroke-width="2"/>`,
    mohawk: `<path d="M90 74 L88 26 Q100 18 112 26 L110 74Z" fill="${hair}"/>`,
    bald: `<path d="M68 70 Q100 40 132 70" stroke="rgba(255,255,255,.25)" stroke-width="3" fill="none"/>`,
  }[style] || '';
  const ex = [];
  if (extra.includes('stubble')) ex.push(`<path d="M74 110 Q100 142 126 110 Q124 132 100 136 Q76 132 74 110Z" fill="rgba(30,20,15,.28)"/>`);
  if (extra.includes('beard')) ex.push(`<path d="M72 104 Q100 156 128 104 Q130 140 100 146 Q70 140 72 104Z" fill="${hair}"/>`);
  if (extra.includes('glasses')) ex.push(`<g fill="rgba(200,230,255,.18)" stroke="#111" stroke-width="2.5"><rect x="74" y="84" width="22" height="15" rx="4"/><rect x="104" y="84" width="22" height="15" rx="4"/><path d="M96 90 L104 90"/></g>`);
  if (extra.includes('hoops')) ex.push(`<circle cx="66" cy="110" r="7" fill="none" stroke="#ffd166" stroke-width="2.5"/><circle cx="134" cy="110" r="7" fill="none" stroke="#ffd166" stroke-width="2.5"/>`);
  if (extra.includes('pearls')) ex.push(`<g fill="#fff8ee">${Array.from({ length: 9 }, (_, i) => `<circle cx="${80 + i * 5}" cy="${152 + Math.sin(i / 8 * Math.PI) * 8}" r="3"/>`).join('')}</g>`);
  if (extra.includes('tie')) ex.push(`<path d="M96 150 L104 150 L108 196 L100 200 L92 196Z" fill="${col}"/>`);
  if (extra.includes('cap')) ex.push(`<path d="M62 70 Q64 36 100 36 Q136 36 138 70Z" fill="${col}"/><path d="M60 68 L156 66 Q150 76 132 74Z" fill="${col}" opacity=".85"/>`);
  if (extra.includes('scar')) ex.push(`<path d="M114 78 L124 104" stroke="#8a3a3a" stroke-width="2.5"/>`);
  const brow = mood ? 'M76 78 L94 82 M106 82 L124 78' : 'M76 80 Q85 76 94 80 M106 80 Q115 76 124 80';
  const svg = `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs><linearGradient id="rim${id}" x1="0" x2="1"><stop offset="0" stop-color="${col}" stop-opacity=".0"/><stop offset=".75" stop-color="${col}" stop-opacity="0"/><stop offset="1" stop-color="${col}" stop-opacity=".85"/></linearGradient>
  <radialGradient id="bg${id}" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="${col}" stop-opacity=".45"/><stop offset="1" stop-color="#0a0614" stop-opacity="0"/></radialGradient></defs>
  <rect width="200" height="200" fill="url(#bg${id})"/>
  ${hairBack}
  <path d="M30 200 Q36 152 84 144 L116 144 Q164 152 170 200Z" fill="${top}"/>
  <rect x="88" y="120" width="24" height="30" fill="${skin}"/><rect x="88" y="132" width="24" height="10" fill="rgba(0,0,0,.18)"/>
  <ellipse cx="100" cy="94" rx="35" ry="44" fill="${skin}"/>
  <ellipse cx="65" cy="98" rx="6" ry="10" fill="${skin}"/><ellipse cx="135" cy="98" rx="6" ry="10" fill="${skin}"/>
  <path d="${brow}" stroke="${hair === '#d8d1c4' || hair === '#cfcac0' ? '#8a8478' : '#1a100a'}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
  <ellipse cx="85" cy="92" rx="4" ry="3" fill="#120a08"/><ellipse cx="115" cy="92" rx="4" ry="3" fill="#120a08"/>
  <path d="M100 96 L96 112 L103 113" stroke="rgba(0,0,0,.25)" stroke-width="2" fill="none"/>
  <path d="${mood ? 'M88 124 L112 124' : 'M88 122 Q100 128 112 122'}" stroke="rgba(60,20,20,.75)" stroke-width="3" fill="none" stroke-linecap="round"/>
  ${hairFront}${ex.join('')}
  <path d="M30 200 Q36 152 84 144 L116 144 Q164 152 170 200Z M65 94 a35 44 0 0 1 70 0 a35 44 0 0 1 -70 0" fill="url(#rim${id})"/>
  </svg>`;
  return cache[key] = svg;
}
