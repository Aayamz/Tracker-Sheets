import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
  positive:
    "bg-emerald-500/12 text-emerald-700 border-emerald-500/25 dark:text-emerald-300 dark:border-emerald-500/30",
  collected:
    "bg-emerald-500/12 text-emerald-700 border-emerald-500/25 dark:text-emerald-300 dark:border-emerald-500/30",
  neutral:
    "bg-sky-500/12 text-sky-700 border-sky-500/25 dark:text-sky-300 dark:border-sky-500/30",
  pending:
    "bg-amber-500/12 text-amber-800 border-amber-500/25 dark:text-amber-300 dark:border-amber-500/30",
  "no response":
    "bg-zinc-500/12 text-zinc-700 border-zinc-500/25 dark:text-zinc-300 dark:border-zinc-500/30",
  negative:
    "bg-rose-500/12 text-rose-700 border-rose-500/25 dark:text-rose-300 dark:border-rose-500/30",
  escalated:
    "bg-rose-500/12 text-rose-700 border-rose-500/25 dark:text-rose-300 dark:border-rose-500/30",
  high:
    "bg-rose-500/12 text-rose-700 border-rose-500/25 dark:text-rose-300 dark:border-rose-500/30",
  medium:
    "bg-amber-500/12 text-amber-800 border-amber-500/25 dark:text-amber-300 dark:border-amber-500/30",
  low:
    "bg-zinc-500/12 text-zinc-700 border-zinc-500/25 dark:text-zinc-300 dark:border-zinc-500/30",
};

export function StatusBadge({
  value,
  className,
}: {
  value?: string;
  className?: string;
}) {
  if (!value) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }

  const key = value.trim().toLowerCase();
  const style =
    STATUS_STYLES[key] ??
    "bg-secondary text-secondary-foreground border-border";

  return (
    <Badge
      variant="outline"
      className={cn(
        "font-medium text-[11px] tracking-wide px-2 py-0.5 rounded-full whitespace-nowrap",
        style,
        className
      )}
    >
      {value}
    </Badge>
  );
}
