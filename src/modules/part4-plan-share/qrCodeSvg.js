/**
 * Lightweight ISO/IEC 18004 QR Code SVG generator (Byte mode, ECC Level L, Versions 1–15).
 * Zero external dependencies — encodes UTF-8 strings up to ~520 bytes into a scannable SVG path.
 */

export const QR_DENSE_VERSION_THRESHOLD = 9;
export const QR_DENSE_BYTE_THRESHOLD = 220;

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) {
      x ^= 0x11d;
    }
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) {
    return 0;
  }
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function buildRsGenerator(ecCount) {
  let poly = [1];
  for (let i = 0; i < ecCount; i += 1) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function computeRsEc(dataBytes, ecCount) {
  const gen = buildRsGenerator(ecCount);
  const res = new Uint8Array(ecCount);
  for (let i = 0; i < dataBytes.length; i += 1) {
    const factor = dataBytes[i] ^ res[0];
    for (let j = 0; j < ecCount - 1; j += 1) {
      res[j] = res[j + 1] ^ gfMul(gen[j + 1], factor);
    }
    res[ecCount - 1] = gfMul(gen[ecCount], factor);
  }
  return res;
}

// Level L tables for Versions 1–15: [totalDataCodewords, ecPerBlock, [[blockCount, dataPerBlock], ...]]
const VERSION_L_SPECS = [
  null,
  [19, 7, [[1, 19]]],
  [34, 10, [[1, 34]]],
  [55, 15, [[1, 55]]],
  [80, 20, [[1, 80]]],
  [108, 26, [[1, 108]]],
  [136, 18, [[2, 68]]],
  [156, 20, [[2, 78]]],
  [194, 24, [[2, 97]]],
  [232, 30, [[2, 116]]],
  [274, 18, [[2, 68], [2, 69]]],
  [324, 20, [[4, 81]]],
  [370, 24, [[2, 92], [2, 93]]],
  [428, 26, [[4, 107]]],
  [461, 30, [[3, 115], [1, 116]]],
  [523, 22, [[5, 87], [1, 88]]],
];

const ALIGNMENT_POSITIONS = [
  null,
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
  [6, 30, 54],
  [6, 32, 58],
  [6, 34, 62],
  [6, 26, 46, 66],
  [6, 26, 48, 70],
];

const MASK_PREDICATES = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

function toUtf8Bytes(text) {
  if (typeof TextEncoder === 'function') {
    return Array.from(new TextEncoder().encode(text));
  }
  const encoded = unescape(encodeURIComponent(text));
  const bytes = [];
  for (let i = 0; i < encoded.length; i += 1) {
    bytes.push(encoded.charCodeAt(i));
  }
  return bytes;
}

function chooseVersionForByteLength(byteLength) {
  for (let v = 1; v < VERSION_L_SPECS.length; v += 1) {
    const [totalDataCodewords] = VERSION_L_SPECS[v];
    const headerBits = 4 + (v <= 9 ? 8 : 16);
    const totalBitsNeeded = headerBits + byteLength * 8;
    if (totalBitsNeeded <= totalDataCodewords * 8) {
      return v;
    }
  }
  return -1;
}

function buildDataCodewords(bytes, version) {
  const [totalDataCodewords] = VERSION_L_SPECS[version];
  const maxBits = totalDataCodewords * 8;
  const bits = [];

  const pushBits = (val, width) => {
    for (let i = width - 1; i >= 0; i -= 1) {
      bits.push((val >> i) & 1);
    }
  };

  // Byte mode indicator (0100) + length
  pushBits(0b0100, 4);
  pushBits(bytes.length, version <= 9 ? 8 : 16);
  for (const b of bytes) {
    pushBits(b, 8);
  }

  // Terminator (up to 4 zero bits)
  const terminatorLen = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < terminatorLen; i += 1) {
    bits.push(0);
  }

  // Pad to byte boundary
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byteVal = 0;
    for (let b = 0; b < 8; b += 1) {
      byteVal = (byteVal << 1) | bits[i + b];
    }
    codewords.push(byteVal);
  }

  // Pad remaining bytes with 0xEC, 0x11
  let padToggle = 0;
  while (codewords.length < totalDataCodewords) {
    codewords.push(padToggle === 0 ? 0xec : 0x11);
    padToggle ^= 1;
  }

  return codewords;
}

