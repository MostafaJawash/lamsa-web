/**
 * Live status of orders on screen: realtime events write here, `LiveStatusPill` reads.
 * An entry remembers the status the server rendered when the first event arrived
 * (`base`) and shows only while the server data is still at that status, so a fresher
 * server render (after the refetch, or a later page load) always wins over a stale entry.
 */
export type LiveStatus = { base: string; status: string; label: string };

type Listener = () => void;

const entries = new Map<number, LiveStatus>();
const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) listener();
}

export const liveStatusStore = {
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  get(orderId: number): LiveStatus | undefined {
    return entries.get(orderId);
  },
  apply(orderId: number, from: string, to: string, label: string) {
    const base = entries.get(orderId)?.base ?? from;
    entries.set(orderId, { base, status: to, label });
    emit();
  },
  /** Tests only. */
  reset() {
    entries.clear();
    emit();
  },
};
