// Builds the site-wide decorative pattern (public/decor/*.svg), a port of the app's
// ScatterDecor (lamsa_app/lib/core/widgets/scatter_decor.dart): petals, leaves, heart
// outlines, lips, eyes and a one-line face profile on a staggered brick grid with a little
// seeded jitter. The SVG is a seamless tile, used as a CSS mask (see `body::before` in
// globals.css), so one file serves both themes. Run: node scripts/build-decor.mjs

import { mkdirSync, writeFileSync } from "node:fs";

const SHAPES = ["petal", "leaf", "heart", "lips", "eye", "face"];
const COLS = 12; // multiple of 3 so the shape cycle repeats across the tile edge
const ROWS = 10; // even, so the brick stagger repeats

const PATHS = {
  petal: { fill: "M0 8C8 2 6-7 0-8C-6-7-8 2 0 8Z" },
  leaf: { line: "M0 8Q8 0 0-8Q-8 0 0 8ZM0-8V8" },
  heart: { line: "M0 6C-9-1-5-8 0-3C5-8 9-1 0 6Z" },
  lips: {
    line: "M-9 0C-6-5-2.5-6 0-3C2.5-6 6-5 9 0C5 6.5-5 6.5-9 0ZM-9 0Q0 2 9 0",
  },
  eye: {
    line: "M-10 1Q0-8 10 1Q0 8-10 1ZM-5-3.2L-6.8-6M0-4.4V-7.6M5-3.2L6.8-6",
    circle: 2.6,
  },
  face: {
    line: "M1-10C-4-9-5-5-4.5-3L-7.5 1.5L-4.5 2.5L-5.5 4L-4.5 5C-5.5 7-3 9 0 8.5C3 8 4 6 4 3M1 8.5V11M1-10C8-10 11-2 7 6",
  },
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n) => Number(n.toFixed(2));

function build(cell, seed = 7) {
  const rnd = mulberry32(seed);
  const w = COLS * cell;
  const h = ROWS * cell;
  const reach = 16 * (cell / 44) * 1.1; // the largest shape's half size
  const out = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const jx = (rnd() - 0.5) * 0.3;
      const jy = (rnd() - 0.5) * 0.3;
      const tilt = rnd() * 2 - 1;
      const grow = rnd();
      const shape = SHAPES[(r * 3 + c * 2 + seed) % SHAPES.length];
      const stagger = r % 2 === 1 ? 0.5 : 0;
      const x = (c + 0.5 + stagger + jx) * cell;
      const y = (r + 0.5 + jy) * cell;
      const upright = shape === "lips" || shape === "eye" || shape === "face";
      const angle = ((upright ? tilt * 0.38 : tilt * Math.PI) * 180) / Math.PI;
      const scale = (cell / 44) * (0.92 + grow * 0.18);
      // Draw the copies that wrap around the tile edges, so it repeats seamlessly.
      for (const dx of [-w, 0, w]) {
        for (const dy of [-h, 0, h]) {
          const px = x + dx;
          const py = y + dy;
          if (px < -reach || px > w + reach || py < -reach || py > h + reach)
            continue;
          const spec = PATHS[shape];
          const parts = [];
          if (spec.fill)
            parts.push(`<path d="${spec.fill}" fill="#000" stroke="none"/>`);
          if (spec.line) parts.push(`<path d="${spec.line}"/>`);
          if (spec.circle) parts.push(`<circle r="${spec.circle}"/>`);
          out.push(
            `<g transform="translate(${f(px)} ${f(py)}) rotate(${f(angle)}) scale(${f(scale)})">${parts.join("")}</g>`,
          );
        }
      }
    }
  }
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<g fill="none" stroke="#000" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">${out.join("")}</g></svg>\n`;
  return { svg, w, h };
}

mkdirSync("public/decor", { recursive: true });
for (const [name, cell] of [
  ["pattern", 44],
  ["pattern-quiet", 56],
]) {
  const { svg, w, h } = build(cell);
  writeFileSync(`public/decor/${name}.svg`, svg);
  console.log(`${name}.svg ${w}x${h} (${svg.length} bytes)`);
}
