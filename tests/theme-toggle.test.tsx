import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { ThemeToggle } from "@/components/layout/theme-toggle";

const css = readFileSync(
  resolve(import.meta.dirname, "../src/app/globals.css"),
  "utf8",
);
/** The declarations of the first rule with exactly this selector. */
const rule = (selector: string) =>
  new RegExp(
    `\\n  ${selector.replace(/[.[\]()]/g, "\\$&")} \\{([^}]*)\\}`,
  ).exec(css)?.[1] ?? "";
const px = (block: string, prop: string) =>
  Number(new RegExp(`${prop}:\\s*(\\d+)px`).exec(block)?.[1]);

beforeEach(() => {
  document.documentElement.removeAttribute("data-theme");
});

describe("theme toggle visibility", () => {
  it("shows a visible 'المظهر' label with both a sun and a moon", () => {
    const { container } = render(<ThemeToggle />);
    expect(screen.getByText("المظهر")).toBeVisible();
    expect(container.querySelectorAll(".lm-tt-track svg")).toHaveLength(2);
  });

  it("can drop the label where a heading already says it (settings)", () => {
    render(<ThemeToggle showLabel={false} />);
    expect(screen.queryByText("المظهر")).toBeNull();
    expect(screen.getByTestId("theme-toggle")).toBeInTheDocument();
  });

  it("is named by the action it performs and flips on click", () => {
    render(<ThemeToggle />);
    const button = screen.getByTestId("theme-toggle");
    expect(button).toHaveTextContent("المظهر الداكن");
    expect(button).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(button);
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(button).toHaveTextContent("المظهر الفاتح");
  });

  it("is at least a 44px tap target with a strong 2px ink border and 20px icons", () => {
    const block = rule(".lm-theme-toggle");
    expect(px(block, "min-height")).toBeGreaterThanOrEqual(44);
    expect(block).toMatch(/border:\s*2px solid var\(--lamsa-ink\)/);
    expect(px(rule(".lm-tt-track .lm-ic"), "width")).toBeGreaterThanOrEqual(20);
  });
});
