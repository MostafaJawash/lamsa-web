// Builds the site-wide decorative pattern (public/decor/*.svg), after the app's ScatterDecor
// (lamsa_app/lib/core/widgets/scatter_decor.dart): petals, leaves, hearts, lips, eyes, faces
// and beauty tools (lipstick, mascara, brush, nail polish, perfume, mirror), thrown at random
// positions, sizes and angles so no pattern shows. The SVG is a seamless tile, used as a CSS
// mask (see `body::before` in globals.css), so one file serves both themes.
// Run: node scripts/build-decor.mjs

import { mkdirSync, writeFileSync } from "node:fs";

/** kind: "free" turns any way, "upright" stays near upright, "tool" leans up to 45 degrees. */
const PATHS = {
  petal: { kind: "free", fill: "M0 8C8 2 6-7 0-8C-6-7-8 2 0 8Z" },
  leaf: { kind: "free", line: "M0 8Q8 0 0-8Q-8 0 0 8ZM0-8V8" },
  heart: { kind: "free", line: "M0 6C-9-1-5-8 0-3C5-8 9-1 0 6Z" },
  sparkle: { kind: "free", line: "M0-7Q0 0 7 0Q0 0 0 7Q0 0-7 0Q0 0 0-7Z" },
  lips: {
    kind: "upright",
    line: "M-9 0C-6-5-2.5-6 0-3C2.5-6 6-5 9 0C5 6.5-5 6.5-9 0ZM-9 0Q0 2 9 0",
  },
  eye: {
    kind: "upright",
    line: "M-10 1Q0-8 10 1Q0 8-10 1ZM-5-3.2L-6.8-6M0-4.4V-7.6M5-3.2L6.8-6",
    circle: 2.6,
  },
  face: {
    kind: "upright",
    line: "M1-10C-4-9-5-5-4.5-3L-7.5 1.5L-4.5 2.5L-5.5 4L-4.5 5C-5.5 7-3 9 0 8.5C3 8 4 6 4 3M1 8.5V11M1-10C8-10 11-2 7 6",
  },
  faceFront: {
    kind: "upright",
    line: "M0-10C6-10 7-2 5 4C4 8 2 10 0 10C-2 10-4 8-5 4C-7-2-6-10 0-10ZM-4-2Q-2.5-3.5-1-2M1-2Q2.5-3.5 4-2M0-1V2M-2 5Q0 6.5 2 5",
  },
  lipstick: {
    kind: "tool",
    line: "M-3.5 10V3H3.5V10ZM-2.8 3V-1H2.8V3M-2.8-1V-5L1.5-9L2.8-6V-1",
  },
  mascara: {
    kind: "tool",
    line: "M-2.5 10V1H2.5V10ZM0 1V-10M-2.5-3L0-4L2.5-3M-2.5-6L0-7L2.5-6M-2.5-9L0-10L2.5-9",
  },
  brush: {
    kind: "tool",
    line: "M-1.2 10L-.8 1H.8L1.2 10ZM-1.8 1H1.8V-2H-1.8ZM-1.8-2Q-3-8 0-11Q3-8 1.8-2",
  },
  nailPolish: {
    kind: "tool",
    line: "M-5 10V1Q-5-1-3-1H3Q5-1 5 1V10ZM-1.5-1V-4H1.5V-1M-2-4V-10H2V-4Z",
  },
  perfume: {
    kind: "tool",
    line: "M0 10C-6 10-6 0-2.5-1V-3H2.5V-1C6 0 6 10 0 10ZM-2-3V-7H2V-3Z",
  },
  mirror: {
    kind: "tool",
    line: "M-7 0a7 7 0 1 0 14 0a7 7 0 1 0-14 0ZM-4.5 0a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0ZM-2.5-2L-1-3.5",
  },
};
// Beauty tools twice as likely as the rest: they are what makes it feel like Lamsa.
const SHAPES = Object.keys(PATHS).flatMap((name) =>
  PATHS[name].kind === "tool" ? [name, name] : [name],
);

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

/**
 * Shapes are thrown at random onto the tile (no grid), each with its own size, and kept
 * apart by their sizes plus a random margin, so the spacing varies too. Distances wrap
 * around the tile's edges, so it still repeats seamlessly. A shape never sits next to one
 * of its own kind.
 */
function build({ w, h, count, scale: base, seed = 11 }) {
  const rnd = mulberry32(seed);
  const placed = [];
  const wrapped = (a, b, size) => {
    const d = Math.abs(a - b);
    return Math.min(d, size - d);
  };
  const dist = (p, x, y) => Math.hypot(wrapped(p.x, x, w), wrapped(p.y, y, h));
  for (let tries = 0; placed.length < count && tries < 150000; tries++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const radius = base * (9 + rnd() * 5);
    const margin = 1 + rnd() * 9;
    if (placed.some((p) => dist(p, x, y) < p.radius + radius + margin))
      continue;
    const taken = new Set(
      placed
        .filter((p) => dist(p, x, y) < (p.radius + radius) * 3)
        .map((p) => p.shape),
    );
    const free = SHAPES.filter((name) => !taken.has(name));
    const pool = free.length > 0 ? free : SHAPES;
    const shape = pool[Math.floor(rnd() * pool.length)];
    const kind = PATHS[shape].kind;
    const angle =
      kind === "free"
        ? rnd() * 360
        : (rnd() * 2 - 1) * (kind === "tool" ? 45 : 30);
    placed.push({
      x,
      y,
      shape,
      angle,
      radius,
      scale: (radius / 11) * (0.9 + rnd() * 0.2),
    });
  }
  const reach = 12 * base * 1.6; // the largest shape's half size
  const out = [];
  for (const { x, y, shape, angle, scale } of placed) {
    // Copies that wrap around the tile edges, so it repeats seamlessly.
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
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<g fill="none" stroke="#000" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round">${out.join("")}</g></svg>
`;
  return { svg, w, h, n: placed.length };
}

mkdirSync("public/decor", { recursive: true });
// Smaller and denser than before; the quiet tile (text-heavy pages) is a bit larger and
// sparser.
for (const [name, options] of [
  ["pattern", { w: 880, h: 760, count: 520, scale: 0.72 }],
  ["pattern-quiet", { w: 1040, h: 880, count: 360, scale: 0.85 }],
]) {
  const { svg, w, h, n } = build(options);
  writeFileSync(`public/decor/${name}.svg`, svg);
  console.log(`${name}.svg ${w}x${h}, ${n} shapes (${svg.length} bytes)`);
}
