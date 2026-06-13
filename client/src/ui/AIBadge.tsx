/** Marks every AI-authored sentence (§A7 global). Deterministic content never carries this. */
export function AIBadge({ label = 'AI summary' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-water-light/40 to-plant-light/40 px-2 py-0.5 text-[10px] font-bold text-water-dark">
      ✨ {label}
    </span>
  );
}
