import React, { useMemo } from 'react';

/**
 * Pure-JS ISO/IEC 18004 QR Code encoder (Byte mode, ECC Level L, Versions 1-12)
 * สำหรับสร้าง QR Code จริงแบบ SVG ในโมดูลส่วนที่ 1 โดยไม่พึ่งพาไลบรารีภายนอก
 */

const VERSION_SPECS = {
  1: { size: 21, total: 26, ecPerBlock: 7, g1Blocks: 1, g1Data: 19, g2Blocks: 0, g2Data: 0, align: [] },
  2: { size: 25, total: 44, ecPerBlock: 10, g1Blocks: 1, g1Data: 34, g2Blocks: 0, g2Data: 0, align: [6, 18] },
  3: { size: 29, total: 70, ecPerBlock: 15, g1Blocks: 1, g1Data: 55, g2Blocks: 0, g2Data: 0, align: [6, 22] },
  4: { size: 33, total: 100, ecPerBlock: 20, g1Blocks: 1, g1Data: 80, g2Blocks: 0, g2Data: 0, align: [6, 26] },
  5: { size: 37, total: 134, ecPerBlock: 26, g1Blocks: 1, g1Data: 108, g2Blocks: 0, g2Data: 0, align: [6, 30] },
  6: { size: 41, total: 172, ecPerBlock: 18, g1Blocks: 2, g1Data: 68, g2Blocks: 0, g2Data: 0, align: [6, 34] },
  7: { size: 45, total: 196, ecPerBlock: 20, g1Blocks: 2, g1Data: 78, g2Blocks: 0, g2Data: 0, align: [6, 22, 38] },
  8: { size: 49, total: 242, ecPerBlock: 24, g1Blocks: 2, g1Data: 97, g2Blocks: 0, g2Data: 0, align: [6, 24, 42] },
  9: { size: 53, total: 292, ecPerBlock: 30, g1Blocks: 2, g1Data: 116, g2Blocks: 0, g2Data: 0, align: [6, 26, 46] },
  10: { size: 57, total: 346, ecPerBlock: 18, g1Blocks: 2, g1Data: 68, g2Blocks: 2, g2Data: 69, align: [6, 28, 50] },
  11: { size: 61, total: 404, ecPerBlock: 20, g1Blocks: 4, g1Data: 81, g2Blocks: 0, g2Data: 0, align: [6, 30, 54] },
  12: { size: 65, total: 466, ecPerBlock: 24, g1Blocks: 2, g1Data: 92, g2Blocks: 2, g2Data: 93, align: [6, 32, 58] },
};

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(function initGf() {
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
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const factor = [1, GF_EXP[i]];
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j += 1) {
      for (let k = 0; k < factor.length; k += 1) {
        next[j + k] ^= gfMul(poly[j], factor[k]);
      }
    }
    poly = next;
  }
  return poly;
}

function rsComputeEc(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const work = new Uint8Array(data.length + ecCount);
  work.set(data);
  for (let i = 0; i < data.length; i += 1) {
    const coef = work[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j += 1) {
        work[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return Array.from(work.slice(data.length));
}

function encodeFormatInfo(maskId) {
  // ECC Level L = 01 (2 bits) + maskId (3 bits)
  const data = (0b01 << 3) | maskId;
  let rem = data << 10;
  const poly = 0b10100110111;
  for (let bit = 14; bit >= 10; bit -= 1) {
    if ((rem >>> bit) & 1) {
      rem ^= poly << (bit - 10);
    }
  }
  return ((data << 10) | rem) ^ 0b101010000010010;
}

function encodeVersionInfo(version) {
  let rem = version << 12;
  const poly = 0b1111100100101;
  for (let bit = 17; bit >= 12; bit -= 1) {
    if ((rem >>> bit) & 1) {
      rem ^= poly << (bit - 12);
    }
  }
  return (version << 12) | rem;
}

function createMatrix(size) {
  return Array.from({ length: size }, () => new Array(size).fill(null));
}

function setModule(grid, fixed, row, col, dark) {
  if (row < 0 || col < 0 || row >= grid.length || col >= grid.length) return;
  grid[row][col] = dark ? 1 : 0;
  fixed[row][col] = true;
}

function placeFinderPattern(grid, fixed, topRow, leftCol) {
  const size = grid.length;
  for (let dr = -1; dr <= 7; dr += 1) {
    for (let dc = -1; dc <= 7; dc += 1) {
      const r = topRow + dr;
      const c = leftCol + dc;
      if (r < 0 || c < 0 || r >= size || c >= size) continue;
      const inOuter = dr === 0 || dr === 6 || dc === 0 || dc === 6;
      const inInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
      const isSep = dr === -1 || dr === 7 || dc === -1 || dc === 7;
      setModule(grid, fixed, r, c, !isSep && (inOuter || inInner));
    }
  }
}

function placeAlignmentPattern(grid, fixed, centerRow, centerCol) {
  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      if (fixed[centerRow + dr]?.[centerCol + dc]) return;
    }
  }
  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
      setModule(grid, fixed, centerRow + dr, centerCol + dc, dark);
    }
  }
}

