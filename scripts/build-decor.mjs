// Builds the site-wide decorative pattern (public/decor/*.svg), a port of the app's
// ScatterDecor (lamsa_app/lib/core/widgets/scatter_decor.dart): petals, leaves, heart
// outlines, lips, eyes and a one-line face profile on a staggered brick grid with a little
// seeded jitter. The SVG is a seamless tile, used as a CSS mask (see `body::before` in
// globals.css), so one file serves both themes. Run: node scripts/build-decor.mjs

import { mkdirSync, writeFileSync } from "node:fs";

const SHAPES = ["petal", "leaf", "heart", "lips", "eye", "face"];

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

/**
 * Shapes are thrown at random onto the tile (not on a grid, so no pattern shows), kept a
 * minimum distance apart, measured around the tile's edges so it still repeats seamlessly.
 * A shape never sits next to one of its own kind.
 */
function build({ w, h, count, gap, scale: base, seed = 7 }) {
  const rnd = mulberry32(seed);
  const placed = [];
  const wrapped = (a, b, size) => {
    const d = Math.abs(a - b);
    return Math.min(d, size - d);
  };
  const near = (x, y, r) =>
    placed.filter(
      (p) => Math.hypot(wrapped(p.x, x, w), wrapped(p.y, y, h)) < r,
    );
  for (let tries = 0; placed.length < count && tries < 60000; tries++) {
    const x = rnd() * w;
    const y = rnd() * h;
    if (near(x, y, gap).length > 0) continue;
    const taken = new Set(near(x, y, gap * 2.2).map((p) => p.shape));
    const free = SHAPES.filter((name) => !taken.has(name));
    const pool = free.length > 0 ? free : SHAPES;
    const shape = pool[Math.floor(rnd() * pool.length)];
    const upright = shape === "lips" || shape === "eye" || shape === "face";
    const angle = upright ? (rnd() * 2 - 1) * 35 : rnd() * 360;
    placed.push({
      x,
      y,
      shape,
      angle,
      scale: base * (0.85 + rnd() * 0.35),
    });
  }
  const reach = 16 * base * 1.3; // the largest shape's half size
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
    `<g fill="none" stroke="#000" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">${out.join("")}</g></svg>
`;
  return { svg, w, h, n: placed.length };
}

mkdirSync("public/decor", { recursive: true });
// About one shape per 1900 px² (2.1 times that on the quiet pages' calmer tile).
for (const [name, options] of [
  ["pattern", { w: 768, h: 640, count: 254, gap: 30, scale: 1 }],
  ["pattern-quiet", { w: 960, h: 800, count: 245, gap: 38, scale: 1.2 }],
]) {
  const { svg, w, h, n } = build(options);
  writeFileSync(`public/decor/${name}.svg`, svg);
  console.log(`${name}.svg ${w}x${h}, ${n} shapes (${svg.length} bytes)`);
}