function interleaveCodewords(dataCodewords, version) {
  const [, ecPerBlock, groups] = VERSION_L_SPECS[version];
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;

  for (const [blockCount, dataPerBlock] of groups) {
    for (let b = 0; b < blockCount; b += 1) {
      const slice = dataCodewords.slice(offset, offset + dataPerBlock);
      offset += dataPerBlock;
      dataBlocks.push(slice);
      ecBlocks.push(computeRsEc(slice, ecPerBlock));
    }
  }

  const result = [];
  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxDataLen; i += 1) {
    for (const block of dataBlocks) {
      if (i < block.length) {
        result.push(block[i]);
      }
    }
  }

  for (let i = 0; i < ecPerBlock; i += 1) {
    for (const ec of ecBlocks) {
      result.push(ec[i]);
    }
  }

  return result;
}

function createEmptyMatrix(size) {
  return {
    size,
    modules: Array.from({ length: size }, () => Array(size).fill(false)),
    reserved: Array.from({ length: size }, () => Array(size).fill(false)),
  };
}

function setReserved(ctx, r, c, dark) {
  if (r < 0 || r >= ctx.size || c < 0 || c >= ctx.size) {
    return;
  }
  ctx.modules[r][c] = Boolean(dark);
  ctx.reserved[r][c] = true;
}

function drawFinderPattern(ctx, top, left) {
  for (let dr = -1; dr <= 7; dr += 1) {
    for (let dc = -1; dc <= 7; dc += 1) {
      const r = top + dr;
      const c = left + dc;
      if (r < 0 || r >= ctx.size || c < 0 || c >= ctx.size) {
        continue;
      }
      const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
      const onRing = dr === 0 || dr === 6 || dc === 0 || dc === 6;
      const inInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
      setReserved(ctx, r, c, inOuter && (onRing || inInner));
    }
  }
}

function drawAlignmentPattern(ctx, centerR, centerC) {
  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      const onEdge = Math.abs(dr) === 2 || Math.abs(dc) === 2;
      const isCenter = dr === 0 && dc === 0;
      setReserved(ctx, centerR + dr, centerC + dc, onEdge || isCenter);
    }
  }
}

function drawFunctionPatterns(ctx, version) {
  const size = ctx.size;

  // 3 Finder patterns + separators
  drawFinderPattern(ctx, 0, 0);
  drawFinderPattern(ctx, 0, size - 7);
  drawFinderPattern(ctx, size - 7, 0);

  // Alignment patterns
  const centers = ALIGNMENT_POSITIONS[version];
  for (let i = 0; i < centers.length; i += 1) {
    for (let j = 0; j < centers.length; j += 1) {
      const r = centers[i];
      const c = centers[j];
      if (ctx.reserved[r][c]) {
        continue;
      }
      drawAlignmentPattern(ctx, r, c);
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    const dark = i % 2 === 0;
    if (!ctx.reserved[6][i]) {
      setReserved(ctx, 6, i, dark);
    }
    if (!ctx.reserved[i][6]) {
      setReserved(ctx, i, 6, dark);
    }
  }

  // Dark module
  setReserved(ctx, size - 8, 8, true);

  // Reserve format info strips (filled later per mask)
  for (let i = 0; i <= 8; i += 1) {
    if (i !== 6) {
      ctx.reserved[8][i] = true;
      ctx.reserved[i][8] = true;
    }
  }
  for (let i = size - 8; i < size; i += 1) {
    ctx.reserved[8][i] = true;
  }
  for (let i = size - 7; i < size; i += 1) {
    ctx.reserved[i][8] = true;
  }

  // Version info for v >= 7 (Golay 18,6)
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i += 1) {
      rem = (rem << 1) ^ ((rem >> 11) * 0x1f25);
    }
    const bits = (version << 12) | rem;
    for (let i = 0; i < 18; i += 1) {
      const bit = ((bits >> i) & 1) === 1;
      const a = Math.floor(i / 3);
      const b = size - 11 + (i % 3);
      setReserved(ctx, a, b, bit);
      setReserved(ctx, b, a, bit);
    }
  }
}

