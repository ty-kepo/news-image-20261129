// The World in One Day — Sunday 29 November 2026.
//
// A Node 22 program (standard library only, no network) that draws one
// 1024x1024 PNG summing up the world's news of Sunday 29 November 2026.
// The design is a classic newspaper front page in the style of the 28
// November entry: a cream paper background, a big black masthead with the
// day and the counts (36 stories, 9 regions, 18 sources, 13 fields), three
// wide lead panels and ten smaller panels — each with a small scene drawn by
// code (city skylines, a tanker, a tennis court, a bank, a rocket and more)
// — a "WHERE IT HAPPENED" world map with red location dots, a UTC timeline
// strip, a list of 23 more stories, and a DATE CHECK footer proving every
// story happened or was first reported on that day. Everything is drawn by
// code into an RGB buffer — no photographs, no system fonts, no external
// files. Running it twice writes identical bytes.
//
// Run it with: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// It writes out/entry.png.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

// ---------------------------------------------------------------------------
// PNG output: signature, IHDR, a single IDAT (zlib), IEND. CRC32 per chunk.
// ---------------------------------------------------------------------------

const CRC: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC.push(c >>> 0);
}

function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  const sum = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  out.writeUInt32BE(crc32(sum), 8 + data.length);
  return out;
}

function writePNG(width: number, height: number, rgb: Uint8Array): Buffer {
  const raw = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 3)] = 0;
    raw.set(rgb.subarray(y * width * 3, (y + 1) * width * 3), y * (1 + width * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Canvas: a 1024x1024 RGB buffer and drawing primitives.
// ---------------------------------------------------------------------------

const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 3);

type RGB = [number, number, number];

const PAPER: RGB = [246, 241, 229];
const PANEL: RGB = [255, 253, 246];
const INK: RGB = [25, 25, 25];
const TEAL: RGB = [14, 90, 99];
const TEAL_DARK: RGB = [10, 63, 69];
const TEAL_LT: RGB = [214, 232, 231];
const ORANGE: RGB = [224, 122, 30];
const CORAL: RGB = [217, 79, 48];
const RED: RGB = [179, 38, 30];
const BLUE: RGB = [29, 78, 137];
const BLUE_DK: RGB = [28, 58, 110];
const GREEN: RGB = [46, 107, 52];
const GREEN_DK: RGB = [38, 84, 50];
const PURPLE: RGB = [107, 79, 161];
const GOLD: RGB = [201, 138, 27];
const GOLD_LT: RGB = [240, 224, 170];
const SKY: RGB = [74, 144, 205];
const SKY_DK: RGB = [28, 84, 150];
const SAND: RGB = [240, 205, 140];
const SEA: RGB = [46, 110, 180];
const LAND: RGB = [222, 186, 120];
const BRICK: RGB = [178, 72, 44];
const BROWN: RGB = [120, 84, 50];
const NAVY: RGB = [24, 52, 96];
const SLATE: RGB = [70, 80, 110];
const DUSK: RGB = [240, 180, 120];
const GREY: RGB = [120, 120, 118];
const GREY_LT: RGB = [205, 205, 200];
const BODY: RGB = [60, 58, 52];
const WHITE: RGB = [255, 255, 255];
const CREAM: RGB = [250, 246, 235];
const YELLOW: RGB = [240, 200, 60];

function setPx(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const i = (yy * W + xx) * 3;
      px[i] = c[0];
      px[i + 1] = c[1];
      px[i + 2] = c[2];
    }
  }
}

function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  fillRect(x, y, w, 1, c);
  fillRect(x, y + h - 1, w, 1, c);
  fillRect(x, y, 1, h, c);
  fillRect(x + w - 1, y, 1, h, c);
}

function hline(x0: number, x1: number, y: number, c: RGB): void {
  if (x1 < x0) {
    const t = x0;
    x0 = x1;
    x1 = t;
  }
  fillRect(x0, y, x1 - x0 + 1, 1, c);
}

function vline(x: number, y0: number, y1: number, c: RGB): void {
  if (y1 < y0) {
    const t = y0;
    y0 = y1;
    y1 = t;
  }
  fillRect(x, y0, 1, y1 - y0 + 1, c);
}

function line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    setPx(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

function circle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = -r; y <= r; y++) {
    const w = Math.floor(Math.sqrt(r * r - y * y));
    fillRect(cx - w, cy + y, w * 2 + 1, 1, c);
  }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
  for (let y = -ry; y <= ry; y++) {
    const w = Math.floor(rx * Math.sqrt(1 - (y * y) / (ry * ry)));
    fillRect(cx - w, cy + y, w * 2 + 1, 1, c);
  }
}

// Scanline polygon fill. Points are [x, y] pairs, polygon is closed.
function poly(pts: number[][], c: RGB): void {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p[1] < minY) minY = p[1];
    if (p[1] > maxY) maxY = p[1];
  }
  for (let y = Math.max(0, Math.ceil(minY)); y <= Math.min(H - 1, Math.floor(maxY)); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]!;
      const b = pts[(i + 1) % pts.length]!;
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        const t = (y - a[1]) / (b[1] - a[1]);
        xs.push(a[0] + t * (b[0] - a[0]));
      }
    }
    xs.sort((m, n) => m - n);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const x0 = Math.max(0, Math.ceil(xs[k]!));
      const x1 = Math.min(W - 1, Math.floor(xs[k + 1]!));
      for (let x = x0; x <= x1; x++) setPx(x, y, c);
    }
  }
}

function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  poly(
    [
      [x0, y0],
      [x1, y1],
      [x2, y2],
    ],
    c,
  );
}

// A starburst (explosion / sun) centred at (cx, cy).
function burst(cx: number, cy: number, r: number, c: RGB): void {
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const x1 = Math.round(cx + Math.cos(a) * r);
    const y1 = Math.round(cy + Math.sin(a) * r);
    const a2 = a + Math.PI / 8;
    const x2 = Math.round(cx + Math.cos(a2) * (r * 0.45));
    const y2 = Math.round(cy + Math.sin(a2) * (r * 0.45));
    tri(cx, cy, x1, y1, x2, y2, c);
  }
  circle(cx, cy, Math.max(2, Math.round(r * 0.4)), c);
}

