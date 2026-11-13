// Ilustrações SVG dos produtos FICTÍCIOS (scripts/sample-catalog.mjs).
// Estilo único: traço de "tinta" azul-escura, cores chapadas e fundo pastel quadriculado.
// Sem texto (a fonte do sistema varia na conversão para imagem).

const INK = "#33334d";
const SIZE = 800;

const g = (body, extra = "") =>
  `<g stroke="${INK}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round" ${extra}>${body}</g>`;

const range = (n) => Array.from({ length: n }, (_, i) => i);

function background(bg) {
  const lines = range(21)
    .map((i) => `<path d="M${i * 40} 0V${SIZE}M0 ${i * 40}H${SIZE}"/>`)
    .join("");
  return `
    <rect width="${SIZE}" height="${SIZE}" fill="${bg}"/>
    <g stroke="${INK}" stroke-opacity="0.06" stroke-width="2">${lines}</g>
    <path d="M110 120l8 22 22 8-22 8-8 22-8-22-22-8 22-8z" fill="#fff" fill-opacity="0.8"/>
    <circle cx="690" cy="150" r="9" fill="#fff" fill-opacity="0.8"/>
    <circle cx="660" cy="690" r="6" fill="#fff" fill-opacity="0.8"/>`;
}

const shadow = (rx = 240, cy = 660) =>
  `<ellipse cx="400" cy="${cy}" rx="${rx}" ry="24" fill="${INK}" fill-opacity="0.13"/>`;

// ---------------------------------------------------------------------------
// Desenhos (centro aproximado em 400,400)
// ---------------------------------------------------------------------------

function spiralNotebook({ cover = "#e85d5d", label = "#fff", accent = "#ffd166" }) {
  const rings = range(10)
    .map((i) => `<rect x="226" y="${196 + i * 40}" width="52" height="16" rx="8" fill="#dfe1ea"/>`)
    .join("");
  return (
    shadow(220) +
    g(
      `<rect x="262" y="178" width="320" height="430" rx="18" fill="#fff"/>
       <rect x="250" y="170" width="320" height="430" rx="18" fill="${cover}"/>
       <rect x="520" y="170" width="50" height="430" fill="${accent}" stroke="none" opacity="0.9"/>
       <path d="M520 170V600"/>
       <rect x="320" y="250" width="170" height="92" rx="12" fill="${label}"/>
       <path d="M342 282H468M342 312H430" stroke-opacity="0.45" stroke-width="5"/>
       ${rings}`,
      `transform="rotate(-6 400 400)"`,
    )
  );
}

function brochureNotebook({ cover = "#6cc3a0", spine = "#3f8f72", dots = "#fff" }) {
  const dotGrid = range(5)
    .flatMap((r) => range(4).map((c) => `<circle cx="${350 + c * 52}" cy="${400 + r * 40}" r="7"/>`))
    .join("");
  return (
    shadow(210) +
    g(
      `<rect x="268" y="196" width="300" height="400" rx="14" fill="#fff"/>
       <rect x="256" y="186" width="300" height="400" rx="14" fill="${cover}"/>
       <rect x="256" y="186" width="54" height="400" rx="10" fill="${spine}"/>
       <rect x="340" y="236" width="170" height="80" rx="10" fill="#fff"/>
       <path d="M362 266H488M362 292H446" stroke-opacity="0.45" stroke-width="5"/>
       <g fill="${dots}" stroke="none" opacity="0.75">${dotGrid}</g>`,
      `transform="rotate(5 400 400)"`,
    )
  );
}

function sketchbook({ cover = "#2f3e5c", sun = "#ffd166", hill = "#6cc3a0" }) {
  const rings = range(9)
    .map((i) => `<rect x="${222 + i * 44}" y="206" width="16" height="48" rx="8" fill="#dfe1ea"/>`)
    .join("");
  return (
    shadow(250) +
    g(
      `<rect x="200" y="238" width="420" height="340" rx="16" fill="#fff"/>
       <rect x="190" y="228" width="420" height="340" rx="16" fill="${cover}"/>
       <circle cx="490" cy="340" r="42" fill="${sun}"/>
       <path d="M230 520 L330 400 L400 470 L460 410 L570 520 Z" fill="${hill}"/>
       ${rings}`,
      `transform="rotate(-4 400 400)"`,
    )
  );
}

