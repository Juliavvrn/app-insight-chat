export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
      <span className="flex h-6 items-end gap-[3px]" aria-hidden="true">
        <i className="block h-6 w-1.5 rounded-xs bg-foreground" />
        <i className="block h-4 w-1.5 rounded-xs bg-foreground/60" />
        <i className="block h-2.5 w-1.5 rounded-xs bg-foreground/30" />
      </span>
      <span className={compact ? "sr-only sm:not-sr-only" : undefined}>клиентендер</span>
    </span>
  );
}
