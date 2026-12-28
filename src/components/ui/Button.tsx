import { cn } from '@/lib/utils'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'default' | 'primary' | 'ghost' | 'danger'
type Size = 'sm' | 'md' | 'lg'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  children: ReactNode
  fullWidth?: boolean
}

/**
 * `primary` is the one variant that fills — it takes the theme's primary
 * fill and should appear at most once per screen. Everything else is an outline on the
 * hairline, so a screen never reads as having several equal calls to action.
 */
const variantClasses: Record<Variant, string> = {
  default: 'border-[color:var(--hairline)] text-[color:var(--ink-2)] hover:border-[color:var(--border-strong)] hover:text-[color:var(--ink)] bg-transparent',
  primary: 'border-transparent text-[color:var(--on-primary)] [background:var(--primary-fill)] [box-shadow:var(--primary-shadow)] active:scale-[0.98]',
  ghost: 'border-transparent text-[color:var(--ink-dim)] hover:text-[color:var(--ink)] bg-transparent',
  danger: 'border-[color:var(--skip-border)] text-[color:var(--skip-text)] hover:bg-[color:var(--skip-bg)] bg-transparent',
}

/** `sm` sits at the 11px floor rather than below it. */
const sizeClasses: Record<Size, string> = {
  sm: 'px-3 py-1.5 text-[length:var(--text-sm)]',
  md: 'px-4 py-2 text-[length:var(--text-md)]',
  lg: 'px-5 py-2.5 text-[length:var(--text-base)]',
}

export function Button({
  variant = 'default',
  size = 'md',
  children,
  fullWidth,
  className,
  disabled,
  ...props
}: Props) {
  return (
    <button
      className={cn(
        'border rounded-[var(--r-control)] uppercase tracking-widest font-medium transition-all duration-150 cursor-pointer',
        variantClasses[variant],
        sizeClasses[size],
        fullWidth && 'w-full',
        disabled && 'opacity-40 cursor-not-allowed pointer-events-none',
        className
      )}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  )
}