function pen(x, y, angle, color, { cap = color, length = 400, width = 46 } = {}) {
  const half = width / 2;
  return g(
    `<path d="M${-half} ${length / 2 - 30} L0 ${length / 2 + 26} L${half} ${length / 2 - 30} Z" fill="#f3e3c3"/>
     <path d="M-7 ${length / 2 + 10} L0 ${length / 2 + 26} L7 ${length / 2 + 10}" fill="${INK}"/>
     <rect x="${-half}" y="${-length / 2}" width="${width}" height="${length - 30}" rx="${half}" fill="${color}"/>
     <rect x="${-half}" y="${-length / 2}" width="${width}" height="${length * 0.36}" rx="${half}" fill="${cap}"/>
     <path d="M${half - 4} ${-length / 2 + 30} h14 v${length * 0.3}" fill="none"/>
     <path d="M${-half + 12} ${-length / 2 + 110} V${length / 2 - 60}" stroke="#fff" stroke-opacity="0.55" stroke-width="8"/>`,
    `transform="translate(${x} ${y}) rotate(${angle})"`,
  );
}

function pens({ colors = ["#3a6ea5", "#3a6ea5", "#3a6ea5"] }) {
  const pos = [
    [310, 390, -24],
    [400, 380, -8],
    [490, 395, 10],
  ];
  return shadow(200, 650) + pos.map(([x, y, a], i) => pen(x, y, a, "#f4f4f8", { cap: colors[i % colors.length] })).join("");
}

function gelPens({ colors }) {
  const n = colors.length;
  return (
    shadow(230, 650) +
    colors
      .map((c, i) => pen(400 + (i - (n - 1) / 2) * 62, 390, (i - (n - 1) / 2) * 7, c, { cap: c, width: 40, length: 380 }))
      .join("")
  );
}

function pencil(x, y, angle, color, length = 420) {
  const top = -length / 2;
  return g(
    `<path d="M-26 ${length / 2 - 40} L0 ${length / 2 + 30} L26 ${length / 2 - 40} Z" fill="#f3d9a8"/>
     <path d="M-9 ${length / 2 + 6} L0 ${length / 2 + 30} L9 ${length / 2 + 6} Z" fill="${INK}"/>
     <rect x="-26" y="${top + 60}" width="52" height="${length - 100}" fill="${color}"/>
     <path d="M-9 ${top + 60} V${length / 2 - 40}M9 ${top + 60} V${length / 2 - 40}" stroke-opacity="0.35" stroke-width="5"/>
     <rect x="-26" y="${top + 26}" width="52" height="40" fill="#c9ccd8"/>
     <rect x="-26" y="${top - 10}" width="52" height="40" rx="12" fill="#f29ca3"/>`,
    `transform="translate(${x} ${y}) rotate(${angle})"`,
  );
}

function pencilBox({ colors = ["#ffd166"], box = "#e85d5d" }) {
  const n = 6;
  const pencils = range(n)
    .map((i) => pencil(280 + i * 48, 330 - (i % 2) * 24, 180 + (i - 2.5) * 3, colors[i % colors.length], 360))
    .join("");
  return (
    shadow(230) +
    pencils +
    g(
      `<path d="M220 400 H580 L560 620 H240 Z" fill="${box}"/>
       <path d="M250 450 H550" stroke="#fff" stroke-opacity="0.7" stroke-width="10"/>
       <circle cx="400" cy="530" r="44" fill="#fff"/>
       <path d="M380 530 l14 14 26-30" fill="none"/>`,
    )
  );
}

function highlighters({ colors }) {
  const n = colors.length;
  return (
    shadow(240, 650) +
    colors
      .map((c, i) => {
        const x = 400 + (i - (n - 1) / 2) * 78;
        const a = (i - (n - 1) / 2) * 6;
        return g(
          `<rect x="-36" y="-150" width="72" height="300" rx="22" fill="${c}"/>
           <rect x="-36" y="-170" width="72" height="110" rx="22" fill="#fff" fill-opacity="0.55"/>
           <path d="M-36 -60 H36"/>
           <rect x="-18" y="-10" width="36" height="110" rx="10" fill="#fff" fill-opacity="0.6" stroke="none"/>`,
          `transform="translate(${x} 400) rotate(${a})"`,
        );
      })
      .join("")
  );
}

