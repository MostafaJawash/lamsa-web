import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: unknown; href: string }) => (
    <a href={href}>{children as never}</a>
  ),
}));

import { DeliveryBox } from "@/features/checkout/components/checkout-boxes";
import type { DeliveryQuote } from "@/features/cart/types";

function quote(over: Partial<DeliveryQuote>): DeliveryQuote {
  return {
    code: "damascus_courier",
    name: "التوصيل داخل دمشق",
    description: null,
    currency: "SYP",
    fee: "15000.00",
    is_free: false,
    free_from: null,
    amount_to_free_shipping: null,
    requires_address: true,
    fee_paid_to_carrier: false,
    totals: [],
    ...over,
  } as DeliveryQuote;
}

function show(q: DeliveryQuote) {
  render(<DeliveryBox hasAddress quotes={[q]} selected={q} />);
}

describe("checkout delivery fee text", () => {
  it("shows the real fee when it is above zero", () => {
    show(quote({}));
    expect(screen.getByText(/رسم التوصيل:/)).toHaveTextContent(
      /رسم التوصيل:\s*15,000/,
    );
    expect(screen.queryByText(/التوصيل مجاني/)).toBeNull();
    expect(screen.queryByText(/تجريبي/)).toBeNull();
  });

  it("says free delivery when the fee is exactly zero", () => {
    show(quote({ fee: "0.00", is_free: true }));
    expect(screen.getByText("التوصيل مجاني")).toBeInTheDocument();
    expect(screen.queryByText(/رسم التوصيل:/)).toBeNull();
  });

  it("keeps the carrier note for methods paid to the carrier", () => {
    show(
      quote({
        code: "province_shipping",
        fee: "0.00",
        is_free: true,
        fee_paid_to_carrier: true,
      }),
    );
    expect(screen.getByText("تُدفع للناقل")).toBeInTheDocument();
    expect(screen.queryByText("التوصيل مجاني")).toBeNull();
  });
});
