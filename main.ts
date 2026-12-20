import fs from 'node:fs';

// Fast bulk IBAN validator: one candidate per line in, "<CC> VALID|INVALID" out.
// Strip spaces, uppercase; valid iff len 15..34, /^[A-Z]{2}\d{2}[A-Z0-9]+$/,
// and rearranged (first 4 to end, A-Z -> 10..35) value % 97 == 1.
// Formal grading: every /input/<id>.in maps to /output/<id>.out.
const buf = new Uint8Array(64);

function run(data: Buffer): string {
  const out: string[] = [];
  let lineStart = 0;
  const line = (start: number, end: number) => {
    let n = 0;
    for (let i = start; i < end; i++) {
      let c = data[i];
      if (c === 32 || c === 13) continue; // spaces stripped per spec; CR tolerated for CRLF
      if (c >= 97 && c <= 122) c -= 32;
      if (n < 64) buf[n] = c;
      n++;
    }
    const isLetter = (c: number) => c >= 65 && c <= 90;
    const lead = n >= 2 && isLetter(buf[0]) && isLetter(buf[1]);
    const cc = lead ? String.fromCharCode(buf[0], buf[1]) : 'XX';
    let valid = false;
    if (lead && n >= 15 && n <= 34 &&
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
  };
  for (let i = 0; i < data.length; i++) {
    if (data[i] === 10) {
      line(lineStart, i);
      lineStart = i + 1;
    }
  }
  if (lineStart < data.length) line(lineStart, data.length);
  return out.join('\n') + (out.length ? '\n' : '');
}

let files: string[] = [];
try {
  files = fs.readdirSync('/input').filter((f) => f.endsWith('.in'));
} catch { /* no /input: stdin mode */ }

if (files.length) {
  fs.mkdirSync('/output', { recursive: true });
  for (const f of files) {
    const data = fs.readFileSync('/input/' + f);
    fs.writeFileSync('/output/' + f.replace(/\.in$/, '.out'), run(data));
  }
} else {
  process.stdout.write(run(fs.readFileSync(0)));
}
