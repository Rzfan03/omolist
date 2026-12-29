import { cn } from "@/lib/utils";

export function OmoMark({ className }: { className?: string }) {
  return (
    <img
      src="/brand/omo-app-icon.png"
      alt="OMO"
      width={512}
      height={512}
      draggable={false}
      className={cn("select-none rounded-[24%] object-cover", className)}
    />
  );
}

export function OmoWordmark({ className }: { className?: string }) {
  return (
    <img
      src="/brand/omo-wordmark.png"
      alt="OMO"
      width={720}
      height={512}
      draggable={false}
      className={cn("omo-wordmark select-none object-contain", className)}
    />
  );
}