// ---------------------------------------------------------------------------
// 5x7 bitmap font. '#' is a set pixel, '.' is clear. Uppercase, digits and
// common punctuation — headlines are set in capitals, so one case is enough.
// ---------------------------------------------------------------------------

const FONT: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#..##', '#.#.#', '##..#', '#...#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '..#..', '..#..', '..#..'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ',': ['.....', '.....', '.....', '.....', '.##..', '.##..', '.#...'],
  ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
  ';': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.#...'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  '"': ['.#.#.', '.#.#.', '.....', '.....', '.....', '.....', '.....'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '(': ['...##', '..#..', '.#...', '.#...', '.#...', '..#..', '...##'],
  ')': ['##...', '..#..', '...#.', '...#.', '...#.', '..#..', '##...'],
  '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  '%': ['##..#', '##.#.', '...#.', '..#..', '.#...', '#.##.', '#..##'],
  $: ['..#..', '.####', '#.#.#', '.###.', '..#.#', '####.', '..#..'],
  '&': ['.##..', '#..#.', '#..#.', '.#...', '#.#.#', '#..#.', '.##.#'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
  '*': ['.....', '.#.#.', '..#..', '#####', '..#..', '.#.#.', '.....'],
  '#': ['.#.#.', '.#.#.', '#####', '.#.#.', '#####', '.#.#.', '.#.#.'],
  _: ['.....', '.....', '.....', '.....', '.....', '.....', '#####'],
  '|': ['..#..', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  '·': ['.....', '.....', '.....', '.##..', '.##..', '.....', '.....'],
  '—': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
};

function drawChar(x: number, y: number, ch: string, scale: number, c: RGB): void {
  const g = FONT[ch];
  if (!g) return;
  for (let r = 0; r < 7; r++) {
    const row = g[r]!;
    for (let col = 0; col < 5; col++) {
      if (row[col] === '#') fillRect(x + col * scale, y + r * scale, scale, scale, c);
    }
  }
}

function textW(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}

function drawText(x: number, y: number, s: string, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of s) {
    drawChar(cx, y, ch, scale, c);
    cx += 6 * scale;
  }
}

function centred(y: number, s: string, scale: number, c: RGB): void {
  drawText(Math.round((W - textW(s, scale)) / 2), y, s, scale, c);
}

