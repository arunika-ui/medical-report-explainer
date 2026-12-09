import { Range } from "./lib/tests";
import { Status } from "./lib/parser";

// A small bar showing where the value sits compared with the normal range.
export function RangeBar({ value, range, status }: { value: number; range: Range; status: Status }) {
  const lo = range.low ?? 0;
  const hi = range.high ?? lo * 2;
  const span = hi - lo || Math.abs(hi) || 1;
  const min = Math.min(lo - span * 0.5, value);
  const max = Math.max(hi + span * 0.5, value);
  const pct = (v: number) => ((v - min) / (max - min)) * 100;
  return (
    <span className="bar" aria-hidden>
      <span className="bar-ok" style={{ left: `${pct(lo)}%`, width: `${pct(hi) - pct(lo)}%` }} />
      <span className={`bar-dot ${status}`} style={{ left: `${pct(value)}%` }} />
    </span>
  );
}
