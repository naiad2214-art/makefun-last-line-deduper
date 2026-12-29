const fs = require("fs");
const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const name = fs.readdirSync(inputDir).find((file) => file.endsWith(".in"));
const buf = fs.readFileSync(inputDir + "/" + name);

// Walk the bytes backwards, hashing each line as it is met. The first
// time a line is met from the end is its last occurrence, so kept lines
// are collected in reverse order. An open-addressing table stores the
// hash and byte range of every distinct line; hash matches are always
// confirmed byte by byte, so collisions cannot merge different lines.
let capacity = 1024;
while (capacity * 8 < buf.length) capacity *= 2;
let mask = capacity - 1;
let tableHash = new Uint32Array(capacity);
let tableStart = new Int32Array(capacity); // start + 1, 0 means empty
let tableEnd = new Int32Array(capacity);
let distinct = 0;
const keptStart = [];
const keptEnd = [];
let keptBytes = 0;

function grow() {
  const oldHash = tableHash, oldStart = tableStart, oldEnd = tableEnd;
  capacity *= 2;
  mask = capacity - 1;
  tableHash = new Uint32Array(capacity);
  tableStart = new Int32Array(capacity);
  tableEnd = new Int32Array(capacity);
  for (let i = 0; i < oldStart.length; i++) {
    if (!oldStart[i]) continue;
    let slot = (oldHash[i] ^ (oldEnd[i] - oldStart[i] + 1)) & mask;
    while (tableStart[slot]) slot = (slot + 1) & mask;
    tableHash[slot] = oldHash[i];
    tableStart[slot] = oldStart[i];
    tableEnd[slot] = oldEnd[i];
  }
}

function consider(start, end, hash) {
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 2246822519) >>> 0;
  hash = (hash ^ (hash >>> 13)) >>> 0;
  if (distinct * 10 > capacity * 7) grow();
  let slot = (hash ^ (end - start)) & mask;
  while (tableStart[slot]) {
    if (tableHash[slot] === hash && tableEnd[slot] - tableStart[slot] + 1 === end - start) {
      let same = true;
      const other = tableStart[slot] - 1;
      for (let i = 0; i < end - start; i++) {
        if (buf[other + i] !== buf[start + i]) { same = false; break; }
      }
      if (same) return;
    }
    slot = (slot + 1) & mask;
  }
  tableHash[slot] = hash;
  tableStart[slot] = start + 1;
  tableEnd[slot] = end;
  distinct += 1;
  keptStart.push(start);
  keptEnd.push(end);
  keptBytes += end - start + 1;
}

let lineEnd = buf.length;
let i = buf.length - 1;
if (i >= 0 && buf[i] === 10) { lineEnd = i; i -= 1; }
let hash = 5381;
for (; i >= 0; i--) {
  const byte = buf[i];
  if (byte === 10) {
    consider(i + 1, lineEnd, hash >>> 0);
    lineEnd = i;
    hash = 5381;
  } else {
    hash = (((hash << 5) + hash) ^ byte) | 0;
  }
}
if (buf.length > 0) consider(0, lineEnd, hash >>> 0);

const out = Buffer.alloc(keptBytes);
let pos = 0;
for (let k = keptStart.length - 1; k >= 0; k--) {
  buf.copy(out, pos, keptStart[k], keptEnd[k]);
  pos += keptEnd[k] - keptStart[k];
  out[pos++] = 10;
}
fs.writeFileSync(outputDir + "/" + name.replace(/\.in$/, ".out"), out);
