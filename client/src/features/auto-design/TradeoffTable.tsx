/** Trade-off bullets for a candidate (§A7). Deterministic by default; F3 may rewrite. */
export function TradeoffTable({ tradeoffs }: { tradeoffs: string[] }) {
  return (
    <ul className="space-y-1">
      {tradeoffs.map((t, i) => (
        <li key={i} className="flex gap-1.5 text-[11px] leading-snug text-ink/70">
          <span className="text-plant">•</span>
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}
