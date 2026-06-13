interface OfflinePillProps {
  reason?: string;
  onRetry?: () => void;
}

/** Quiet "offline mode" indicator shown wherever a network degrade occurred (§A7). */
export function OfflinePill({ reason = 'offline mode', onRetry }: OfflinePillProps) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-ink/8 px-2 py-0.5 text-[10px] font-semibold text-ink/55">
      <span className="h-1.5 w-1.5 rounded-full bg-ink/30" />
      {reason}
      {onRetry && (
        <button onClick={onRetry} className="underline decoration-dotted hover:text-ink">
          retry
        </button>
      )}
    </span>
  );
}