function reserveFormatAndVersion(grid, fixed, version) {
  const size = grid.length;
  for (let i = 0; i <= 8; i += 1) {
    if (i !== 6) {
      setModule(grid, fixed, 8, i, false);
      setModule(grid, fixed, i, 8, false);
    }
  }
  for (let i = 0; i < 8; i += 1) {
    setModule(grid, fixed, 8, size - 1 - i, false);
    if (i < 7) {
      setModule(grid, fixed, size - 1 - i, 8, false);
    }
  }
  setModule(grid, fixed, size - 8, 8, true);

  if (version >= 7) {
    for (let i = 0; i < 6; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        setModule(grid, fixed, size - 11 + j, i, false);
        setModule(grid, fixed, i, size - 11 + j, false);
      }
    }
  }
}

function applyFormatAndVersion(grid, version, maskId) {
  const size = grid.length;
  const fmt = encodeFormatInfo(maskId);

  const topLeftCoords = [
    [8, 0],
    [8, 1],
    [8, 2],
    [8, 3],
    [8, 4],
    [8, 5],
    [8, 7],
    [8, 8],
    [7, 8],
    [5, 8],
    [4, 8],
    [3, 8],
    [2, 8],
    [1, 8],
    [0, 8],
  ];

  for (let i = 0; i < 15; i += 1) {
    const bit = ((fmt >>> i) & 1) === 1;
    const [r1, c1] = topLeftCoords[i];
    grid[r1][c1] = bit ? 1 : 0;

    if (i < 7) {
      grid[size - 1 - i][8] = bit ? 1 : 0;
    } else {
      grid[8][size - 15 + i] = bit ? 1 : 0;
    }
  }
  grid[size - 8][8] = 1;

  if (version >= 7) {
    const verBits = encodeVersionInfo(version);
    for (let i = 0; i < 18; i += 1) {
      const bit = ((verBits >>> i) & 1) === 1 ? 1 : 0;
      const r = Math.floor(i / 3);
      const c = size - 11 + (i % 3);
      grid[r][c] = bit;
      grid[c][r] = bit;
    }
  }
}

function maskBit(maskId, r, c) {
  switch (maskId) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  }
}