// Wrap text to lines that fit maxW pixels at the given scale.
function wrap(s: string, maxW: number, scale: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const trial = cur === '' ? w : cur + ' ' + w;
    if (textW(trial, scale) <= maxW) {
      cur = trial;
    } else {
      if (cur !== '') lines.push(cur);
      cur = w;
    }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

// ---------------------------------------------------------------------------
// The stories: 36 verified stories of Sunday 29 November 2026. The first
// 13 are the featured panels (each with a drawn scene and a map location);
// the other 23 are listed below the map. Every story happened, or was first
// reported, on 29 November 2026. Sources are recorded in STORIES.md.
// ---------------------------------------------------------------------------

type Story = {
  n: number;
  field: string;
  color: RGB;
  title: string;
  body: string;
  scene: string;
  lon: number;
  lat: number;
};

const FEATURED: Story[] = [
  {
    n: 1,
    field: 'POLITICS',
    color: BLUE,
    title: 'KMT SWEEPS TAIWAN VOTE',
    body: 'OPPOSITION TAKES 11 OF 22 MAYOR AND COUNTY POSTS; THE NUCLEAR REFERENDUM PASSES WITH 62% YES.',
    scene: 'taipei',
    lon: 121,
    lat: 25,
  },
  {
    n: 2,
    field: 'POLITICS',
    color: BLUE,
    title: 'SPAIN VOTES IN SNAP ELECTION',
    body: '38.7 MILLION ELIGIBLE AS POLLS OPEN 09:00-20:00; 350 CONGRESS SEATS AT STAKE.',
    scene: 'madrid',
    lon: -3.7,
    lat: 40.4,
  },
  {
    n: 3,
    field: 'ECONOMY',
    color: ORANGE,
    title: 'OPEC+ MEETS TODAY ON 2027 OIL',
    body: 'MINISTERS SET TO HOLD Q1 2027 OUTPUT FLAT AS BRENT SITS AT $95.44.',
    scene: 'tanker',
    lon: 16.37,
    lat: 48.21,
  },
  {
    n: 4,
    field: 'CULTURE',
    color: CORAL,
    title: 'NAGA ANCESTORS ON VIEW TODAY',
    body: 'PUBLIC VIEWING OPENS IN KOHIMA AFTER SATURDAY HOMECOMING OF 39 REMAINS.',
    scene: 'school',
    lon: 94.1,
    lat: 25.67,
  },
  {
    n: 5,
    field: 'WEATHER',
    color: PURPLE,
    title: 'M6.7 QUAKE HITS KAMCHATKA',
    body: 'DEEP 6.7 QUAKE 62 KM FROM PETROPAVLOVSK; NO TSUNAMI THREAT.',
    scene: 'quake',
    lon: 158.2,
    lat: 53.6,
  },
  {
    n: 6,
    field: 'SPORT',
    color: GREEN,
    title: 'QATAR GP TODAY: TWO STOPS FOR ALL',
    body: '57 LAPS AT LUSAIL AS EVERY DRIVER MUST PIT TWICE UNDER NEW RULE.',
    scene: 'racecar',
    lon: 51.5,
    lat: 25.3,
  },
  {
    n: 7,
    field: 'SPORT',
    color: GREEN,
    title: 'SPAIN FACE ITALY IN DAVIS CUP FINAL',
    body: 'FINAL IN BOLOGNA AT 15:00 CET AFTER SPAIN BEAT BRITAIN 2-0 ON SATURDAY.',
    scene: 'tennis',
    lon: 11.3,
    lat: 44.5,
  },
  {
    n: 8,
    field: 'SPORT',
    color: GREEN,
    title: 'MERSEYSIDE DERBY AT NOON',
    body: 'EVERTON HOST LIVERPOOL IN 249TH DERBY AT HILL DICKINSON; NOON KICK-OFF.',
    scene: 'stadium',
    lon: -2.99,
    lat: 53.41,
  },
  {
    n: 9,
    field: 'ECONOMY',
    color: ORANGE,
    title: 'CYBER MONDAY SET FOR $15.1BN',
    body: 'ADOBE TIPS RECORD $15.1BN ONLINE MONDAY; SALES START TODAY.',
    scene: 'shopping',
    lon: -74,
    lat: 40.7,
  },
  {
    n: 10,
    field: 'CONFLICT',
    color: RED,
    title: 'KYIV: NOVEMBER DEADLIEST MONTH',
    body: 'UKRAINE SAYS RUSSIAN LOSSES TOP 15,000 IN A WEEK AS WAR GRINDS ON.',
    scene: 'airstrike',
    lon: 30.5,
    lat: 50.5,
  },
  {
    n: 11,
    field: 'WEATHER',
    color: PURPLE,
    title: 'FLOOD WATCH FOR QUEENSLAND',
    body: 'BOM WARNS OF MORE MINOR FLOODING ACROSS SOUTH-EAST TODAY.',
    scene: 'flood',
    lon: 153.03,
    lat: -27.47,
  },
  {
    n: 12,
    field: 'ECONOMY',
    color: ORANGE,
    title: 'BANCO MASTER EX-CEO ARRESTED',
    body: 'BRAZIL POLICE ARREST EX-BOSS OF FAILED BANK IN FRAUD PROBE.',
    scene: 'bank',
    lon: -46.63,
    lat: -23.55,
  },
  {
    n: 13,
    field: 'SPACE',
    color: BLUE_DK,
    title: 'CYGNUS CARGO SHIP LAUNCHES TODAY',
    body: 'SPACEX FALCON 9 TO LOFT CYGNUS XL TO SPACE STATION AT 15:47 UTC.',
    scene: 'rocket',
    lon: -80.6,
    lat: 28.4,
  },
];

// The other 23 stories, listed under the map.
const MORE: { n: number; title: string }[] = [
  { n: 14, title: 'NETANYAHU, EISENKOT MEET FOR TALKS TODAY' },
  { n: 15, title: 'CHINA: REUNIFICATION CANNOT BE STOPPED' },
  { n: 16, title: "HARRY'S SECRET MEETING WITH KING REVEALED" },
  { n: 17, title: 'DUTERTE TRIAL NAMES CO-PERPETRATORS' },
  { n: 18, title: '13 PILGRIMS KILLED IN JHARKHAND CRASH' },
  { n: 19, title: 'UK WEIGHS FUND FOR TERROR VICTIMS' },
  { n: 20, title: 'SEBIT ROCKET RELAUNCH ATTEMPT TODAY' },
  { n: 21, title: 'EYRE PENINSULA POWER BACK AFTER 10 DAYS' },
  { n: 22, title: 'M4.9 QUAKE OFF DAVAO, NO DAMAGE SEEN' },
  { n: 23, title: 'YOUNG WOMEN QUIT THE PILL IN DROVES' },
  { n: 24, title: 'GUKESH-SINDAROV GAME 5 IN GENEVA TODAY' },
  { n: 25, title: 'TANVI SHARMA IN SYED MODI FINAL TODAY' },
  { n: 26, title: 'JENSI, 14, IN KOLKATA TENNIS FINAL TODAY' },
  { n: 27, title: 'HEARTS HOST CELTIC IN TITLE CLASH TODAY' },
  { n: 28, title: 'ARSENAL HOST MAN CITY IN TOP CLASH TODAY' },
  { n: 29, title: 'DELHI FIRE KILLS 4, INJURES 2' },
  { n: 30, title: 'DARTS FINAL DAY IN MINEHEAD TODAY' },
  { n: 31, title: 'NATIONS FINAL: FRANCE FACE SOUTH AFRICA' },
  { n: 32, title: 'MIRZAPUR DUMPER CRASH KILLS 3' },
  { n: 33, title: 'VICTORIA COUNT: GREENS AHEAD OF LABOR' },
  { n: 34, title: 'MSF HALTS GAZA CLINIC AFTER DEADLY HIT' },
  { n: 35, title: 'PRINCESS KATE DOCUMENTARY AIRS' },
  { n: 36, title: 'SCOTLAND FACE ARGENTINA TODAY' },
];

// Extra map dots beyond the 13 featured stories: [lon, lat, label or ''].
const DOTS: [number, number, string][] = [
  [121, 25, 'TAIPEI'],
  [-3.7, 40.4, 'MADRID'],
  [16.37, 48.21, 'VIENNA'],
  [94.1, 25.67, 'KOHIMA'],
  [158.2, 53.6, 'KAMCHATKA'],
  [-74, 40.7, 'NEW YORK'],
  [11.3, 44.5, ''],
  [-2.99, 53.41, 'LIVERPOOL'],
  [-80.6, 28.4, ''],
  [30.5, 50.5, 'KYIV'],
  [153.03, -27.47, 'BRISBANE'],
  [-0.1, 51.5, 'LONDON'],
  [34.5, 31.5, 'GAZA'],
  [6.14, 46.2, 'GENEVA'],
  [77.2, 28.6, 'DELHI'],
  [121, 14.6, 'MANILA'],
  [126.2, 5.6, 'DAVAO'],
  [88.4, 22.6, ''],
  [80.9, 26.8, ''],
  [85.5, 23.6, ''],
  [145, -37.8, 'MELBOURNE'],
  [127, 37.5, 'SEOUL'],
  [-3.2, 55.95, ''],
  [51.5, 25.3, ''],
];

// UTC timeline events: [hours since 00:00 UTC, short label].
const TIMELINE: [number, string][] = [
  [0.25, 'TAIWAN'],
  [2, 'CHINA'],
  [8, 'SPAIN POLLS'],
  [12, 'DERBY'],
  [14, 'DAVIS CUP'],
  [17.5, 'SEBIT'],
];

// ---------------------------------------------------------------------------
// Scenes: small drawings for the featured panels. Each draws into (x, y,
// w, h) over a sky background.
// ---------------------------------------------------------------------------

function sceneTaipei(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, SKY);
  const cx = x + Math.floor(w / 2);
  // Sun, clouds and birds.
  circle(x + w - 12, y + 10, 6, GOLD);
  circle(x + 8, y + 8, 4, WHITE);
  circle(x + 13, y + 9, 5, WHITE);
  circle(x + w - 30, y + 16, 3, WHITE);
  line(x + 12, y + 22, x + 15, y + 20, INK);
  line(x + 15, y + 20, x + 18, y + 22, INK);
  line(x + w - 22, y + 26, x + w - 19, y + 24, INK);
  line(x + w - 19, y + 24, x + w - 16, y + 26, INK);
  // Taipei 101: stacked tapering segments.
  let tw = 16;
  let ty = y + 6;
  for (let i = 0; i < 5; i++) {
    fillRect(cx - Math.floor(tw / 2), ty, tw, 7, NAVY);
    fillRect(cx - Math.floor(tw / 2) - 2, ty + 6, tw + 4, 1, GOLD);
    tw -= 2;
    ty += 7;
  }
  tri(cx - 2, y + 2, cx + 2, y + 2, cx, y + 6, GOLD);
  // Side buildings in varied colours with lit windows.
  fillRect(x + 2, y + h - 16, 9, 16, BRICK);
  fillRect(x + w - 11, y + h - 13, 9, 13, BLUE_DK);
  fillRect(x + 4, y + h - 13, 2, 2, YELLOW);
  fillRect(x + 7, y + h - 9, 2, 2, YELLOW);
  fillRect(x + w - 9, y + h - 10, 2, 2, YELLOW);
  fillRect(x + w - 6, y + h - 6, 2, 2, YELLOW);
}

