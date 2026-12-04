import { statusTone } from "../status";

/** The status pill (prototype `.st`), showing the backend's own label. */
export function StatusPill({
  status,
  label,
}: {
  status: string;
  label: string;
}) {
  return (
    <span className={`lm-st ${statusTone(status)}`} data-status={status}>
      {label}
    </span>
  );
}