function drawFormatInfo(ctx, maskId) {
  const size = ctx.size;
  const data = (0b01 << 3) | maskId; // ECC Level L = 01
  let rem = data;
  for (let i = 0; i < 10; i += 1) {
    rem = (rem << 1) ^ ((rem >> 9) * 0x537);
  }
  const formatBits = ((data << 10) | rem) ^ 0x5412;

  for (let i = 0; i < 15; i += 1) {
    const bit = ((formatBits >> i) & 1) === 1;
    // Vertical around top-left & bottom-left
    if (i < 6) {
      ctx.modules[i][8] = bit;
    } else if (i < 8) {
      ctx.modules[i + 1][8] = bit;
    } else {
      ctx.modules[size - 15 + i][8] = bit;
    }

    // Horizontal around top-left & top-right
    if (i < 8) {
      ctx.modules[8][size - 1 - i] = bit;
    } else if (i < 9) {
      ctx.modules[8][15 - i] = bit;
    } else {
      ctx.modules[8][14 - i] = bit;
    }
  }
}

function placeDataBits(ctx, finalBytes) {
  const size = ctx.size;
  let bitIdx = 0;
  const totalBits = finalBytes.length * 8;
  let upward = true;

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) {
      right = 5;
    }
    for (let step = 0; step < size; step += 1) {
      const r = upward ? size - 1 - step : step;
      for (let colOffset = 0; colOffset < 2; colOffset += 1) {
        const c = right - colOffset;
        if (ctx.reserved[r][c]) {
          continue;
        }
        let bit = false;
        if (bitIdx < totalBits) {
          const byteVal = finalBytes[bitIdx >> 3];
          bit = ((byteVal >> (7 - (bitIdx & 7))) & 1) === 1;
        }
        ctx.modules[r][c] = bit;
        bitIdx += 1;
      }
    }
    upward = !upward;
  }
}