function sceneMadrid(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, DUSK);
  // Low sun.
  circle(x + w - 16, y + 12, 8, ORANGE);
  circle(x + w - 16, y + 12, 5, GOLD);
  // Skyline with a golden dome and a Spanish flag.
  fillRect(x + 2, y + h - 20, 12, 20, BRICK);
  fillRect(x + 16, y + h - 26, 10, 26, BROWN);
  circle(x + 31, y + h - 26, 8, GOLD);
  fillRect(x + 23, y + h - 26, 16, 26, BRICK);
  fillRect(x + 41, y + h - 16, 11, 16, TEAL_DARK);
  vline(x + 31, y + h - 40, y + h - 34, INK);
  fillRect(x + 31, y + h - 40, 8, 3, RED);
  fillRect(x + 31, y + h - 37, 8, 3, GOLD);
  // Ballot box with a red check.
  fillRect(x + w - 16, y + h - 14, 13, 12, WHITE);
  rect(x + w - 16, y + h - 14, 13, 12, INK);
  fillRect(x + w - 13, y + h - 15, 7, 2, INK);
  line(x + w - 14, y + h - 8, x + w - 11, y + h - 4, RED);
  line(x + w - 11, y + h - 4, x + w - 5, y + h - 12, RED);
}

function sceneTanker(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, SKY);
  fillRect(x, y + Math.floor(h * 0.55), w, h - Math.floor(h * 0.55), SEA);
  // Sun and clouds.
  circle(x + w - 14, y + 9, 6, GOLD);
  circle(x + 8, y + 7, 4, WHITE);
  circle(x + 13, y + 8, 5, WHITE);
  // Waves.
  for (let i = 0; i < 3; i++) {
    const wy = y + Math.floor(h * 0.55) + 6 + i * 8;
    for (let xx = x + 2; xx < x + w - 2; xx += 8) line(xx, wy, xx + 4, wy - 2, WHITE);
  }
  // Hull and containers.
  fillRect(x + 6, y + 22, w - 12, 10, [40, 40, 44]);
  tri(x + w - 6, y + 22, x + w - 6, y + 32, x + w - 1, y + 32, [40, 40, 44]);
  fillRect(x + 10, y + 14, 8, 8, CORAL);
  fillRect(x + 19, y + 14, 8, 8, GOLD);
  fillRect(x + 28, y + 14, 8, 8, TEAL);
  fillRect(x + 37, y + 14, 8, 8, RED);
  // Bridge tower with a red top.
  fillRect(x + w - 24, y + 10, 6, 12, WHITE);
  fillRect(x + w - 24, y + 10, 6, 3, RED);
}

function sceneSchool(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, SAND);
  // Sun and a bird.
  circle(x + w - 12, y + 9, 5, GOLD);
  line(x + 10, y + 8, x + 13, y + 6, INK);
  line(x + 13, y + 6, x + 16, y + 8, INK);
  // School building with roof and flag.
  fillRect(x + 8, y + 20, w - 16, h - 22, BRICK);
  tri(x + 6, y + 20, x + w - 6, y + 20, x + Math.floor(w / 2), y + 10, RED);
  fillRect(x + 12, y + 26, 6, 8, BLUE);
  fillRect(x + w - 18, y + 26, 6, 8, BLUE);
  fillRect(x + Math.floor(w / 2) - 3, y + 30, 6, h - 32, BROWN);
  vline(x + Math.floor(w / 2), y + 2, y + 10, INK);
  tri(x + Math.floor(w / 2), y + 2, x + Math.floor(w / 2) + 8, y + 5, x + Math.floor(w / 2), y + 8, RED);
  // Flowers and a bush along the base.
  circle(x + 5, y + h - 4, 2, GOLD);
  circle(x + 12, y + h - 3, 2, CORAL);
  circle(x + w - 6, y + h - 4, 2, GOLD);
  circle(x + w - 13, y + h - 3, 2, PURPLE);
}

function sceneQuake(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, DUSK);
  // Warning beacon on the leaning tower.
  circle(x + 20, y + h - 38, 3, RED);
  // Skyline in varied colours, one tower leaning with a crack.
  fillRect(x + 3, y + h - 24, 10, 24, BRICK);
  fillRect(x + 15, y + h - 34, 11, 34, SLATE);
  line(x + 18, y + h - 30, x + 21, y + h - 24, INK);
  line(x + 21, y + h - 24, x + 18, y + h - 18, INK);
  line(x + 18, y + h - 18, x + 22, y + h - 12, INK);
  fillRect(x + 28, y + h - 20, 9, 20, TEAL_DARK);
  fillRect(x + 39, y + h - 28, 11, 28, GOLD);
  // Lit windows.
  fillRect(x + 5, y + h - 20, 2, 2, YELLOW);
  fillRect(x + 30, y + h - 16, 2, 2, YELLOW);
  fillRect(x + 42, y + h - 24, 2, 2, YELLOW);
  // Dust and falling bits.
  circle(x + 12, y + h - 6, 2, GOLD);
  circle(x + 30, y + h - 4, 2, GOLD);
  circle(x + 44, y + 8, 2, GOLD);
  line(x + 8, y + 6, x + 12, y + 10, CORAL);
  line(x + 12, y + 6, x + 8, y + 10, CORAL);
}

