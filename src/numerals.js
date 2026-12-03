// Numerals three dots wide and five high: fifteen marks to a digit, row by row from the top.

const SHAPES = [
  '111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001',
  '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111',
];

// The dots of a whole number, as [x, y] from its top left corner, each mark `scale` dots square.
export function numeral(number, scale = 1) {
  const text = String(number);
  if (!/^\d+$/.test(text)) throw new RangeError(`a whole number of digits, not ${text}`);
  const dots = [];
  text.split('').forEach((digit, place) => {
    const shape = SHAPES[+digit];
    for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) {
      if (shape[j * 3 + i] !== '1') continue;
      for (let v = 0; v < scale; v++) for (let u = 0; u < scale; u++) dots.push([(place * 4 + i) * scale + u, j * scale + v]);
    }
  });
  return dots;
}

export function numeralWidth(number, scale = 1) {
  return (String(number).length * 4 - 1) * scale;
}