function pencilCase({ body = "#9b8cf2", accent = "#ffd166", pull = "#e85d5d" }) {
  const teeth = range(16)
    .map((i) => `<path d="M${226 + i * 22} 338 v14"/>`)
    .join("");
  const stars = [
    [300, 450],
    [420, 500],
    [520, 430],
  ]
    .map(([x, y]) => `<path d="M${x} ${y - 20}l6 14 15 6-15 6-6 14-6-14-15-6 15-6z" fill="${accent}" stroke-width="4"/>`)
    .join("");
  return (
    shadow(250, 640) +
    g(
      `<rect x="180" y="300" width="440" height="300" rx="110" fill="${body}"/>
       <path d="M210 345 H590" stroke-width="12"/>
       <g stroke-width="5">${teeth}</g>
       <path d="M590 345 q30 0 30 40 v40" fill="none" stroke-width="6"/>
       <rect x="606" y="420" width="30" height="56" rx="12" fill="${pull}"/>
       ${stars}`,
    )
  );
}

function rulerSet({ ruler = "#ffd166", triangle = "#8fd3f4", protractor = "#f29ca3" }) {
  const ticks = range(19)
    .map((i) => `<path d="M${-260 + i * 29} -34 v${i % 2 ? 18 : 30}"/>`)
    .join("");
  return (
    shadow(260) +
    g(
      `<path d="M240 560 A170 170 0 0 1 580 560 Z" fill="${protractor}" fill-opacity="0.85"/>
       <path d="M300 560 A100 100 0 0 1 520 560" fill="none" stroke-width="5"/>
       <path d="M250 200 L250 520 L470 520 Z" fill="${triangle}" fill-opacity="0.85"/>
       <path d="M290 300 L290 480 L400 480 Z" fill="#fff" fill-opacity="0.6"/>`,
    ) +
    g(
      `<rect x="-280" y="-34" width="560" height="68" rx="10" fill="${ruler}"/>
       <g stroke-width="4">${ticks}</g>`,
      `transform="translate(420 380) rotate(-18)"`,
    )
  );
}

function stapler({ body = "#e85d5d", base = "#33334d" }) {
  return (
    shadow(250) +
    g(
      `<rect x="180" y="520" width="440" height="60" rx="26" fill="${base}"/>
       <path d="M200 520 V470 q0 -40 40 -40 H560 q50 0 50 50 v40 Z" fill="#c9ccd8"/>
       <path d="M190 470 q0 -110 110 -110 H560 q60 0 60 60 v30 q0 20 -20 20 H210 q-20 0 -20 -20 Z" fill="${body}"/>
       <path d="M260 400 H540" stroke="#fff" stroke-opacity="0.6" stroke-width="12"/>
       <circle cx="560" cy="500" r="14" fill="#fff"/>`,
    )
  );
}

function paperReam({ wrap = "#8fd3f4", band = "#fff" }) {
  const sheets = range(4)
    .map((i) => `<path d="M${220 + i * 4} ${470 - i * 22} L400 ${400 - i * 22} L${580 - i * 4} ${470 - i * 22}"/>`)
    .join("");
  return (
    shadow(260) +
    g(
      `<path d="M200 380 L400 300 L600 380 V560 L400 640 L200 560 Z" fill="#fff"/>
       <path d="M200 380 L400 460 L600 380" fill="none"/>
       <path d="M400 460 V640"/>
       <path d="M200 380 L400 460 V640 L200 560 Z" fill="${wrap}"/>
       <path d="M400 460 L600 380 V560 L400 640 Z" fill="${wrap}" fill-opacity="0.75"/>
       <path d="M200 470 L400 550 L600 470" fill="none" stroke="${band}" stroke-width="26"/>
       <path d="M200 470 L400 550 L600 470" fill="none"/>
       <g fill="none" stroke-width="4" stroke-opacity="0.35">${sheets}</g>`,
    )
  );
}