function sceneRacecar(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, SKY);
  // Sun and clouds.
  circle(x + w - 14, y + 9, 6, GOLD);
  circle(x + 8, y + 7, 4, WHITE);
  circle(x + 13, y + 8, 5, WHITE);
  // Grandstand with a colourful crowd.
  fillRect(x, y + 24, w, 10, NAVY);
  let gk = 0;
  for (let xx = x + 3; xx < x + w - 3; xx += 6) {
    const cc = gk % 3 === 0 ? RED : gk % 3 === 1 ? GOLD : WHITE;
    fillRect(xx, y + 27, 3, 4, cc);
    gk++;
  }
  // Green infield strip above the track, with two trees.
  fillRect(x, y + h - 24, w, 12, GREEN);
  fillRect(x + 8, y + h - 22, 2, 6, BROWN);
  circle(x + 9, y + h - 24, 4, GREEN_DK);
  fillRect(x + w - 12, y + h - 22, 2, 6, BROWN);
  circle(x + w - 11, y + h - 24, 4, GREEN_DK);
  // Track.
  fillRect(x, y + h - 12, w, 12, [70, 70, 74]);
  hline(x, x + w, y + h - 12, WHITE);
  for (let xx = x + 4; xx < x + w; xx += 12) fillRect(xx, y + h - 7, 6, 2, WHITE);
  // Speed lines behind the car.
  hline(x + 2, x + 8, y + 24, WHITE);
  hline(x + 2, x + 6, y + 28, YELLOW);
  // Race car: body, wing, wheels.
  fillRect(x + 10, y + 22, 30, 8, RED);
  tri(x + 40, y + 22, x + 48, y + 26, x + 40, y + 30, RED);
  fillRect(x + 20, y + 16, 12, 7, RED);
  fillRect(x + 6, y + 14, 3, 12, INK);
  fillRect(x + 9, y + 16, 4, 2, INK);
  circle(x + 16, y + 32, 5, INK);
  circle(x + 16, y + 32, 2, GREY_LT);
  circle(x + 38, y + 32, 5, INK);
  circle(x + 38, y + 32, 2, GREY_LT);
  // Checkered flag.
  vline(x + w - 8, y + 6, y + 24, INK);
  fillRect(x + w - 8, y + 6, 6, 6, WHITE);
  fillRect(x + w - 5, y + 6, 3, 3, INK);
  fillRect(x + w - 8, y + 9, 3, 3, INK);
}

function sceneTennis(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, BLUE_DK);
  // Bright green court inside a blue surround.
  fillRect(x + 3, y + 3, w - 6, h - 6, [60, 170, 90]);
  // Court lines.
  rect(x + 7, y + 7, w - 14, h - 14, WHITE);
  hline(x + 7, x + w - 8, y + Math.floor(h / 2), WHITE);
  vline(x + Math.floor(w / 2), y + 7, y + h - 8, WHITE);
  // Net.
  fillRect(x + 7, y + Math.floor(h / 2) - 2, w - 14, 4, [30, 30, 34]);
  // Ball with a trail.
  circle(x + w - 16, y + 14, 5, YELLOW);
  line(x + w - 18, y + 11, x + w - 14, y + 17, WHITE);
  circle(x + w - 24, y + 20, 2, YELLOW);
  // Players in red and blue shirts.
  circle(x + 14, y + h - 14, 4, RED);
  fillRect(x + 12, y + h - 20, 4, 3, RED);
  circle(x + w - 14, y + h - 14, 4, BLUE);
  fillRect(x + w - 16, y + h - 20, 4, 3, BLUE);
}

function sceneStadium(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, NAVY);
  // Stands with a colourful crowd.
  fillRect(x + 2, y + 4, w - 4, 12, [60, 60, 66]);
  let k = 0;
  for (let xx = x + 4; xx < x + w - 4; xx += 5) {
    const cc = k % 4 === 0 ? RED : k % 4 === 1 ? GOLD : k % 4 === 2 ? WHITE : BLUE;
    fillRect(xx, y + 8, 2, 3, cc);
    k++;
  }
  // Pitch and lines.
  fillRect(x + 2, y + 18, w - 4, h - 20, [70, 180, 90]);
  ellipse(x + Math.floor(w / 2), y + Math.floor(h * 0.62), 14, 6, WHITE);
  circle(x + Math.floor(w / 2), y + Math.floor(h * 0.62), 2, WHITE);
  // Goal boxes.
  rect(x + 2, y + Math.floor(h * 0.45), 10, 16, WHITE);
  rect(x + w - 12, y + Math.floor(h * 0.45), 10, 16, WHITE);
  // Players in red and blue.
  circle(x + 14, y + h - 16, 3, RED);
  circle(x + w - 16, y + 26, 3, BLUE);
  circle(x + Math.floor(w / 2) - 10, y + h - 20, 3, RED);
  // Floodlights.
  vline(x + 5, y + 2, y + 18, WHITE);
  vline(x + w - 6, y + 2, y + 18, WHITE);
  circle(x + 5, y + 3, 2, YELLOW);
  circle(x + w - 6, y + 3, 2, YELLOW);
  // Ball and scoreboard (derby preview: no score yet, show VS).
  circle(x + w - 12, y + h - 10, 4, WHITE);
  fillRect(x + 5, y + h - 12, 20, 8, INK);
  drawText(x + 9, y + h - 11, 'VS', 1, YELLOW);
}

function sceneShopping(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, SAND);
  // Store awning.
  for (let i = 0; i < 6; i++) fillRect(x + 2 + i * 9, y + 4, 9, 8, i % 2 === 0 ? CORAL : WHITE);
  fillRect(x + 2, y + 12, w - 4, 2, INK);
  // Shopfront windows with colourful goods.
  fillRect(x + 4, y + 16, 12, 6, TEAL);
  fillRect(x + 20, y + 16, 12, 6, GOLD);
  fillRect(x + 36, y + 16, 12, 6, PURPLE);
  // Shopping bags.
  fillRect(x + 6, y + 24, 12, 14, TEAL);
  fillRect(x + 9, y + 21, 6, 3, TEAL);
  fillRect(x + 22, y + 26, 12, 14, ORANGE);
  fillRect(x + 25, y + 23, 6, 3, ORANGE);
  fillRect(x + 38, y + 22, 12, 14, PURPLE);
  fillRect(x + 41, y + 19, 6, 3, PURPLE);
  fillRect(x + w - 16, y + 26, 12, 14, GREEN);
  fillRect(x + w - 13, y + 23, 6, 3, GREEN);
  // Price tag with %.
  circle(x + w - 10, y + 10, 8, GOLD);
  drawText(x + w - 14, y + 7, '%', 1, WHITE);
}

