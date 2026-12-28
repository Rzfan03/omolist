"use client";

import {
  faCheck,
  faCircleExclamation,
  faCompactDisc,
  faMusic,
  faSpinner,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import {
  useEffect,
  useId,
  useState,
  type ButtonHTMLAttributes,
  type ChangeEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export function GlassCard({
  children,
  className,
  strong = false,
}: {
  children: ReactNode;
  className?: string;
  strong?: boolean;
}) {
  return <div className={cn(strong ? "glass-strong" : "glass", "rounded-xl", className)}>{children}</div>;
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
    "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40 disabled:opacity-45";
  const variants: Record<ButtonVariant, string> = {
    primary: "bg-ink text-bg hover:bg-ink/90",
    secondary: "glass text-ink hover:bg-ink/10",
    ghost: "text-ink hover:bg-ink/10",
    outline: "border border-line text-ink hover:bg-ink/10",
  };
  const sizes: Record<ButtonSize, string> = {
    sm: "min-h-[44px] px-4 text-sm",
    md: "min-h-[48px] px-5 text-sm",
    lg: "min-h-[52px] px-6 text-base",
  };
  return (
    <button
      type={type}
      className={cn(base, variants[variant], sizes[size], className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Icon icon={faSpinner} className="h-4 w-4 animate-spin" /> : null}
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
        "inline-flex shrink-0 items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40 disabled:opacity-40",
        "h-11 w-11",
        active ? "border-transparent bg-ink text-bg" : "border-line bg-glass text-ink hover:bg-ink/10",
        className,
      )}
      {...props}
    >
      <Icon icon={icon} className={size === "sm" ? "h-4 w-4" : "h-[18px] w-[18px]"} />
    </button>
  );
}

const fieldBase =
  "w-full rounded-medium border bg-glass px-4 text-[15px] text-ink placeholder:text-ink-tertiary focus:outline-none focus:ring-2 focus:ring-ink/25 disabled:opacity-50";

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
  const borderClass = error ? "border-ink/60" : "border-line";
  const describedBy = error || helper ? `${fieldId}-help` : undefined;
  return (
    <div className={cn("space-y-2", className)}>
      <label htmlFor={fieldId} className="block text-xs font-medium uppercase tracking-[0.12em] text-ink-secondary">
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
      className="flex min-h-[44px] w-full items-center justify-between gap-4 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40 disabled:opacity-45"
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink">{label}</span>
        {description ? <span className="mt-0.5 block text-xs leading-relaxed text-ink-tertiary">{description}</span> : null}
      </span>
      <span
        className={cn(
          "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors",
          checked ? "border-transparent bg-ink" : "border-line bg-glass",
        )}
      >
        <span
          className={cn(
            "inline-block h-5 w-5 rounded-full transition-transform",
            checked ? "translate-x-6 bg-bg" : "translate-x-1 bg-ink",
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
  return (
    <div className={cn("mb-3 flex items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        <h2 className="text-[19px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
        {subtitle ? <p className="mt-0.5 text-xs text-ink-tertiary">{subtitle}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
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
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("glass flex flex-col items-center rounded-xl px-6 py-9 text-center", className)}>
      <span className="flex h-12 w-12 items-center justify-center rounded-full border border-line bg-glass text-ink-secondary">
        <Icon icon={icon} className="h-5 w-5" />
      </span>
      <h3 className="mt-4 text-base font-semibold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-[32ch] text-sm leading-relaxed text-ink-secondary">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function LoadingState({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-10 text-sm text-ink-secondary" role="status">
      <Icon icon={faSpinner} className="h-4 w-4 animate-spin" />
      {label}
    </div>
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
  return (
    <div className={cn("glass flex flex-col items-center rounded-xl px-6 py-8 text-center", className)} role="alert">
      <span className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-glass text-ink">
        <Icon icon={faCircleExclamation} className="h-4 w-4" />
      </span>
      <p className="mt-3 max-w-[34ch] text-sm leading-relaxed text-ink-secondary">{message}</p>
      {onRetry ? (
        <GlassButton variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </GlassButton>
      ) : null}
    </div>
  );
}

export function Artwork({
  src,
  alt,
  className,
  icon = faMusic,
}: {
  src?: string | null;
  alt: string;
  className?: string;
  icon?: IconDefinition;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);
  const showImage = Boolean(src) && !failed;
  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-medium border border-line bg-glass",
        className,
      )}
    >
      {showImage ? (
        <img
          src={src ?? undefined}
          alt={alt}
          loading="lazy"
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <Icon icon={icon} className="h-1/3 w-1/3 max-h-8 max-w-8 min-h-4 min-w-4 text-ink-tertiary" />
      )}
    </div>
  );
}

const mediaCache = new Map<string, string>();

export function useMediaUrl(path: string | null | undefined): string | null {
  const direct = path && (path.startsWith("data:") || path.startsWith("http") || path.startsWith("blob:")) ? path : null;
  const [url, setUrl] = useState<string | null>(() => {
    if (!path) {
      return null;
    }
    return direct ?? mediaCache.get(path) ?? null;
  });
  useEffect(() => {
    if (!path) {
      setUrl(null);
      return;
    }
    if (direct) {
      setUrl(direct);
      return;
    }
    const cached = mediaCache.get(path);
    if (cached) {
      setUrl(cached);
      return;
    }
    let active = true;
    bridge
      .mediaRead(path)
      .then((data) => {
        mediaCache.set(path, data);
        if (active) {
          setUrl(data);
        }
      })
      .catch(() => {
        if (active) {
          setUrl(null);
        }
      });
    return () => {
      active = false;
    };
  }, [path, direct]);
  return url;
}

export function MediaArtwork({
  path,
  alt,
  className,
  icon,
}: {
  path?: string | null;
  alt: string;
  className?: string;
  icon?: IconDefinition;
}) {
  const url = useMediaUrl(path);
  return <Artwork src={url} alt={alt} className={className} icon={icon} />;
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
  if (!open) {
    return null;
  }
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button
        type="button"
        aria-label="Close"
        className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        className={cn(
          "glass-strong relative z-10 flex w-full max-w-[520px] flex-col rounded-t-sheet border-b-0 shadow-2xl",
          fullHeight ? "h-[88dvh]" : "max-h-[85dvh]",
        )}
      >
        <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-4">
          <h2 className="truncate text-lg font-semibold text-ink">{title}</h2>
          <IconButton icon={faXmark} label="Close" size="sm" onClick={onClose} />
        </div>
        <div ref={scrollRef} className="omo-scroll relative flex-1 overflow-y-auto px-5 pb-5 pt-1">
          {children}
        </div>
        {footer ? <div className="border-t border-line px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div> : null}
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

export function ToastHost() {
  const toasts = useAppStore((state) => state.toasts);
  const dismiss = useAppStore((state) => state.dismissToast);
  if (toasts.length === 0) {
    return null;
  }
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[100] flex flex-col items-center gap-2 px-4">
      {toasts.map((toast) => (
        <button
          key={toast.id}
          type="button"
          onClick={() => dismiss(toast.id)}
          className="glass-strong pointer-events-auto flex min-h-[44px] max-w-[420px] items-center gap-2.5 rounded-full px-4 py-2.5 text-left text-sm text-ink shadow-xl"
          role={toast.tone === "error" ? "alert" : "status"}
        >
          <Icon
            icon={toast.tone === "error" ? faCircleExclamation : faCheck}
            className="h-3.5 w-3.5 shrink-0 text-ink-secondary"
          />
          <span className="leading-snug">{toast.message}</span>
        </button>
      ))}
    </div>
  );
}

export function SongPlaceholder({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center justify-center rounded-medium border border-line bg-glass", className)}>
      <Icon icon={faCompactDisc} className="h-1/2 w-1/2 text-ink-tertiary" />
    </span>
  );
}
