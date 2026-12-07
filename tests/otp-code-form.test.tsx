import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { OtpCodeForm } from "@/features/auth/components/otp-code-form";
import { failure } from "@/features/auth/errors";

const challenge = { challengeId: "c1", expiresIn: 300, resendAfter: 60 };

function setup(overrides: Partial<Parameters<typeof OtpCodeForm>[0]> = {}) {
  const props = {
    phone: "+963933000111",
    challenge,
    verify: vi.fn().mockResolvedValue({ ok: true }),
    resend: vi.fn(),
    onBack: vi.fn(),
    ...overrides,
  };
  render(<OtpCodeForm {...props} />);
  return props;
}

const code = () => screen.getByLabelText("رمز التحقق");
// The submit button stays disabled until hydrated; testing-library hydrates at once.
const submit = () => document.querySelector("form")!;

describe("OtpCodeForm", () => {
  it("shows the number and starts with the resend cooldown running", () => {
    setup();
    expect(screen.getByText("+963933000111")).toBeInTheDocument();
    expect(document.querySelector("[data-otp-resend]")).toBeDisabled();
  });

  it("refuses a short code without calling the server", async () => {
    const { verify } = setup();
    fireEvent.change(code(), { target: { value: "12" } });
    await act(async () => fireEvent.submit(submit()));
    expect(verify).not.toHaveBeenCalled();
    expect(document.querySelector('[data-field-error="code"]')).not.toBeNull();
  });

  it("sends the code normalized to ASCII digits with the challenge id", async () => {
    const { verify } = setup();
    fireEvent.change(code(), { target: { value: "١٢٣ ٤٥٦" } });
    await act(async () => fireEvent.submit(submit()));
    expect(verify).toHaveBeenCalledWith(
      { challengeId: "c1", code: "123456" },
      null,
    );
  });

  it("a wrong code shows on the field", async () => {
    setup({
      verify: vi
        .fn()
        .mockResolvedValue(failure({ fieldErrors: { code: "رمز خاطئ" } })),
    });
    fireEvent.change(code(), { target: { value: "123456" } });
    await act(async () => fireEvent.submit(submit()));
    expect(screen.getByText("رمز خاطئ")).toBeInTheDocument();
  });

  it("a failure about the details goes back to the flow", async () => {
    const detailsFailure = failure({ fieldErrors: { phone: "مستخدم" } });
    const { onBack } = setup({
      verify: vi.fn().mockResolvedValue(detailsFailure),
    });
    fireEvent.change(code(), { target: { value: "123456" } });
    await act(async () => fireEvent.submit(submit()));
    expect(onBack).toHaveBeenCalledWith(detailsFailure);
  });

  it("'edit the number' goes back with no failure", () => {
    const { onBack } = setup();
    fireEvent.click(document.querySelector("[data-otp-edit]")!);
    expect(onBack).toHaveBeenCalledWith(null);
  });
});