function sceneAirstrike(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, DUSK);
  // Buildings in brick and slate blue.
  fillRect(x + 4, y + h - 22, 14, 22, BRICK);
  fillRect(x + 22, y + h - 30, 14, 30, SLATE);
  fillRect(x + 40, y + h - 18, 10, 18, TEAL_DARK);
  // Windows.
  fillRect(x + 7, y + h - 18, 3, 3, YELLOW);
  fillRect(x + 25, y + h - 26, 3, 3, YELLOW);
  fillRect(x + 30, y + h - 18, 3, 3, YELLOW);
  fillRect(x + 42, y + h - 14, 3, 3, YELLOW);
  // Smoke and flash.
  circle(x + 14, y + 8, 6, GREY);
  circle(x + 22, y + 5, 5, GREY_LT);
  circle(x + 30, y + 9, 4, GREY);
  burst(x + 28, y + 22, 6, ORANGE);
  burst(x + 28, y + 22, 3, YELLOW);
  // Red alert light on the tallest building.
  circle(x + 29, y + h - 33, 2, RED);
}

function sceneFlood(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, SKY);
  // Storm cloud and lightning.
  circle(x + 12, y + 6, 5, GREY);
  circle(x + 20, y + 5, 6, GREY_LT);
  line(x + 30, y + 4, x + 27, y + 10, YELLOW);
  line(x + 27, y + 10, x + 31, y + 10, YELLOW);
  line(x + 31, y + 10, x + 28, y + 15, YELLOW);
  // Rain.
  for (let i = 0; i < 6; i++) {
    const rx = x + 4 + i * 9;
    line(rx, y + 4, rx - 3, y + 12, BLUE_DK);
  }
  // Roofs poking out of the water.
  tri(x + 4, y + 26, x + 18, y + 26, x + 11, y + 16, CORAL);
  tri(x + 24, y + 28, x + 40, y + 28, x + 32, y + 18, TEAL_DARK);
  tri(x + 42, y + 26, x + 52, y + 26, x + 47, y + 18, GOLD);
  // Water.
  fillRect(x, y + 28, w, h - 28, SEA);
  for (let i = 0; i < 3; i++) {
    const wy = y + 34 + i * 7;
    for (let xx = x + 3; xx < x + w - 3; xx += 10) line(xx, wy, xx + 5, wy - 2, WHITE);
  }
  // Life ring floating on the water.
  circle(x + w - 14, y + 42, 5, YELLOW);
  circle(x + w - 14, y + 42, 2, SEA);
}

function sceneBank(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, SAND);
  // Sun.
  circle(x + w - 12, y + 9, 5, GOLD);
  // Pediment and columns in warm stone.
  tri(x + 6, y + 8, x + w - 6, y + 8, x + Math.floor(w / 2), y + 2, SLATE);
  fillRect(x + 8, y + 16, 4, 22, [220, 215, 195]);
  fillRect(x + 20, y + 16, 4, 22, [220, 215, 195]);
  fillRect(x + w - 24, y + 16, 4, 22, [220, 215, 195]);
  fillRect(x + w - 12, y + 16, 4, 22, [220, 215, 195]);
  fillRect(x + 6, y + 38, w - 12, 3, GREY);
  fillRect(x + 4, y + 41, w - 8, 3, GREY_LT);
  // Red carpet on the steps.
  fillRect(x + Math.floor(w / 2) - 8, y + 38, 16, 6, RED);
  // Dollar coin.
  circle(x + Math.floor(w / 2), y + 26, 7, GOLD);
  drawText(x + Math.floor(w / 2) - 3, y + 23, '$', 1, WHITE);
}

function sceneRocket(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, SKY_DK);
  // Stars and a cloud.
  circle(x + 8, y + 6, 1, WHITE);
  circle(x + 16, y + 12, 1, WHITE);
  circle(x + w - 10, y + 6, 1, WHITE);
  circle(x + w - 18, y + 14, 1, WHITE);
  circle(x + w - 24, y + 30, 4, WHITE);
  circle(x + w - 19, y + 31, 5, WHITE);
  // Launch pad.
  fillRect(x + 8, y + h - 8, w - 16, 6, BROWN);
  // Rocket body with a red stripe, nose cone and fins.
  const cx = x + Math.floor(w / 2);
  fillRect(cx - 4, y + 8, 8, h - 24, [240, 240, 240]);
  fillRect(cx - 4, y + 22, 8, 4, RED);
  tri(cx - 4, y + 8, cx + 4, y + 8, cx, y + 2, RED);
  fillRect(cx - 7, y + h - 20, 3, 6, CORAL);
  fillRect(cx + 4, y + h - 20, 3, 6, CORAL);
  // Flame and smoke at the base.
  burst(cx, y + h - 12, 5, ORANGE);
  burst(cx, y + h - 12, 3, YELLOW);
  circle(cx - 9, y + h - 6, 3, GREY_LT);
  circle(cx + 9, y + h - 6, 3, GREY_LT);
}

function drawScene(id: string, x: number, y: number, w: number, h: number): void {
  if (id === 'taipei') sceneTaipei(x, y, w, h);
  else if (id === 'madrid') sceneMadrid(x, y, w, h);
  else if (id === 'tanker') sceneTanker(x, y, w, h);
  else if (id === 'school') sceneSchool(x, y, w, h);
  else if (id === 'quake') sceneQuake(x, y, w, h);
  else if (id === 'racecar') sceneRacecar(x, y, w, h);
  else if (id === 'tennis') sceneTennis(x, y, w, h);
  else if (id === 'stadium') sceneStadium(x, y, w, h);
  else if (id === 'shopping') sceneShopping(x, y, w, h);
  else if (id === 'airstrike') sceneAirstrike(x, y, w, h);
  else if (id === 'flood') sceneFlood(x, y, w, h);
  else if (id === 'bank') sceneBank(x, y, w, h);
  else if (id === 'rocket') sceneRocket(x, y, w, h);
}

