import { describe, expect, it } from "vitest";

import { trackerStep } from "@/features/account/tracker";

describe("account order tracker", () => {
  it("places each status on the four steps", () => {
    expect(trackerStep("pending")).toBe(0);
    expect(trackerStep("preparing")).toBe(1);
    expect(trackerStep("shipped")).toBe(2);
    expect(trackerStep("ready_for_pickup")).toBe(2);
    expect(trackerStep("delivered")).toBe(3);
  });

  it("shows no tracker for a cancelled or unknown status", () => {
    expect(trackerStep("cancelled")).toBeNull();
    expect(trackerStep("anything")).toBeNull();
  });
});