function evaluatePenalty(grid) {
  const n = grid.length;
  let score = 0;

  for (let r = 0; r < n; r += 1) {
    let runColor = grid[r][0];
    let runLen = 1;
    for (let c = 1; c < n; c += 1) {
      if (grid[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) score += 3 + (runLen - 5);
        runColor = grid[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) score += 3 + (runLen - 5);
  }

  for (let c = 0; c < n; c += 1) {
    let runColor = grid[0][c];
    let runLen = 1;
    for (let r = 1; r < n; r += 1) {
      if (grid[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) score += 3 + (runLen - 5);
        runColor = grid[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) score += 3 + (runLen - 5);
  }

  for (let r = 0; r < n - 1; r += 1) {
    for (let c = 0; c < n - 1; c += 1) {
      const val = grid[r][c];
      if (val === grid[r][c + 1] && val === grid[r + 1][c] && val === grid[r + 1][c + 1]) {
        score += 3;
      }
    }
  }

  let darkCount = 0;
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (grid[r][c] === 1) darkCount += 1;
    }
  }
  const pct = (darkCount * 100) / (n * n);
  const k = Math.floor(Math.abs(pct - 50) / 5);
  score += k * 10;
  return score;
}

function utf8Bytes(str) {
  if (typeof TextEncoder !== 'undefined') {
    return Array.from(new TextEncoder().encode(str));
  }
  const encoded = unescape(encodeURIComponent(str));
  return Array.from(encoded, (ch) => ch.charCodeAt(0));
}

export function generateQrMatrix(text) {
  const bytes = utf8Bytes(String(text || 'https://psu.ac.th'));

  let chosenVersion = null;
  for (let v = 1; v <= 12; v += 1) {
    const spec = VERSION_SPECS[v];
    const dataBytesCap = spec.g1Blocks * spec.g1Data + spec.g2Blocks * spec.g2Data;
    const headerBits = v >= 10 ? 20 : 12; // 4 mode + 8/16 count
    if (headerBits + bytes.length * 8 <= dataBytesCap * 8) {
      chosenVersion = v;
      break;
    }
  }

  if (!chosenVersion) {
    // Fallback: truncate cleanly if payload exceeds Version 12 capacity
    return generateQrMatrix(String(text).slice(0, 360));
  }

  const spec = VERSION_SPECS[chosenVersion];
  const totalDataBytes = spec.g1Blocks * spec.g1Data + spec.g2Blocks * spec.g2Data;

  const bits = [];
  function pushBits(val, len) {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >>> i) & 1);
    }
  }

  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, chosenVersion >= 10 ? 16 : 8);
  for (const b of bytes) {
    pushBits(b, 8);
  }

  const maxDataBits = totalDataBytes * 8;
  const termLen = Math.min(4, maxDataBits - bits.length);
  pushBits(0, termLen);
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const dataCodewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j += 1) {
      byte = (byte << 1) | (bits[i + j] || 0);
    }
    dataCodewords.push(byte);
  }

  let padToggle = 0;
  while (dataCodewords.length < totalDataBytes) {
    dataCodewords.push(padToggle % 2 === 0 ? 0xec : 0x11);
    padToggle += 1;
  }

  const blocks = [];
  let offset = 0;
  for (let i = 0; i < spec.g1Blocks; i += 1) {
    const data = dataCodewords.slice(offset, offset + spec.g1Data);
    offset += spec.g1Data;
    blocks.push({ data, ec: rsComputeEc(data, spec.ecPerBlock) });
  }
  for (let i = 0; i < spec.g2Blocks; i += 1) {
    const data = dataCodewords.slice(offset, offset + spec.g2Data);
    offset += spec.g2Data;
    blocks.push({ data, ec: rsComputeEc(data, spec.ecPerBlock) });
  }

  const interleaved = [];
  const maxBlockData = Math.max(spec.g1Data, spec.g2Data);
  for (let col = 0; col < maxBlockData; col += 1) {
    for (const b of blocks) {
      if (col < b.data.length) interleaved.push(b.data[col]);
    }
  }
  for (let col = 0; col < spec.ecPerBlock; col += 1) {
    for (const b of blocks) {
      interleaved.push(b.ec[col]);
    }
  }

  const streamBits = [];
  for (const cw of interleaved) {
    for (let i = 7; i >= 0; i -= 1) {
      streamBits.push((cw >>> i) & 1);
    }
  }

  const size = spec.size;
  const baseGrid = createMatrix(size);
  const fixed = Array.from({ length: size }, () => new Array(size).fill(false));

  placeFinderPattern(baseGrid, fixed, 0, 0);
  placeFinderPattern(baseGrid, fixed, 0, size - 7);
  placeFinderPattern(baseGrid, fixed, size - 7, 0);

  for (let i = 8; i < size - 8; i += 1) {
    const dark = i % 2 === 0;
    setModule(baseGrid, fixed, 6, i, dark);
    setModule(baseGrid, fixed, i, 6, dark);
  }

  for (const r of spec.align) {
    for (const c of spec.align) {
      placeAlignmentPattern(baseGrid, fixed, r, c);
    }
  }

  reserveFormatAndVersion(baseGrid, fixed, chosenVersion);

  let bitIdx = 0;
  let up = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col -= 1;
    for (let step = 0; step < size; step += 1) {
      const row = up ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc += 1) {
        const c = col - dc;
        if (!fixed[row][c]) {
          baseGrid[row][c] = bitIdx < streamBits.length ? streamBits[bitIdx] : 0;
          bitIdx += 1;
        }
      }
    }
    up = !up;
  }

  let bestMask = 0;
  let bestScore = Infinity;
  let bestGrid = null;

  for (let maskId = 0; maskId < 8; maskId += 1) {
    const candidate = baseGrid.map((row, r) =>
      row.map((val, c) => (fixed[r][c] ? val : maskBit(maskId, r, c) ? val ^ 1 : val))
    );
    applyFormatAndVersion(candidate, chosenVersion, maskId);
    const score = evaluatePenalty(candidate);
    if (score < bestScore) {
      bestScore = score;
      bestMask = maskId;
      bestGrid = candidate;
    }
  }

  return {
    version: chosenVersion,
    size,
    mask: bestMask,
    modules: bestGrid.map((row) => row.map((v) => v === 1)),
  };
}

/**
 * แสดงผล QR Code เป็น SVG คมชัดสำหรับหน้าแชร์ทั้ง Desktop และ Mobile
 */
export function QrCodeSvg({ value, size = 64, className = '', title = 'QR Code แชร์ตารางเรียน' }) {
  const matrix = useMemo(() => generateQrMatrix(value), [value]);
  const quiet = 2;
  const total = matrix.size + quiet * 2;

  const rects = useMemo(() => {
    const paths = [];
    for (let r = 0; r < matrix.size; r += 1) {
      for (let c = 0; c < matrix.size; c += 1) {
        if (matrix.modules[r][c]) {
          paths.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
        }
      }
    }
    return paths.join('');
  }, [matrix]);

  return React.createElement(
    'svg',
    {
      width: size,
      height: size,
      viewBox: `0 0 ${total} ${total}`,
      shapeRendering: 'crispEdges',
      className,
      role: 'img',
      'aria-label': title,
    },
    React.createElement('rect', { width: total, height: total, fill: '#ffffff' }),
    React.createElement('path', { d: rects, fill: '#111827' })
  );
}