// ---------------------------------------------------------------------------
// World map: rough continent polygons in lon/lat, drawn into the map strip.
// ---------------------------------------------------------------------------

const CONTINENTS: number[][][] = [
  // North America.
  [
    [-168, 66], [-140, 70], [-120, 72], [-95, 80], [-75, 73], [-60, 62], [-55, 52], [-65, 45],
    [-75, 38], [-80, 32], [-81, 26], [-90, 21], [-97, 16], [-92, 14], [-83, 9], [-79, 9],
    [-86, 12], [-92, 15], [-97, 16], [-105, 20], [-110, 24], [-117, 33], [-125, 40],
    [-124, 48], [-135, 58], [-155, 58], [-165, 60],
  ],
  // Greenland.
  [[-45, 60], [-40, 65], [-30, 68], [-22, 70], [-25, 76], [-35, 80], [-55, 76], [-58, 70], [-52, 64]],
  // South America.
  [
    [-79, 9], [-77, 4], [-80, -3], [-81, -6], [-77, -12], [-72, -18], [-70, -23], [-70, -30],
    [-72, -38], [-73, -46], [-70, -54], [-66, -55], [-65, -45], [-58, -38], [-52, -32],
    [-48, -27], [-41, -22], [-35, -8], [-40, -3], [-44, -2], [-50, 0], [-55, 5],
    [-60, 8], [-70, 11], [-75, 10],
  ],
  // Africa.
  [
    [-17, 15], [-17, 21], [-10, 27], [-6, 33], [0, 36], [10, 37], [20, 32], [30, 31],
    [32, 31], [35, 28], [38, 22], [39, 18], [43, 11], [48, 11], [51, 10], [46, 5],
    [41, -2], [40, -10], [36, -18], [33, -26], [28, -33], [20, -35], [17, -30],
    [14, -22], [12, -12], [9, -1], [9, 4], [-8, 4], [-13, 8],
  ],
  // Europe.
  [
    [-10, 36], [-9, 38], [-9, 43], [-2, 44], [-2, 48], [-5, 48], [-1, 50], [2, 51],
    [4, 53], [8, 57], [10, 59], [18, 56], [21, 55], [24, 58], [28, 60], [30, 62],
    [25, 65], [20, 70], [15, 70], [12, 68], [5, 60], [-5, 58], [-10, 54], [-10, 48],
  ],
  // Asia (with the Middle East).
  [
    [30, 62], [40, 68], [50, 70], [60, 70], [70, 72], [80, 73], [90, 75], [100, 77],
    [110, 74], [120, 73], [130, 72], [140, 72], [150, 70], [160, 66], [170, 66],
    [178, 65], [170, 60], [162, 56], [158, 52], [150, 59], [142, 50], [140, 40],
    [135, 35], [130, 33], [127, 35], [122, 38], [120, 32], [115, 23], [110, 20],
    [108, 18], [105, 10], [103, 8], [100, 6], [98, 10], [95, 16], [92, 21],
    [90, 22], [86, 20], [80, 15], [77, 8], [75, 12], [72, 20], [68, 23],
    [66, 25], [62, 25], [58, 26], [56, 27], [52, 28], [50, 29], [48, 30],
    [44, 29], [40, 28], [38, 24], [35, 28], [36, 36], [33, 36], [30, 36],
    [27, 37], [26, 40], [28, 45], [30, 50], [32, 55],
  ],
  // Australia.
  [
    [113, -22], [114, -30], [115, -35], [120, -34], [124, -33], [129, -32], [132, -32],
    [135, -35], [137, -35], [140, -38], [145, -38], [150, -37], [153, -32], [153, -27],
    [150, -23], [146, -19], [142, -15], [142, -11], [137, -12], [135, -15], [132, -12],
    [130, -13], [126, -14], [122, -17], [118, -20],
  ],
];

function mapXY(lon: number, lat: number, x0: number, y0: number, w: number, h: number): [number, number] {
  const x = x0 + ((lon + 180) / 360) * w;
  const y = y0 + ((78 - lat) / 136) * h;
  return [Math.round(x), Math.round(y)];
}

function drawMap(x0: number, y0: number, w: number, h: number): void {
  const seaPaint = SEA;
  const landPaint = LAND;
  fillRect(x0, y0, w, h, seaPaint);
  let ci = 0;
  while (ci < CONTINENTS.length) {
    const shape = CONTINENTS[ci]!;
    const outline = shape.map(([lo, la]) => mapXY(lo, la, x0, y0, w, h));
    poly(outline, landPaint);
    ci++;
  }
  // Numbered red dots for the 13 featured stories first, then the extra
  // dots (place labels from the listed stories). A dot that sits on a
  // featured story is drawn only once, carrying the number.
  let fi = 0;
  while (fi < FEATURED.length) {
    const story = FEATURED[fi]!;
    const [dx, dy] = mapXY(story.lon, story.lat, x0, y0, w, h);
    circle(dx, dy, 4, RED);
    circle(dx, dy, 2, WHITE);
    drawText(dx + 6, dy - 3, String(story.n), 1, RED);
    fi++;
  }
  for (const dot of DOTS) {
    const [lo, la, tag] = dot;
    const dup = FEATURED.some((s) => s.lon === lo && s.lat === la);
    if (dup) continue;
    const [dx, dy] = mapXY(lo, la, x0, y0, w, h);
    circle(dx, dy, 4, RED);
    circle(dx, dy, 2, WHITE);
    if (tag === '') continue;
    const tagW = textW(tag, 1);
    let tx = dx + 6;
    if (tx + tagW > x0 + w - 2) tx = dx - 6 - tagW;
    let ty = dy - 3;
    if (ty < y0 + 1) ty = dy + 4;
    drawText(tx, ty, tag, 1, INK);
  }
}

// ---------------------------------------------------------------------------
// Page layout.
// ---------------------------------------------------------------------------