function computePenalty(modules) {
  const size = modules.length;
  let penalty = 0;

  // N1: 5+ consecutive same-color modules in rows & cols
  for (let r = 0; r < size; r += 1) {
    let runColor = modules[r][0];
    let runLen = 1;
    for (let c = 1; c < size; c += 1) {
      if (modules[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = modules[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  for (let c = 0; c < size; c += 1) {
    let runColor = modules[0][c];
    let runLen = 1;
    for (let r = 1; r < size; r += 1) {
      if (modules[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = modules[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  // N2: 2x2 same-color blocks
  for (let r = 0; r < size - 1; r += 1) {
    for (let c = 0; c < size - 1; c += 1) {
      const color = modules[r][c];
      if (
        modules[r][c + 1] === color &&
        modules[r + 1][c] === color &&
        modules[r + 1][c + 1] === color
      ) {
        penalty += 3;
      }
    }
  }

  // N3: 1:1:3:1:1 finder-like patterns
  const matchPattern = (arr, start) => {
    const p1 = [true, false, true, true, true, false, true, false, false, false, false];
    const p2 = [false, false, false, false, true, false, true, true, true, false, true];
    let m1 = true;
    let m2 = true;
    for (let k = 0; k < 11; k += 1) {
      if (arr[start + k] !== p1[k]) m1 = false;
      if (arr[start + k] !== p2[k]) m2 = false;
    }
    return m1 || m2;
  };

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c <= size - 11; c += 1) {
      if (matchPattern(modules[r], c)) {
        penalty += 40;
      }
    }
  }

  for (let c = 0; c < size; c += 1) {
    const col = modules.map((row) => row[c]);
    for (let r = 0; r <= size - 11; r += 1) {
      if (matchPattern(col, r)) {
        penalty += 40;
      }
    }
  }

  // N4: dark module ratio deviation from 50%
  let darkCount = 0;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (modules[r][c]) darkCount += 1;
    }
  }
  const pct = (darkCount * 100) / (size * size);
  const k = Math.floor(Math.abs(pct - 50) / 5);
  penalty += k * 10;

  return penalty;
}

/**
 * Generates a QR Code boolean matrix (ECC Level L) for the provided string.
 *
 * @param {string} text
 * @returns {{
 *   ok: boolean,
 *   version: number|null,
 *   moduleCount: number,
 *   matrix: boolean[][]|null,
 *   error: string|null
 * }}
 */
export function generateQrMatrix(text) {
  if (typeof text !== 'string' || !text.length) {
    return { ok: false, version: null, moduleCount: 0, matrix: null, error: 'ข้อความสำหรับสร้าง QR Code ว่างเปล่า' };
  }

  const bytes = toUtf8Bytes(text);
  const version = chooseVersionForByteLength(bytes.length);
  if (version === -1) {
    return {
      ok: false,
      version: null,
      moduleCount: 0,
      matrix: null,
      error: 'ข้อมูลยาวเกินขีดจำกัดของ QR Code (สูงสุด ~520 ไบต์)',
    };
  }

  const dataCodewords = buildDataCodewords(bytes, version);
  const finalBytes = interleaveCodewords(dataCodewords, version);
  const size = version * 4 + 17;

  let bestPenalty = Infinity;
  let bestModules = null;

  for (let maskId = 0; maskId < 8; maskId += 1) {
    const ctx = createEmptyMatrix(size);
    drawFunctionPatterns(ctx, version);
    placeDataBits(ctx, finalBytes);

    const predicate = MASK_PREDICATES[maskId];
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (!ctx.reserved[r][c] && predicate(r, c)) {
          ctx.modules[r][c] = !ctx.modules[r][c];
        }
      }
    }

    drawFormatInfo(ctx, maskId);
    const penalty = computePenalty(ctx.modules);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestModules = ctx.modules;
    }
  }

  return {
    ok: true,
    version,
    eccLevel: 'L',
    byteLength: bytes.length,
    moduleCount: size,
    matrix: bestModules,
    error: null,
  };
}

/**
 * Generates an SVG path string (`d`) and viewBox size for rendering a QR Code natively in React.
 * Enforces an ISO/IEC 18004 minimum quiet zone of 4 modules for reliable mobile scanning.
 *
 * @param {string} text
 * @param {{ margin?: number }} [options]
 * @returns {{
 *   ok: boolean,
 *   version: number|null,
 *   eccLevel: 'L',
 *   byteLength: number,
 *   isDense: boolean,
 *   moduleCount: number,
 *   viewBoxSize: number,
 *   pathD: string,
 *   error: string|null
 * }}
 */
export function generateQrPathData(text, { margin = 4 } = {}) {
  const qr = generateQrMatrix(text);
  if (!qr.ok || !qr.matrix) {
    return {
      ok: false,
      version: null,
      eccLevel: 'L',
      byteLength: 0,
      isDense: false,
      moduleCount: 0,
      viewBoxSize: 0,
      pathD: '',
      error: qr.error,
    };
  }

  const { moduleCount, matrix, version, byteLength, eccLevel } = qr;
  const safeMargin = Number.isInteger(margin) && margin >= 4 ? margin : 4;
  const parts = [];

  for (let r = 0; r < moduleCount; r += 1) {
    let c = 0;
    while (c < moduleCount) {
      if (!matrix[r][c]) {
        c += 1;
        continue;
      }
      const startC = c;
      while (c < moduleCount && matrix[r][c]) {
        c += 1;
      }
      const runWidth = c - startC;
      parts.push(`M${startC + safeMargin} ${r + safeMargin}h${runWidth}v1h-${runWidth}z`);
    }
  }

  return {
    ok: true,
    version,
    eccLevel,
    byteLength,
    isDense: version >= QR_DENSE_VERSION_THRESHOLD || byteLength >= QR_DENSE_BYTE_THRESHOLD,
    moduleCount,
    viewBoxSize: moduleCount + safeMargin * 2,
    pathD: parts.join(''),
    error: null,
  };
}
