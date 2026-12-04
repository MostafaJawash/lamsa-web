import { act, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { liveStatusStore } from "@/features/orders/realtime/live-status-store";

import { FakeSocket, TICKET } from "./support/fake-socket";

const state = vi.hoisted(() => ({
  realtimeUrl: "http://backend.test",
  refresh: vi.fn(),
  getOrder: vi.fn(),
  getOrders: vi.fn(),
}));

vi.mock("@/lib/env.public", async (original) => {
  const mod = await original<typeof import("@/lib/env.public")>();
  return {
    ...mod,
    publicEnv: {
      ...mod.publicEnv,
      get NEXT_PUBLIC_REALTIME_URL() {
        return state.realtimeUrl;
      },
    },
  };
});
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: state.refresh }),
  notFound: () => {
    throw new Error("notFound");
  },
  redirect: () => {
    throw new Error("redirect");
  },
}));
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: { href: string; children: React.ReactNode } & Record<string, unknown>) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
}));
// Page chrome needs a request (cookies, badges); the order content is what is under test.
vi.mock("@/components/layout/page-chrome", () => ({
  PageChrome: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/layout/account-shell", () => ({
  AccountShell: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
vi.mock("@/features/cart/components/page-flash", () => ({
  PageFlash: () => null,
}));
vi.mock("@/features/orders/components/cancel-order", () => ({
  CancelOrder: () => null,
}));
vi.mock("@/features/orders/components/reorder-button", () => ({
  ReorderButton: () => null,
}));
vi.mock("@/features/account/queries", () => ({
  getGovernorates: async () => ({ status: "ok", data: [] }),
  governorateName: () => "",
}));
vi.mock("@/lib/auth/user", () => ({ requireUser: async () => ({ id: 1 }) }));
vi.mock("@/features/orders/queries", async (original) => ({
  ...(await original<typeof import("@/features/orders/queries")>()),
  getOrder: (...args: unknown[]) => state.getOrder(...args),
  getOrders: (...args: unknown[]) => state.getOrders(...args),
}));

import OrderPage from "@/app/(account)/account/orders/[id]/page";
import OrdersPage from "@/app/(account)/account/orders/page";

const STEPS = ["pending", "preparing", "shipped", "delivered"];
function detail(status: string, label: string) {
  const at = STEPS.indexOf(status);
  return {
    id: 7,
    status,
    status_label: label,
    created_at: "2026-01-01T10:00:00Z",
    payment_status: "unpaid",
    can_cancel: status === "pending",
    customer_notes: null,
    gift_message: null,
    shipping_address: null,
    delivery: { name: "توصيل", fee_paid_to_carrier: false },
    items: [],
    totals: [],
    timeline: STEPS.map((s, i) => ({
      status: s,
      label: `step-${s}`,
      reached_at: i <= at ? "2026-01-01T10:00:00Z" : null,
      is_current: i === at,
      cancel_reason: null,
    })),
  };
}
function summary(id: number, status: string, label: string) {
  return {
    id,
    status,
    status_label: label,
    created_at: "2026-01-01T10:00:00Z",
    items_count: 1,
    totals: [],
  };
}

const PENDING = "قيد الانتظار";
const PREPARING = "قيد التحضير";

async function detailPage() {
  return OrderPage({ params: Promise.resolve({ id: "7" }) });
}
async function listPage() {
  return OrdersPage({ searchParams: Promise.resolve({}) });
}
const pill = (id?: number) =>
  (id
    ? document.querySelector(`[data-order-id="${id}"] .lm-st`)
    : document.querySelector(".lm-st")) as HTMLElement;

describe("orders pages with realtime", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    FakeSocket.reset();
    liveStatusStore.reset();
    state.realtimeUrl = "http://backend.test";
    state.refresh.mockReset();
    state.getOrder.mockReset();
    state.getOrders.mockReset();
    fetchMock.mockReset();
    fetchMock.mockImplementation(async () => Response.json(TICKET));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("WebSocket", FakeSocket);
    state.getOrder.mockResolvedValue({
      status: "ok",
      data: detail("pending", PENDING),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  const statusChanged = (
    orderId: number,
    from: string,
    to: string,
    label: string,
  ) => ({
    order_id: orderId,
    from_status: from,
    to_status: to,
    status_label: label,
    changed_at: "2026-01-01T11:00:00Z",
    cancelled_by: null,
  });

  describe("order detail", () => {
    it("shows a live status update without a reload, then refetches the real data", async () => {
      const { rerender } = render(await detailPage());
      expect(pill().textContent).toBe(PENDING);

      await waitFor(() => expect(FakeSocket.instances).toHaveLength(1));
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/realtime/ticket",
        expect.objectContaining({ method: "POST" }),
      );
      expect(FakeSocket.last.url).toBe(
        "ws://backend.test/api/v1/realtime/ws?ticket=t-1",
      );
      act(() => {
        FakeSocket.last.emit("connection.ready", { role: "customer" });
        FakeSocket.last.emit(
          "order.status_changed",
          statusChanged(7, "pending", "preparing", PREPARING),
        );
      });
      // Immediately, from the payload's label.
      expect(pill().textContent).toBe(PREPARING);
      expect(pill().dataset.status).toBe("preparing");

      await waitFor(() => expect(state.refresh).toHaveBeenCalledTimes(1));

      // The refetch lands: the server data replaces the live value (timeline included).
      state.getOrder.mockResolvedValue({
        status: "ok",
        data: detail("preparing", PREPARING),
      });
      rerender(await detailPage());
      expect(pill().textContent).toBe(PREPARING);
      expect(
        document
          .querySelector('[data-step="preparing"]')
          ?.getAttribute("aria-current"),
      ).toBe("step");
    });

    it("a burst of events causes a single refetch", async () => {
      render(await detailPage());
      await waitFor(() => expect(FakeSocket.instances).toHaveLength(1));
      act(() => {
        FakeSocket.last.emit(
          "order.status_changed",
          statusChanged(7, "pending", "preparing", PREPARING),
        );
        FakeSocket.last.emit(
          "order.status_changed",
          statusChanged(7, "preparing", "shipped", "تم الشحن"),
        );
      });
      expect(pill().textContent).toBe("تم الشحن");
      await waitFor(() => expect(state.refresh).toHaveBeenCalled());
      await new Promise((r) => setTimeout(r, 400));
      expect(state.refresh).toHaveBeenCalledTimes(1);
    });

    it("ignores other orders' events", async () => {
      render(await detailPage());
      await waitFor(() => expect(FakeSocket.instances).toHaveLength(1));
      act(() => {
        FakeSocket.last.emit(
          "order.status_changed",
          statusChanged(99, "pending", "cancelled", "ملغي"),
        );
        FakeSocket.last.emit("order.status_changed", { order_id: "7" });
      });
      await new Promise((r) => setTimeout(r, 400));
      expect(pill().textContent).toBe(PENDING);
      expect(state.refresh).not.toHaveBeenCalled();
    });

    it("shows a cancellation from the payload's label", async () => {
      render(await detailPage());
      await waitFor(() => expect(FakeSocket.instances).toHaveLength(1));
      act(() =>
        FakeSocket.last.emit("order.status_changed", {
          ...statusChanged(7, "pending", "cancelled", "ملغي"),
          cancelled_by: "admin",
        }),
      );
      expect(pill().textContent).toBe("ملغي");
      expect(pill().className).toContain("sx");
    });

    it("refetches on resync and on reconnect", async () => {
      render(await detailPage());
      await waitFor(() => expect(FakeSocket.instances).toHaveLength(1));
      act(() => FakeSocket.last.emit("resync", { reason: "missed" }));
      await waitFor(() => expect(state.refresh).toHaveBeenCalledTimes(1));

      act(() => FakeSocket.last.serverClose(4001));
      await waitFor(() => expect(FakeSocket.instances).toHaveLength(2));
      expect(FakeSocket.last.url).toContain("ticket=");
      act(() => FakeSocket.last.emit("connection.ready"));
      await waitFor(() => expect(state.refresh).toHaveBeenCalledTimes(2));
    });

    it("an expired session (ticket 401) refreshes the page so the proxy renews the cookies", async () => {
      fetchMock.mockResolvedValueOnce(
        Response.json({ code: "session_expired" }, { status: 401 }),
      );
      render(await detailPage());
      await waitFor(() => expect(state.refresh).toHaveBeenCalledTimes(1));
    });

    it("a stale live value never overrides newer server data", async () => {
      const { rerender } = render(await detailPage());
      await waitFor(() => expect(FakeSocket.instances).toHaveLength(1));
      act(() =>
        FakeSocket.last.emit(
          "order.status_changed",
          statusChanged(7, "pending", "preparing", PREPARING),
        ),
      );
      // Page re-rendered later at "delivered" (missed events): the server wins.
      state.getOrder.mockResolvedValue({
        status: "ok",
        data: detail("delivered", "تم التسليم"),
      });
      rerender(await detailPage());
      expect(pill().textContent).toBe("تم التسليم");
    });
  });

  describe("works unchanged when the socket never connects", () => {
    const html = async () => {
      const { container } = render(await detailPage());
      return container.innerHTML;
    };

    it("without NEXT_PUBLIC_REALTIME_URL: no request, no socket", async () => {
      state.realtimeUrl = "";
      const off = await html();
      expect(fetchMock).not.toHaveBeenCalled();
      expect(FakeSocket.instances).toHaveLength(0);
      expect(pill().textContent).toBe(PENDING);
      expect(off).toContain("step-preparing");
    });

    it("ticket endpoint 404 (realtime disabled on the backend)", async () => {
      fetchMock.mockImplementation(async () =>
        Response.json({ code: "realtime_disabled" }, { status: 404 }),
      );
      const { container } = render(await detailPage());
      const withRealtime = container.innerHTML;
      await waitFor(() => expect(fetchMock).toHaveBeenCalled());
      expect(FakeSocket.instances).toHaveLength(0);
      expect(pill().textContent).toBe(PENDING);
      expect(state.refresh).not.toHaveBeenCalled();
      expect(container.innerHTML).toBe(withRealtime);
    });

    it("socket closed with 4403 (origin not allowed): page keeps working", async () => {
      render(await detailPage());
      await waitFor(() => expect(FakeSocket.instances).toHaveLength(1));
      act(() => FakeSocket.last.serverClose(4403));
      await new Promise((r) => setTimeout(r, 50));
      expect(FakeSocket.instances).toHaveLength(1);
      expect(pill().textContent).toBe(PENDING);
      expect(state.refresh).not.toHaveBeenCalled();
    });

    it("produces the same markup with and without realtime", async () => {
      state.realtimeUrl = "";
      const off = await html();
      document.body.innerHTML = "";
      state.realtimeUrl = "http://backend.test";
      const on = await html();
      expect(on).toBe(off);
    });
  });

  describe("orders list", () => {
    beforeEach(() => {
      state.getOrders.mockResolvedValue({
        status: "ok",
        page: {
          total: 2,
          items: [
            summary(7, "pending", PENDING),
            summary(5, "shipped", "تم الشحن"),
          ],
        },
      });
    });

    it("updates the matching row live and refetches the list", async () => {
      render(await listPage());
      expect(pill(7).textContent).toBe(PENDING);
      await waitFor(() => expect(FakeSocket.instances).toHaveLength(1));
      act(() =>
        FakeSocket.last.emit(
          "order.status_changed",
          statusChanged(7, "pending", "preparing", PREPARING),
        ),
      );
      expect(pill(7).textContent).toBe(PREPARING);
      expect(pill(5).textContent).toBe("تم الشحن");
      await waitFor(() => expect(state.refresh).toHaveBeenCalledTimes(1));
    });

    it("order.created refetches the list", async () => {
      render(await listPage());
      await waitFor(() => expect(FakeSocket.instances).toHaveLength(1));
      act(() =>
        FakeSocket.last.emit("order.created", {
          order_id: 8,
          status: "pending",
          status_label: PENDING,
          created_at: "2026-01-01T12:00:00Z",
        }),
      );
      await waitFor(() => expect(state.refresh).toHaveBeenCalledTimes(1));
    });

    it("renders normally when the socket never connects", async () => {
      fetchMock.mockRejectedValue(new Error("offline"));
      render(await listPage());
      await waitFor(() => expect(fetchMock).toHaveBeenCalled());
      expect(pill(7).textContent).toBe(PENDING);
      expect(pill(5).textContent).toBe("تم الشحن");
      expect(state.refresh).not.toHaveBeenCalled();
    });
  });
});
