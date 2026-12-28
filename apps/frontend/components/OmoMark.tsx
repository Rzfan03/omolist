import { cn } from "@/lib/utils";

export function OmoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" role="img" aria-label="OMO" className={cn("h-10 w-10 text-ink", className)}>
      <circle
        cx="32"
        cy="32"
        r="21"
        fill="none"
        stroke="currentColor"
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray="104 28"
        transform="rotate(-60 32 32)"
      />
    </svg>
  );
}
