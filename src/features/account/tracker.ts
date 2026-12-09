/** Position of an order's status on the four-step tracker; null for a cancelled order. */
export function trackerStep(status: string): number | null {
  switch (status) {
    case "pending":
      return 0;
    case "preparing":
      return 1;
    case "shipped":
    case "ready_for_pickup":
      return 2;
    case "delivered":
      return 3;
    default:
      return null;
  }
}