function drawHeader(): void {
  // Masthead: title, red rule, date line, counts line, black rule.
  const side = 14;
  const span = W - side * 2;
  const lines: [number, string, number, RGB][] = [
    [10, 'THE WORLD IN ONE DAY', 4, INK],
    [54, 'SUNDAY, 29 NOVEMBER 2026', 2, INK],
    [74, '36 STORIES · 9 REGIONS · 18 SOURCES · 13 FIELDS', 1, BLUE],
  ];
  let li = 0;
  while (li < lines.length) {
    const [top, words, zoom, paint] = lines[li]!;
    centred(top, words, zoom, paint);
    li++;
  }
  fillRect(side, 46, span, 3, RED);
  fillRect(side, 92, span, 2, INK);
}

function drawPanel(s: Story, x: number, y: number, w: number, h: number, lead: boolean): void {
  const innerX = x + 1;
  const innerY = y + 1;
  const pictureH = lead ? 100 : 96;
  const textX = x + 6;
  const textWdt = w - 12;
  rect(x, y, w, h, INK);
  drawScene(s.scene, innerX, innerY, w - 2, pictureH);
  // Number badge over the scene's top-left corner.
  fillRect(innerX, innerY, 16, 16, RED);
  const digitX = innerX + (s.n < 10 ? 5 : 2);
  drawText(digitX, y + 5, String(s.n), 1, WHITE);
  // Field tag in the story's colour, then headline and body.
  let cursor = y + pictureH + 5;
  drawText(textX, cursor, s.field, 1, s.color);
  cursor += 10;
  const headLines = wrap(s.title, textWdt, 2);
  let hi = 0;
  while (hi < headLines.length) {
    drawText(textX, cursor, headLines[hi]!, 2, INK);
    cursor += 15;
    hi++;
  }
  cursor += 2;
  const bodyLines = wrap(s.body, textWdt, 1);
  let bi = 0;
  while (bi < bodyLines.length) {
    drawText(textX, cursor, bodyLines[bi]!, 1, BODY);
    cursor += 9;
    bi++;
  }
}

// The counts now live in the masthead (classic style); no numbers box.

function drawTimeline(y: number): void {
  const edge = 14;
  const barW = W - edge * 2;
  const caption = "WHEN THE DAY'S NEWS BROKE";
  drawText(edge, y, 'SUNDAY IN UTC', 1, RED);
  drawText(W - edge - textW(caption, 1), y, caption, 1, BLUE);
  const barTop = y + 18;
  fillRect(edge, barTop, barW, 4, BLUE);
  const tickX = (hh: number): number => edge + Math.round((hh / 24) * barW);
  let hh = 0;
  while (hh <= 24) {
    const tx = tickX(hh);
    fillRect(tx, barTop - 3, 2, 10, INK);
    drawText(tx - 6, barTop - 13, String(hh).padStart(2, '0'), 1, INK);
    hh += 4;
  }
  let ei = 0;
  while (ei < TIMELINE.length) {
    const [t, label] = TIMELINE[ei]!;
    const tx = tickX(t);
    circle(tx, barTop + 2, 5, RED);
    circle(tx, barTop + 2, 2, WHITE);
    drawText(tx - Math.round(textW(label, 1) / 2), barTop + 10, label, 1, INK);
    ei++;
  }
}

function drawAlso(y: number): void {
  const edge = 14;
  const span = W - edge * 2;
  const numW = 20;
  const col2 = W / 2 + 10;
  drawText(edge, y, 'ALSO ON SUNDAY — 23 MORE STORIES', 2, INK);
  fillRect(edge, y + 18, span, 3, RED);
  const listTop = y + 26;
  const leftCol = MORE.slice(0, 12);
  const rightCol = MORE.slice(12);
  const paintCol = (items: { n: number; title: string }[], colX: number): void => {
    let i = 0;
    while (i < items.length) {
      const item = items[i]!;
      drawText(colX, listTop + i * 10, String(item.n) + '.', 1, RED);
      drawText(colX + numW, listTop + i * 10, item.title, 1, INK);
      i++;
    }
  };
  paintCol(leftCol, edge);
  paintCol(rightCol, col2);
}

function drawDateCheck(y: number): void {
  const edge = 14;
  const span = W - edge * 2;
  const pad = 6;
  const rows = [
    'DATE CHECK — EVERY STORY HERE HAPPENED OR WAS FIRST REPORTED ON SUNDAY 29 NOVEMBER 2026.',
    'LEFT OUT: MACY\'S 100TH PARADE (SAT 28 NOV) — US THANKSGIVING STORM (26 NOV) — MERKURY SUNK (22 NOV).',
  ];
  fillRect(edge, y, span, 28, RED);
  let ri = 0;
  while (ri < rows.length) {
    drawText(edge + pad, y + 4 + ri * 11, rows[ri]!, 1, WHITE);
    ri++;
  }
}

function drawPage(): void {
  const edge = 14;
  const gap = 8;
  const leadW = 326;
  const leadH = 190;
  const leadTop = 100;
  const smallW = 192;
  const smallH = 186;
  const smallTop = 298;
  const rowStep = 194;
  fillRect(0, 0, W, H, PAPER);
  drawHeader();
  // Row 1: 3 lead panels.
  let i = 0;
  while (i < 3) {
    drawPanel(FEATURED[i]!, edge + i * (leadW + gap), leadTop, leadW, leadH, true);
    i++;
  }
  // Rows 2 and 3: 5 panels each.
  let r = 0;
  while (r < 2) {
    let j = 0;
    while (j < 5) {
      drawPanel(FEATURED[3 + r * 5 + j]!, edge + j * (smallW + gap), smallTop + r * rowStep, smallW, smallH, false);
      j++;
    }
    r++;
  }
  // Map.
  const mapTitle = 'WHERE IT HAPPENED';
  const mapNote = 'RED DOTS = THE 13 FEATURED STORIES';
  drawText(edge, 686, mapTitle, 2, INK);
  fillRect(edge, 701, textW(mapTitle, 2), 2, BLUE);
  drawText(W - edge - textW(mapNote, 1), 689, mapNote, 1, RED);
  drawMap(edge, 704, W - edge * 2, 90);
  // Timeline.
  drawTimeline(802);
  // Also list + date check.
  drawAlso(846);
  drawDateCheck(990);
}

// ---------------------------------------------------------------------------
// Entry point: draw, then write entry.png next to the output directory.
// ---------------------------------------------------------------------------

function main(): void {
  drawPage();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? 'out';
  mkdirSync(outDir, { recursive: true });
  const png = writePNG(W, H, px);
  writeFileSync(join(outDir, 'entry.png'), png);
}

main();
