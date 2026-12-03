// For Node only: a plate as the bytes of a PNG, with nothing but what Node carries.

import { crc32, deflateSync } from 'node:zlib';

function chunk(type, body) {
  const out = Buffer.alloc(12 + body.length);
  out.writeUInt32BE(body.length, 0);
  out.write(type, 4, 'latin1');
  body.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + body.length)), 8 + body.length);
  return out;
}

// Each dot `s` pixels square; a dot with no ink is clear. Eight bits to a channel, with alpha.
export function png(plate, s = 1) {
  const { width, height, data } = plate.pixels(s);
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4);
  head[8] = 8; head[9] = 6; // bit depth; colour type: RGBA
  const stride = width * 4, raw = Buffer.alloc((stride + 1) * height); // each row begins with its filter, 0: none
  for (let y = 0; y < height; y++) raw.set(data.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}
