// Genera le icone PNG dell'app (quadrato rosso con una "T" bianca e due archi contactless)
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = b => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
function png(S) {
  const raw = Buffer.alloc(S * (S * 3 + 1));
  for (let y = 0; y < S; y++) {
    raw[y * (S * 3 + 1)] = 0;
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      let w = (u > .26 && u < .62 && v > .26 && v < .38) || (u > .38 && u < .50 && v > .26 && v < .76);
      const dx = u - .52, dy = v - .52, r = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
      if (dx > 0 && Math.abs(ang) < .75 && ((r > .2 && r < .25) || (r > .29 && r < .34))) w = true;
      const o = y * (S * 3 + 1) + 1 + x * 3;
      if (w) raw[o] = raw[o + 1] = raw[o + 2] = 255; else { raw[o] = 0xe8; raw[o + 1] = 0x25; raw[o + 2] = 0x1a; }
    }
  }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(S, 0); ih.writeUInt32BE(S, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const out = process.argv[2];
for (const s of [180, 512]) fs.writeFileSync(path.join(out, `icon-${s}.png`), png(s));
console.log('icone create');