function agenda({ cover = "#f29ca3", band = "#33334d", flower = "#fff" }) {
  const flowers = [
    [330, 300, 1],
    [470, 380, 0.8],
    [360, 470, 0.7],
    [480, 520, 0.9],
  ]
    .map(
      ([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})" stroke-width="5">
        ${range(5)
          .map((k) => `<ellipse cx="0" cy="-22" rx="14" ry="22" fill="${flower}" transform="rotate(${k * 72})"/>`)
          .join("")}
        <circle r="10" fill="#ffd166"/></g>`,
    )
    .join("");
  return (
    shadow(220) +
    g(
      `<rect x="262" y="176" width="300" height="440" rx="20" fill="#fff"/>
       <rect x="250" y="168" width="300" height="440" rx="20" fill="${cover}"/>
       ${flowers}
       <rect x="500" y="160" width="26" height="456" rx="6" fill="${band}"/>
       <path d="M300 168 V120 q0 -10 10 -6 l16 8 16 -8 q10 -4 10 6 V168" fill="#ffd166" stroke-width="5"/>`,
      `transform="rotate(4 400 400)"`,
    )
  );
}

function giftBox({ box = "#9b8cf2", ribbon = "#ffd166", dots = "#fff" }) {
  const dotGrid = range(3)
    .flatMap((r) => range(4).map((c) => `<circle cx="${270 + c * 86}" cy="${470 + r * 46}" r="8"/>`))
    .join("");
  return (
    shadow(240) +
    g(
      `<rect x="230" y="400" width="340" height="220" rx="12" fill="${box}"/>
       <g fill="${dots}" stroke="none" opacity="0.7">${dotGrid}</g>
       <rect x="210" y="340" width="380" height="80" rx="12" fill="${box}"/>
       <rect x="372" y="340" width="56" height="280" fill="${ribbon}"/>
       <path d="M400 340 q-120 -110 -110 -30 q10 40 110 30 Z" fill="${ribbon}"/>
       <path d="M400 340 q120 -110 110 -30 q-10 40 -110 30 Z" fill="${ribbon}"/>
       <circle cx="400" cy="336" r="20" fill="${ribbon}"/>`,
    )
  );
}

function stickyNotes({ colors = ["#ffd166", "#f29ca3", "#8fd3f4"] }) {
  const notes = colors
    .map((c, i) => {
      const off = (colors.length - 1 - i) * 36;
      return g(
        `<rect x="${250 + off * 0.4}" y="${230 + off * 0.2}" width="300" height="300" rx="10" fill="${c}"/>`,
        `transform="rotate(${[-12, 6, -3][i % 3]} 400 400)"`,
      );
    })
    .join("");
  return (
    shadow(220) +
    notes +
    g(`<path d="M300 330 H490 M300 380 H470 M300 430 H430" stroke-opacity="0.45" stroke-width="6"/>`, `transform="rotate(-3 400 400)"`)
  );
}

function scissors({ handle = "#e85d5d" }) {
  return (
    shadow(200) +
    g(
      `<path d="M400 420 L560 180 q14 -20 22 0 L420 450 Z" fill="#dfe1ea"/>
       <path d="M400 420 L240 180 q-14 -20 -22 0 L380 450 Z" fill="#eef0f5"/>
       <circle cx="400" cy="430" r="12" fill="${INK}"/>
       <ellipse cx="320" cy="540" rx="70" ry="56" fill="${handle}"/>
       <ellipse cx="320" cy="540" rx="34" ry="26" fill="#fff"/>
       <ellipse cx="480" cy="540" rx="70" ry="56" fill="${handle}"/>
       <ellipse cx="480" cy="540" rx="34" ry="26" fill="#fff"/>
       <path d="M372 470 L350 492 M428 470 L450 492" stroke-width="14"/>`,
    )
  );
}

function glueStick({ body = "#8fd3f4", cap = "#e85d5d", label = "#fff" }) {
  return (
    shadow(140) +
    g(
      `<rect x="320" y="300" width="160" height="330" rx="26" fill="${body}"/>
       <rect x="320" y="420" width="160" height="120" fill="${label}"/>
       <path d="M350 460 H450 M350 495 H420" stroke-opacity="0.45" stroke-width="6"/>
       <rect x="330" y="170" width="140" height="150" rx="26" fill="${cap}"/>
       <path d="M360 200 V290" stroke="#fff" stroke-opacity="0.6" stroke-width="10"/>`,
      `transform="rotate(8 400 400)"`,
    )
  );
}

function eraserSharpener({ eraser = "#8fd3f4", sharpener = "#ffd166" }) {
  return (
    shadow(250) +
    g(
      `<rect x="180" y="380" width="260" height="140" rx="22" fill="#fff"/>
       <path d="M300 380 H418 q22 0 22 22 V498 q0 22 -22 22 H300 Z" fill="${eraser}"/>`,
      `transform="rotate(-10 310 450)"`,
    ) +
    g(
      `<rect x="470" y="380" width="150" height="160" rx="16" fill="${sharpener}"/>
       <circle cx="545" cy="460" r="38" fill="#fff"/>
       <circle cx="545" cy="460" r="12" fill="${INK}"/>
       <rect x="480" y="392" width="130" height="22" rx="6" fill="#c9ccd8"/>`,
      `transform="rotate(8 545 460)"`,
    )
  );
}

function backpack({ body = "#e85d5d", pocket = "#ffd166", strap = "#33334d" }) {
  return (
    shadow(230) +
    g(
      `<path d="M350 210 q50 -70 100 0" fill="none" stroke-width="18"/>
       <path d="M350 210 q50 -70 100 0" fill="none" stroke="${strap}" stroke-width="8"/>
       <rect x="240" y="200" width="320" height="430" rx="110" fill="${body}"/>
       <rect x="290" y="420" width="220" height="170" rx="40" fill="${pocket}"/>
       <path d="M310 470 H490" stroke-width="6"/>
       <rect x="385" y="455" width="30" height="40" rx="8" fill="#fff"/>
       <path d="M290 300 q110 40 220 0" fill="none" stroke-width="6"/>`,
    )
  );
}

function washiRolls({ colors = ["#f29ca3", "#8fd3f4", "#6cc3a0"] }) {
  const pos = [
    [310, 440, 110],
    [500, 420, 100],
    [405, 300, 90],
  ];
  return (
    shadow(250) +
    colors
      .map((c, i) => {
        const [x, y, r] = pos[i % pos.length];
        const stripes = range(8)
          .map((k) => `<path d="M${x} ${y} L${x + Math.cos((k * Math.PI) / 4) * r} ${y + Math.sin((k * Math.PI) / 4) * r}" stroke="#fff" stroke-opacity="0.5" stroke-width="14"/>`)
          .join("");
        return g(
          `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>
           <g stroke-linecap="butt">${stripes}</g>
           <circle cx="${x}" cy="${y}" r="${r}" fill="none"/>
           <circle cx="${x}" cy="${y}" r="${r * 0.45}" fill="#fff"/>`,
        );
      })
      .join("")
  );
}

function paperClips({ colors = ["#e85d5d", "#6cc3a0", "#8fd3f4", "#ffd166"] }) {
  const clip = (c) =>
    `<path d="M-20 -110 V70 a40 40 0 0 0 80 0 V-90 a26 26 0 0 0 -52 0 V50" fill="none" stroke="${c}" stroke-width="20"/>
     <path d="M-20 -110 V70 a40 40 0 0 0 80 0 V-90 a26 26 0 0 0 -52 0 V50" fill="none" stroke="${INK}" stroke-width="5"/>`;
  const pos = [
    [300, 380, -30],
    [440, 330, 15],
    [380, 500, 70],
    [530, 470, -10],
  ];
  return shadow(240) + pos.map(([x, y, a], i) => `<g transform="translate(${x} ${y}) rotate(${a})" stroke-linecap="round">${clip(colors[i % colors.length])}</g>`).join("");
}

function folder({ body = "#6cc3a0", band = "#33334d" }) {
  return (
    shadow(250) +
    g(
      `<rect x="200" y="210" width="400" height="400" rx="16" fill="#fff"/>
       <rect x="190" y="200" width="400" height="400" rx="16" fill="${body}"/>
       <path d="M190 280 H590" stroke-opacity="0.4"/>
       <path d="M520 200 L590 270 M190 530 L260 600" stroke="${band}" stroke-width="16"/>
       <rect x="300" y="360" width="180" height="70" rx="10" fill="#fff"/>
       <path d="M320 395 H460" stroke-opacity="0.45" stroke-width="5"/>`,
      `transform="rotate(-5 400 400)"`,
    )
  );
}

function markers({ colors }) {
  const n = colors.length;
  return (
    shadow(250, 660) +
    colors
      .map((c, i) => {
        const a = (i - (n - 1) / 2) * 7;
        return g(
          `<path d="M388 200 L400 166 L412 200 Z" fill="${c}"/>
           <rect x="378" y="196" width="44" height="420" rx="14" fill="#f4f4f8"/>
           <rect x="378" y="196" width="44" height="130" rx="14" fill="${c}"/>
           <path d="M392 360 V580" stroke="${c}" stroke-opacity="0.5" stroke-width="8"/>`,
          `transform="rotate(${a} 400 640)"`,
        );
      })
      .join("")
  );
}

function paintSet({ case: caseColor = "#33334d", colors }) {
  const pans = colors
    .map((c, i) => {
      const col = i % 6;
      const row = Math.floor(i / 6);
      return `<rect x="${228 + col * 58}" y="${360 + row * 74}" width="46" height="58" rx="12" fill="${c}"/>`;
    })
    .join("");
  return (
    shadow(260) +
    g(
      `<rect x="200" y="330" width="400" height="190" rx="22" fill="${caseColor}"/>
       ${pans}
       <rect x="200" y="210" width="400" height="110" rx="22" fill="#fff"/>
       <path d="M240 600 L560 520" stroke-width="16"/>
       <path d="M240 600 L560 520" stroke="#f3d9a8" stroke-width="7"/>
       <path d="M540 525 L600 510 q20 -2 10 14 L556 548 Z" fill="${INK}"/>`,
    )
  );
}

function calculator({ body = "#8fd3f4", screen = "#e7f3d8" }) {
  const keys = range(4)
    .flatMap((r) => range(4).map((c) => `<rect x="${296 + c * 56}" y="${330 + r * 56}" width="42" height="42" rx="10" fill="${r === 3 && c === 3 ? "#e85d5d" : "#fff"}"/>`))
    .join("");
  return (
    shadow(200) +
    g(
      `<rect x="270" y="180" width="260" height="420" rx="30" fill="${body}"/>
       <rect x="296" y="210" width="208" height="90" rx="12" fill="${screen}"/>
       <path d="M450 270 H480 M410 270 H430" stroke-width="6"/>
       <g stroke-width="5">${keys}</g>`,
      `transform="rotate(6 400 400)"`,
    )
  );
}

function mug({ body = "#fff", pattern = "#f29ca3" }) {
  const hearts = [
    [330, 380],
    [430, 440],
    [350, 510],
  ]
    .map(([x, y]) => `<path d="M${x} ${y + 14} l-22 -22 a14 14 0 0 1 22 -18 a14 14 0 0 1 22 18 Z" fill="${pattern}" stroke-width="4"/>`)
    .join("");
  return (
    shadow(200) +
    g(
      `<path d="M500 360 h40 a60 60 0 0 1 0 140 h-40" fill="none" stroke-width="30"/>
       <path d="M500 360 h40 a60 60 0 0 1 0 140 h-40" fill="none" stroke="${body}" stroke-width="16"/>
       <path d="M260 300 H520 V560 a50 50 0 0 1 -50 50 H310 a50 50 0 0 1 -50 -50 Z" fill="${body}"/>
       <ellipse cx="390" cy="300" rx="130" ry="22" fill="#a9744f"/>
       ${hearts}
       <path d="M350 240 q-20 -30 0 -60 M410 240 q-20 -30 0 -60" fill="none" stroke-opacity="0.35" stroke-width="6"/>`,
    )
  );
}

function binder({ cover = "#3a6ea5", rings = "#dfe1ea", label = "#ffd166" }) {
  return (
    shadow(240) +
    g(
      `<rect x="214" y="186" width="370" height="430" rx="16" fill="#fff"/>
       <rect x="200" y="176" width="370" height="430" rx="16" fill="${cover}"/>
       <rect x="200" y="176" width="70" height="430" rx="12" fill="#fff" fill-opacity="0.25"/>
       ${[300, 390, 480].map((y) => `<circle cx="236" cy="${y}" r="20" fill="${rings}"/>`).join("")}
       <rect x="330" y="250" width="180" height="80" rx="10" fill="${label}"/>
       <path d="M350 290 H490" stroke-opacity="0.45" stroke-width="5"/>`,
      `transform="rotate(-3 400 400)"`,
    )
  );
}

export const ART = {
  spiralNotebook,
  brochureNotebook,
  sketchbook,
  pens,
  gelPens,
  pencilBox,
  highlighters,
  pencilCase,
  rulerSet,
  stapler,
  paperReam,
  agenda,
  giftBox,
  stickyNotes,
  scissors,
  glueStick,
  eraserSharpener,
  backpack,
  washiRolls,
  paperClips,
  folder,
  markers,
  paintSet,
  calculator,
  mug,
  binder,
};

/** SVG completo (800×800) de um desenho. */
export function renderArt(kind, { bg = "#fdf3e1", ...colors } = {}) {
  const draw = ART[kind];
  if (!draw) throw new Error(`Desenho desconhecido: ${kind}`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">${background(bg)}${draw(colors)}</svg>`;
}
