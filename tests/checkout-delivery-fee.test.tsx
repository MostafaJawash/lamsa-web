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
  render(
    <DeliveryBox
      hasAddress
      quotes={[q]}
      selected={q}
      recipient={{ name: "", phone: "+963944000111" }}
    />,
  );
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

describe("checkout carrier-shipped details", () => {
  const province = quote({
    code: "province_shipping",
    name: "الشحن إلى المحافظات",
    fee: "0.00",
    is_free: true,
    fee_paid_to_carrier: true,
    carrier_name: "القدموس",
  });

  it("names the carrier and asks for the recipient, the phone starting as the account's", () => {
    show(province);
    expect(screen.getByTestId("carrier-via")).toHaveTextContent(
      "سيتم شحنها لك عبر القدموس",
    );
    expect(screen.getByLabelText("الاسم الثلاثي لمستلم الطلب")).toHaveValue("");
    expect(screen.getByLabelText("رقم هاتف إشعار وصول الشحنة")).toHaveValue(
      "+963944000111",
    );
    expect(
      document.querySelector('input[name="needs_recipient"]'),
    ).not.toBeNull();
  });

  it("has no carrier sentence when the admin left the carrier empty, but still the fields", () => {
    show({ ...province, carrier_name: null });
    expect(screen.queryByTestId("carrier-via")).toBeNull();
    expect(screen.getByTestId("recipient-box")).toBeInTheDocument();
  });

  it("shows no recipient fields for a Damascus quote", () => {
    show(quote({}));
    expect(screen.queryByTestId("recipient-box")).toBeNull();
    expect(document.querySelector('input[name="needs_recipient"]')).toBeNull();
  });
});
