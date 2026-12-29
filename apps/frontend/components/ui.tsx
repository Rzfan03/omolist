"use client";

import {
  faCheck,
  faCircleExclamation,
  faCompactDisc,
  faMusic,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import gsap from "gsap";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type ChangeEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import {
  motionIsReduced,
  prefersReducedMotion,
  useMotionReduced,
  useMotionReveal,
} from "@/lib/motion";
import { useAppStore, type ToastMessage } from "@/lib/store";
import { artworkCandidates, cn } from "@/lib/utils";

export function Page({
  children,
  className,
  width = "default",
}: {
  children: ReactNode;
  className?: string;
  width?: "default" | "narrow" | "wide";
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full px-4 pb-8 pt-1 sm:px-6 lg:px-8 lg:pb-12",
        width === "narrow" && "max-w-[920px]",
        width === "default" && "max-w-[1200px]",
        width === "wide" && "max-w-[1360px]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function GlassCard({
  children,
  className,
  strong = false,
}: {
  children: ReactNode;
  className?: string;
  strong?: boolean;
}) {
  const ref = useMotionReveal<HTMLDivElement>({ y: 16, scale: 0.99 });
  return (
    <div ref={ref} className={cn(strong ? "glass-strong" : "glass", "rounded-large", className)}>
      {children}
    </div>
  );
}

export function GlassList({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useMotionReveal<HTMLDivElement>({ y: 14, scale: 0.992 });
  return (
    <div ref={ref} className={cn("glass divide-y divide-line overflow-hidden rounded-large", className)}>
      {children}
    </div>
  );
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "outline";
type ButtonSize = "sm" | "md" | "lg";

export function GlassButton({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  className,
  disabled,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-[background-color,color,transform,opacity] duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50 disabled:opacity-45 disabled:active:scale-100";
  const variants: Record<ButtonVariant, string> = {
    primary: "glass-active text-ink",
    secondary: "glass-button text-ink",
    ghost: "text-ink hover:bg-ink/10",
    outline: "glass-button text-ink",
  };
  const sizes: Record<ButtonSize, string> = {
    sm: "min-h-[44px] px-4 text-[13px]",
    md: "min-h-[48px] px-5 text-sm",
    lg: "min-h-[52px] px-6 text-[15px]",
  };
  return (
    <button
      type={type}
      className={cn(base, variants[variant], sizes[size], className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <LoadingDots /> : null}
      {children}
    </button>
  );
}

export function IconButton({
  icon,
  label,
  active = false,
  className,
  size = "md",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: IconDefinition;
  label: string;
  active?: boolean;
  size?: "sm" | "md";
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-[background-color,color,transform,box-shadow] duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50 disabled:opacity-40 disabled:active:scale-100",
        active ? "glass-active text-ink" : "glass-button text-ink",
        className,
      )}
      {...props}
    >
      <Icon icon={icon} className={size === "sm" ? "h-4 w-4" : "h-[18px] w-[18px]"} />
    </button>
  );
}

const fieldBase =
  "w-full rounded-medium border border-transparent bg-glass px-4 text-[15px] text-ink shadow-sm placeholder:text-ink-tertiary focus:outline-none focus:ring-2 focus:ring-ink/30 disabled:opacity-50";

export interface TextInputProps {
  label: string;
  error?: string | null;
  helper?: string | null;
  multiline?: boolean;
  rows?: number;
  className?: string;
  id?: string;
  value?: string | number;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  maxLength?: number;
  name?: string;
  autoComplete?: string;
  autoFocus?: boolean;
  type?: "text" | "password" | "email" | "url" | "number" | "search" | "date" | "time";
  inputMode?: "text" | "decimal" | "numeric" | "search" | "email" | "url";
  onChange?: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  onKeyDown?: (event: ReactKeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  onBlur?: () => void;
}

export function TextInput({
  label,
  error,
  helper,
  className,
  id,
  multiline = false,
  rows = 3,
  value,
  placeholder,
  disabled,
  required,
  maxLength,
  name,
  autoComplete,
  autoFocus,
  type = "text",
  inputMode,
  onChange,
  onKeyDown,
  onBlur,
}: TextInputProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const borderClass = error ? "border-ink/60" : "border-transparent";
  const describedBy = error || helper ? `${fieldId}-help` : undefined;
  return (
    <div className={cn("space-y-2", className)}>
      <label htmlFor={fieldId} className="block text-[13px] font-medium text-ink-secondary">
        {label}
      </label>
      {multiline ? (
        <textarea
          id={fieldId}
          rows={rows}
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          maxLength={maxLength}
          name={name}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          onChange={onChange as ((event: ChangeEvent<HTMLTextAreaElement>) => void) | undefined}
          onKeyDown={onKeyDown as ((event: ReactKeyboardEvent<HTMLTextAreaElement>) => void) | undefined}
          onBlur={onBlur}
          className={cn(fieldBase, borderClass, "min-h-[96px] resize-y py-3 leading-relaxed")}
        />
      ) : (
        <input
          id={fieldId}
          type={type}
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          maxLength={maxLength}
          name={name}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          inputMode={inputMode}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          onChange={onChange as ((event: ChangeEvent<HTMLInputElement>) => void) | undefined}
          onKeyDown={onKeyDown as ((event: ReactKeyboardEvent<HTMLInputElement>) => void) | undefined}
          onBlur={onBlur}
          className={cn(fieldBase, borderClass, "min-h-[48px]")}
        />
      )}
      {error ? (
        <p id={`${fieldId}-help`} role="alert" className="flex items-center gap-2 text-sm text-ink">
          <Icon icon={faCircleExclamation} className="h-3.5 w-3.5" />
          {error}
        </p>
      ) : helper ? (
        <p id={`${fieldId}-help`} className="text-xs leading-relaxed text-ink-tertiary">
          {helper}
        </p>
      ) : null}
    </div>
  );
}

export function Toggle({
  label,
  description,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex min-h-[48px] w-full items-center justify-between gap-4 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40 disabled:opacity-45"
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink">{label}</span>
        {description ? <span className="mt-0.5 block text-xs leading-relaxed text-ink-tertiary">{description}</span> : null}
      </span>
      <span
        className={cn(
          "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors",
          checked ? "glass-active" : "glass-button",
        )}
      >
        <span
          className={cn(
            "inline-block h-5 w-5 rounded-full transition-[transform,background-color] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]",
            checked ? "translate-x-6 bg-ink shadow-sm" : "translate-x-1 bg-ink/45",
          )}
        />
      </span>
    </button>
  );
}

export function SliderRow({
  label,
  value,
  min,
  max,
  step,
  onChange,
  displayValue,
  disabled = false,
  helper,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  displayValue?: string;
  disabled?: boolean;
  helper?: string;
}) {
  const id = useId();
  return (
    <div className={cn("space-y-2 py-2", disabled && "opacity-60")}>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
        </label>
        <span className="text-xs tabular-nums text-ink-secondary">{displayValue ?? value}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-6 w-full cursor-pointer disabled:cursor-not-allowed"
      />
      {helper ? <p className="text-xs leading-relaxed text-ink-tertiary">{helper}</p> : null}
    </div>
  );
}

export function ScreenHeader({
  title,
  eyebrow,
  action,
  className,
}: {
  title: string;
  eyebrow?: string;
  action?: ReactNode;
  className?: string;
}) {
  const ref = useMotionReveal<HTMLElement>({ y: 12 });
  return (
    <header ref={ref} className={cn("mb-5 flex items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        {eyebrow ? <p className="mb-1 truncate text-lg font-medium text-ink-secondary">{eyebrow}</p> : null}
        <h1 className="truncate text-[32px] font-bold leading-none tracking-[-0.03em] text-ink">{title}</h1>
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2 pb-0.5">{action}</div> : null}
    </header>
  );
}

export function SectionHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}) {
  const ref = useMotionReveal<HTMLDivElement>({ y: 10 });
  return (
    <div ref={ref} className={cn("mb-3 flex items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        <h2 className="text-[21px] font-bold leading-tight tracking-[-0.02em] text-ink">{title}</h2>
        {subtitle ? <p className="mt-0.5 text-xs text-ink-tertiary">{subtitle}</p> : null}
      </div>
      {action ? <div className="shrink-0 pb-0.5">{action}</div> : null}
    </div>
  );
}

export function SegmentedTabs<T extends string>({
  label,
  items,
  value,
  onChange,
  className,
}: {
  label: string;
  items: Array<{ id: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn("glass-button omo-scroll flex gap-1 overflow-x-auto rounded-full p-1", className)}
    >
      {items.map((item) => {
        const selected = value === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(item.id)}
            className={cn(
              "relative min-h-[44px] flex-1 shrink-0 rounded-full px-4 text-[13px] font-semibold transition-[background-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50",
              selected ? "glass-active text-ink" : "text-ink-secondary hover:bg-ink/5 hover:text-ink",
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export function EmptyState({
  icon = faMusic,
  title,
  description,
  action,
  className,
}: {
  icon?: IconDefinition;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  const ref = useMotionReveal<HTMLDivElement>({ y: 14, scale: 0.98 });
  return (
    <div ref={ref} className={cn("glass flex flex-col items-center rounded-xl px-6 py-9 text-center", className)}>
      <span className="flex h-12 w-12 items-center justify-center text-ink-tertiary">
        <Icon icon={icon} className="h-7 w-7" />
      </span>
      <h3 className="mt-3 text-base font-semibold text-ink">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-[34ch] text-sm leading-relaxed text-ink-secondary">{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return <span aria-hidden="true" className={cn("omo-skeleton block", className)} style={style} />;
}

export function LoadingDots({ className, label }: { className?: string; label?: string }) {
  return (
    <span
      className={cn("omo-loading-dots", className)}
      role={label ? "status" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <span />
      <span />
      <span />
    </span>
  );
}

export function ErrorState({
  message,
  onRetry,
  className,
}: {
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  const ref = useMotionReveal<HTMLDivElement>({ y: 14, scale: 0.98 });
  return (
    <div
      ref={ref}
      className={cn("glass flex flex-col items-center rounded-xl px-6 py-8 text-center", className)}
      role="alert"
    >
      <span className="flex h-11 w-11 items-center justify-center text-ink-secondary">
        <Icon icon={faCircleExclamation} className="h-6 w-6" />
      </span>
      <p className="mt-2 max-w-[34ch] text-sm leading-relaxed text-ink-secondary">{message}</p>
      {onRetry ? (
        <GlassButton variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </GlassButton>
      ) : null}
    </div>
  );
}

function useArtworkSource(src: string | null | undefined) {
  const key = (src ?? "").trim();
  const candidates = artworkCandidates(key);
  const [state, setState] = useState({ key, attempt: 0 });

  useEffect(() => {
    setState((previous) =>
      previous.key === key && previous.attempt === 0 ? previous : { key, attempt: 0 },
    );
  }, [key]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const retry = () => setState({ key, attempt: 0 });
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [key]);

  const baseAttempt = state.key === key ? state.attempt : 0;
  const attempt = Math.min(baseAttempt, candidates.length);
  const current = attempt < candidates.length ? candidates[attempt] : null;
  const handleError = () => {
    setState((previous) => {
      const nextAttempt = (previous.key === key ? previous.attempt : 0) + 1;
      return { key, attempt: Math.min(nextAttempt, candidates.length) };
    });
  };
  return { current, handleError };
}

export function Artwork({
  src,
  alt,
  className,
  icon = faMusic,
  iconClassName,
  priority = false,
}: {
  src?: string | null;
  alt: string;
  className?: string;
  icon?: IconDefinition;
  iconClassName?: string;
  priority?: boolean;
}) {
  const { current, handleError } = useArtworkSource(src);
  return (
    <div
      className={cn(
        "relative flex shrink-0 aspect-square items-center justify-center overflow-hidden rounded-medium bg-ink/5 shadow-sm",
        className,
      )}
    >
      <Icon
        icon={icon}
        className={cn(
          "h-1/3 w-1/3 max-h-8 max-w-8 min-h-4 min-w-4 text-ink-tertiary",
          iconClassName,
        )}
      />
      {current ? (
        <img
          key={current}
          src={current}
          alt={alt}
          width={640}
          height={640}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
          onError={handleError}
        />
      ) : null}
    </div>
  );
}

const mediaCache = new Map<string, string>();

export function useMediaUrl(path: string | null | undefined): string | null {
  const trimmed = path?.trim() ?? "";
  const direct = !trimmed
    ? null
    : trimmed.startsWith("data:") ||
        trimmed.startsWith("blob:") ||
        /^https?:\/\//i.test(trimmed)
      ? trimmed
      : null;
  const [resolved, setResolved] = useState<{ path: string; url: string | null } | null>(() => {
    if (!trimmed) {
      return null;
    }
    if (direct) {
      return { path: trimmed, url: direct };
    }
    const cached = mediaCache.get(trimmed);
    return cached ? { path: trimmed, url: cached } : null;
  });

  useEffect(() => {
    if (!trimmed) {
      setResolved(null);
      return;
    }
    if (direct) {
      setResolved((previous) =>
        previous?.path === trimmed && previous.url === direct
          ? previous
          : { path: trimmed, url: direct },
      );
      return;
    }
    const cached = mediaCache.get(trimmed);
    if (cached) {
      setResolved((previous) =>
        previous?.path === trimmed && previous.url === cached
          ? previous
          : { path: trimmed, url: cached },
      );
      return;
    }
    let cancelled = false;
    setResolved((previous) =>
      previous?.path === trimmed ? previous : { path: trimmed, url: null },
    );
    bridge
      .mediaRead(trimmed)
      .then((data) => {
        if (cancelled) {
          return;
        }
        mediaCache.set(trimmed, data);
        setResolved({ path: trimmed, url: data });
      })
      .catch(() => {
        if (!cancelled) {
          setResolved({ path: trimmed, url: null });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [trimmed, direct]);

  if (!trimmed) {
    return null;
  }
  if (direct) {
    return direct;
  }
  if (resolved?.path === trimmed) {
    return resolved.url;
  }
  return mediaCache.get(trimmed) ?? null;
}

export function MediaArtwork({
  path,
  alt,
  className,
  icon,
  iconClassName,
  priority = false,
}: {
  path?: string | null;
  alt: string;
  className?: string;
  icon?: IconDefinition;
  iconClassName?: string;
  priority?: boolean;
}) {
  const url = useMediaUrl(path);
  return (
    <Artwork
      src={url}
      alt={alt}
      className={className}
      icon={icon}
      iconClassName={iconClassName}
      priority={priority}
    />
  );
}

export function Avatar({
  name,
  path,
  className,
}: {
  name: string;
  path?: string | null;
  className?: string;
}) {
  const url = useMediaUrl(path);
  const { current, handleError } = useArtworkSource(url);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <span
      role="img"
      aria-label={`${name} avatar`}
      className={cn(
        "relative inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-ink/10 shadow-sm text-[11px] font-bold text-ink",
        className,
      )}
    >
      <span aria-hidden="true">{initials || "?"}</span>
      {current ? (
        <img
          key={current}
          src={current}
          alt=""
          width={64}
          height={64}
          className="absolute inset-0 h-full w-full object-cover"
          onError={handleError}
        />
      ) : null}
    </span>
  );
}

export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  fullHeight = false,
  scrollRef,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  fullHeight?: boolean;
  scrollRef?: RefObject<HTMLDivElement | null>;
}) {
  const [rendered, setRendered] = useState(open);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const scrimRef = useRef<HTMLButtonElement | null>(null);
  const reducedMotion = useMotionReduced();

  useEffect(() => {
    if (open) {
      setRendered(true);
      return;
    }
    if (!rendered) {
      return;
    }
    const panel = panelRef.current;
    const scrim = scrimRef.current;
    if (!panel || !scrim || reducedMotion || prefersReducedMotion()) {
      if (panel) {
        gsap.set(panel, { clearProps: "opacity,transform" });
      }
      if (scrim) {
        gsap.set(scrim, { clearProps: "opacity,transform" });
      }
      setRendered(false);
      return;
    }
    gsap.killTweensOf([panel, scrim]);
    const timeline = gsap.timeline({
      onComplete: () => {
        setRendered(false);
      },
    });
    timeline
      .to(scrim, { opacity: 0, duration: 0.18, ease: "power1.in" }, 0)
      .to(panel, { y: 48, opacity: 0, duration: 0.22, ease: "power2.in" }, 0);
    return () => {
      timeline.kill();
    };
  }, [open, rendered, reducedMotion]);

  useEffect(() => {
    if (!open || !rendered) {
      return;
    }
    const panel = panelRef.current;
    const scrim = scrimRef.current;
    if (!panel || !scrim) {
      return;
    }
    gsap.killTweensOf([panel, scrim]);
    if (reducedMotion || prefersReducedMotion()) {
      gsap.set(panel, { clearProps: "opacity,transform" });
      gsap.set(scrim, { clearProps: "opacity,transform" });
      return;
    }
    const showTimeline = gsap.timeline();
    showTimeline
      .fromTo(scrim, { opacity: 0 }, { opacity: 1, duration: 0.22, ease: "power1.out" }, 0)
      .fromTo(
        panel,
        { y: 44, opacity: 0, scale: 0.985 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 0.4,
          ease: "power3.out",
          clearProps: "opacity,transform",
        },
        0,
      );
    const content = panel.querySelector<HTMLElement>("[data-sheet-content]");
    if (content) {
      showTimeline.fromTo(
        content,
        { y: 8, opacity: 0.55 },
        { y: 0, opacity: 1, duration: 0.3, ease: "power2.out", clearProps: "opacity,transform" },
        0.06,
      );
    }
    return () => {
      showTimeline.kill();
    };
  }, [open, rendered, reducedMotion]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!rendered) {
    return null;
  }
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button
        ref={scrimRef}
        type="button"
        aria-label="Close"
        className="absolute inset-0 bg-black/45 backdrop-blur-md"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        className={cn(
          "glass-strong relative z-10 flex w-full max-w-[620px] flex-col rounded-t-sheet border-b-0 shadow-2xl",
          fullHeight ? "omo-sheet-full" : "omo-sheet-auto",
        )}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-ink/25" aria-hidden="true" />
        <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-2.5">
          <h2 className="truncate text-[19px] font-bold tracking-[-0.01em] text-ink">{title}</h2>
          <IconButton icon={faXmark} label="Close" size="sm" onClick={onClose} />
        </div>
        <div
          ref={scrollRef}
          data-sheet-content
          className="omo-scroll relative flex-1 overflow-y-auto px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-1"
        >
          {children}
        </div>
        {footer ? (
          <div className="px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div>
        ) : null}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Sheet open={open} onClose={onCancel} title={title}>
      <p className="pb-4 text-sm leading-relaxed text-ink-secondary">{message}</p>
      <div className="flex gap-3 pb-1">
        <GlassButton variant="secondary" className="flex-1" onClick={onCancel} disabled={loading}>
          {cancelLabel}
        </GlassButton>
        <GlassButton className="flex-1" onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </GlassButton>
      </div>
    </Sheet>
  );
}

function ToastItem({
  toast,
  onDismiss,
  leaving = false,
}: {
  toast: ToastMessage;
  onDismiss: (id: number) => void;
  leaving?: boolean;
}) {
  const ref = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || motionIsReduced()) {
      return;
    }
    const tween = gsap.fromTo(
      element,
      { y: -18, opacity: 0, scale: 0.96 },
      { y: 0, opacity: 1, scale: 1, duration: 0.36, ease: "back.out(1.4)", clearProps: "opacity,transform" },
    );
    return () => {
      tween.kill();
    };
  }, []);

  useEffect(() => {
    const element = ref.current;
    if (!element || !leaving || motionIsReduced()) {
      return;
    }
    gsap.killTweensOf(element);
    const tween = gsap.to(element, {
      y: -12,
      opacity: 0,
      scale: 0.95,
      duration: 0.18,
      ease: "power1.in",
    });
    return () => {
      tween.kill();
    };
  }, [leaving]);

  return (
    <button
      ref={ref}
      type="button"
      onClick={() => onDismiss(toast.id)}
      className="glass-strong pointer-events-auto flex min-h-[44px] max-w-[420px] items-center gap-2.5 rounded-full px-4 py-2.5 text-left text-sm text-ink shadow-xl"
      style={leaving ? { pointerEvents: "none" } : undefined}
      role={toast.tone === "error" ? "alert" : "status"}
    >
      <Icon
        icon={toast.tone === "error" ? faCircleExclamation : faCheck}
        className="h-3.5 w-3.5 shrink-0 text-ink-secondary"
      />
      <span className="leading-snug">{toast.message}</span>
    </button>
  );
}

export function ToastHost() {
  const toasts = useAppStore((state) => state.toasts);
  const dismiss = useAppStore((state) => state.dismissToast);
  const [leaving, setLeaving] = useState<ToastMessage[]>([]);
  const previousRef = useRef<ToastMessage[]>([]);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    const previous = previousRef.current;
    const removed = previous.filter((item) => !toasts.some((toast) => toast.id === item.id));
    previousRef.current = toasts;
    if (removed.length === 0) {
      return;
    }
    setLeaving((current) => [...current.filter((item) => !removed.some((gone) => gone.id === item.id)), ...removed]);
    removed.forEach((item) => {
      const timer = window.setTimeout(() => {
        setLeaving((current) => current.filter((entry) => entry.id !== item.id));
      }, 210);
      timersRef.current.push(timer);
    });
  }, [toasts]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  const visible = [
    ...toasts,
    ...leaving.filter((item) => !toasts.some((toast) => toast.id === item.id)),
  ];
  if (visible.length === 0) {
    return null;
  }
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[100] flex flex-col items-center gap-2 px-4">
      {visible.map((toast) => (
        <ToastItem
          key={toast.id}
          toast={toast}
          onDismiss={dismiss}
          leaving={!toasts.some((active) => active.id === toast.id)}
        />
      ))}
    </div>
  );
}

export function SongPlaceholder({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center justify-center rounded-medium bg-ink/5 shadow-sm", className)}>
      <Icon icon={faCompactDisc} className="h-1/2 w-1/2 text-ink-tertiary" />
    </span>
  );
}
