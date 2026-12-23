// The band's app icon (src/common/icon.png), drawn as the Wear OS app's (its adaptive icon,
// apps/wearos/android/.../ic_launcher_foreground.xml): a turn arrow in the accent leaving a white
// dot, on the dark ground, in a circle. Written with distance fields and zlib: no image library.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const SIZE = 120;
// the vector icon's 108 box, its 66 safe zone filling the icon
const K = SIZE / 66;
const at = (v) => (v - 21) * K;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const BG = hex('#0b0f14');
const ACCENT = hex('#4fc3f7');
const WHITE = [255, 255, 255];

const segDist = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
};
// inside a triangle: negative distance
const triDist = (px, py, pts) => {
  let d = Infinity;
  let sign = 0;
  for (let i = 0; i < 3; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % 3];
    d = Math.min(d, segDist(px, py, ax, ay, bx, by));
    sign += (bx - ax) * (py - ay) - (by - ay) * (px - ax) > 0 ? 1 : -1;
  }
  return Math.abs(sign) === 3 ? -d : d;
};

// the arrow: up from the dot, a rounded corner, right; then its head
const stroke = [
  [44, 74, 44, 56],
  [44, 56, 46, 50],
  [46, 50, 52, 48],
  [52, 48, 64, 48],
].map((s) => s.map(at));
const head = [
  [62, 36],
  [78, 48],
  [62, 60],
].map(([x, y]) => [at(x), at(y)]);
const dot = [at(44), at(82), 5 * K];
const half = 4.5 * K;

const cover = (d) => Math.max(0, Math.min(1, 0.5 - d));
const rows = [];
for (let y = 0; y < SIZE; y++) {
  const row = [0];
  for (let x = 0; x < SIZE; x++) {
    const px = x + 0.5;
    const py = y + 0.5;
    const circle = cover(Math.hypot(px - SIZE / 2, py - SIZE / 2) - SIZE / 2);
    const arrow = Math.max(cover(Math.min(...stroke.map((s) => segDist(px, py, ...s))) - half), cover(triDist(px, py, head)));
    const white = cover(Math.hypot(px - dot[0], py - dot[1]) - dot[2]);
    let c = BG;
    c = c.map((v, i) => v + (ACCENT[i] - v) * arrow);
    c = c.map((v, i) => v + (WHITE[i] - v) * white);
    row.push(...c.map(Math.round), Math.round(255 * circle));
  }
  rows.push(Buffer.from(row));
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const sum = Buffer.alloc(4);
  sum.writeUInt32BE(crc(body));
  return Buffer.concat([len, body, sum]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  // level 0: stored blocks, the same bytes with every zlib (CI checks the file is the script's)
  chunk('IDAT', deflateSync(Buffer.concat(rows), { level: 0 })),
  chunk('IEND', Buffer.alloc(0)),
]);
writeFileSync(new URL('../src/common/icon.png', import.meta.url), png);
console.log(`src/common/icon.png: ${png.length} bytes`);
