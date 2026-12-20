import fs from 'node:fs';

// Fast bulk IBAN validator: one candidate per line in, "<CC> VALID|INVALID" out.
// Strip spaces, uppercase; valid iff len 15..34, /^[A-Z]{2}\d{2}[A-Z0-9]+$/,
// and rearranged (first 4 to end, A-Z -> 10..35) value % 97 == 1.
let data: Buffer;
let outPath: string | null = null;
try {
  const files = fs.readdirSync('/input').filter((f) => f.endsWith('.in'));
  if (files.length) {
    data = fs.readFileSync('/input/' + files[0]);
    outPath = '/output/' + files[0].replace(/\.in$/, '.out');
    fs.mkdirSync('/output', { recursive: true });
  } else {
    data = fs.readFileSync(0);
  }
} catch {
  data = fs.readFileSync(0);
}

const out: string[] = [];
const buf = new Uint8Array(64);
let lineStart = 0;

function processLine(start: number, end: number) {
  let n = 0;
  for (let i = start; i < end; i++) {
    let c = data[i];
    if (c === 32 || c === 13) continue; // spaces stripped per spec; CR tolerated for CRLF input
    if (c >= 97 && c <= 122) c -= 32;
    if (n < 64) buf[n] = c;
    n++;
  }
  const isLetter = (c: number) => c >= 65 && c <= 90;
  const cc = n >= 2 && isLetter(buf[0]) && isLetter(buf[1])
    ? String.fromCharCode(buf[0], buf[1])
    : 'XX';
  let valid = false;
  if (cc !== 'XX' && n >= 15 && n <= 34 &&
      buf[2] >= 48 && buf[2] <= 57 && buf[3] >= 48 && buf[3] <= 57) {
    valid = true;
    let rem = 0;
    for (let k = 0; k < n; k++) {
      const c = buf[(k + 4) % n];
      if (c >= 48 && c <= 57) {
        rem = (rem * 10 + (c - 48)) % 97;
      } else if (isLetter(c)) {
        rem = (rem * 100 + (c - 55)) % 97;
      } else {
        valid = false;
        break;
      }
    }
    if (valid) valid = rem === 1;
  }
  out.push(cc + (valid ? ' VALID' : ' INVALID'));
}

for (let i = 0; i < data.length; i++) {
  if (data[i] === 10) {
    processLine(lineStart, i);
    lineStart = i + 1;
  }
}
if (lineStart < data.length) processLine(lineStart, data.length);

const text = out.join('\n') + (out.length ? '\n' : '');
if (outPath) fs.writeFileSync(outPath, text);
else process.stdout.write(text);
