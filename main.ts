// Tiny Robot Coffee Buddy Art Jam — entry program.
//
// The artwork (entry.png, 1024x1024) ships beside this file. This program
// does one thing: it validates the bundled artwork against the competition
// gate (whole PNG, square, at most 1024x1024 px, at most 1 MiB) and writes
// an exact copy of it to /output/entry.png. No network, no randomness, no
// image processing — the output is byte-identical to the bundled file, so
// every run produces the same artifact.

import { copyFileSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_BYTES = 1_048_576; // 1 MiB
const MAX_DIMENSION = 1024;

const repoDir = dirname(fileURLToPath(import.meta.url));
const sourcePath = join(repoDir, "entry.png");
const outputDir = "/output";
const outputPath = join(outputDir, "entry.png");

function fail(message: string): never {
  console.error(`entry failed: ${message}`);
  process.exit(1);
}

// Read the bundled artwork and check it is a whole PNG within the gate.
const bytes = readFileSync(sourcePath);

if (bytes.length < 33) {
  fail(`entry.png is truncated (${bytes.length} bytes)`);
}
if (!bytes.subarray(0, 8).equals(PNG_MAGIC)) {
  fail("entry.png does not start with the PNG magic bytes");
}
if (bytes.length > MAX_BYTES) {
  fail(`entry.png is ${bytes.length} bytes, over the ${MAX_BYTES} byte limit`);
}

// Parse the IHDR chunk (bytes 16..24 hold width and height, big-endian).
if (bytes.toString("ascii", 12, 16) !== "IHDR") {
  fail("entry.png has no IHDR chunk where one is expected");
}
const width = bytes.readUInt32BE(16);
const height = bytes.readUInt32BE(20);
if (width !== height) {
  fail(`entry.png is ${width}x${height}, not square`);
}
if (width > MAX_DIMENSION || width === 0) {
  fail(`entry.png is ${width}x${height}, outside the 1..${MAX_DIMENSION} px range`);
}

// The PNG must end with a complete IEND chunk, otherwise it is truncated.
const iend = bytes.subarray(bytes.length - 12);
if (
  iend.readUInt32BE(0) !== 0 ||
  iend.toString("ascii", 4, 8) !== "IEND"
) {
  fail("entry.png has no complete IEND chunk");
}

mkdirSync(outputDir, { recursive: true });
copyFileSync(sourcePath, outputPath);

// Re-read the output and compare it byte for byte with the source: a
// truncated or corrupted copy must fail loudly instead of being judged.
const copied = readFileSync(outputPath);
if (!copied.equals(bytes)) {
  fail(
    `output differs from the bundled artwork ` +
      `(${copied.length} bytes written, ${bytes.length} expected)`
  );
}

const written = statSync(outputPath);

console.log(
  `wrote ${outputPath}: PNG ${width}x${height}, ${written.size} bytes`
);
