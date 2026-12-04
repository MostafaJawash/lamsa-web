import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

function sourceFiles(dir: string): string[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(join(root, path)).isDirectory()) return sourceFiles(path);
    return /\.(tsx?|css)$/.test(name) ? [path] : [];
  });
}

describe("sitewide system font", () => {
  const files = sourceFiles("src");
  const css = read("src/app/globals.css");

  it("no source file imports next/font or mentions the old fonts' variables", () => {
    for (const file of files) {
      const text = read(file);
      expect(text, file).not.toMatch(/next\/font/);
      expect(text, file).not.toMatch(
        /plexArabic|reemKufi|--font-plex-arabic|--font-reem-kufi/,
      );
      // The wordmark files describe the SVG outlines' origin (not a live font).
      if (!/wordmark/.test(file)) {
        expect(text, file).not.toMatch(/Reem Kufi|IBM Plex/i);
      }
    }
  });

  it("the root layout sets no font classes", () => {
    const layout = read("src/app/layout.tsx");
    expect(layout).not.toMatch(/\.variable/);
    expect(layout).toContain('className="h-full"');
  });

  it("every font token resolves to the one system stack", () => {
    const stack = /--lamsa-font-system:\s*([^;]+);/.exec(css)?.[1] ?? "";
    expect(stack.replace(/\s+/g, " ").trim()).toBe(
      'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans Arabic", Arial, sans-serif',
    );
    for (const token of [
      "--lamsa-display",
      "--lamsa-body",
      "--font-sans",
      "--font-display",
      "--font-heading",
    ]) {
      expect(css).toMatch(
        new RegExp(`${token}:\\s*var\\(--lamsa-font-system\\);`),
      );
    }
  });

  it("every font-family declaration uses a token or inherit; no @font-face", () => {
    const code = css.replace(/\/\*[\s\S]*?\*\//g, "");
    const declarations = [...code.matchAll(/font-family:\s*([^;]+);/g)].map(
      (m) => m[1].trim(),
    );
    expect(declarations.length).toBeGreaterThan(0);
    for (const value of declarations) {
      expect(value).toMatch(/^(var\(--lamsa-(display|body)\)|inherit)$/);
    }
    expect(code).not.toMatch(/@font-face/);
  });
});
