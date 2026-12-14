import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { Mascot, type MascotMood } from './Mascot.tsx'

export { Mascot, type MascotMood }

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  icon?: ReactNode
}

const VARIANTS = {
  primary:
    'bg-mint-400 text-ink-950 hover:bg-mint-300 active:bg-mint-500 shadow-[inset_0_1px_0_rgb(255_255_255/.28),0_1px_2px_rgb(0_0_0/.4)]',
  secondary:
    'bg-ink-850 text-gray-100 border border-ink-700 hover:bg-ink-800 hover:border-ink-600 active:bg-ink-850 shadow-[inset_0_1px_0_rgb(255_255_255/.04)]',
  ghost: 'text-gray-300 hover:bg-ink-800 hover:text-gray-50 active:bg-ink-700/70',
  danger: 'text-red-300 hover:bg-red-500/10 hover:text-red-200 active:bg-red-500/15',
}
const SIZES = {
  sm: 'h-7 px-2.5 text-[12.5px] gap-1.5 rounded-md',
  md: 'h-9 px-3.5 text-[13px] gap-2 rounded-lg',
  lg: 'h-10 px-4.5 text-sm gap-2 rounded-lg',
}

export const Button = ({ variant = 'secondary', size = 'md', loading, icon, children, className = '', disabled, ...rest }: BtnProps) => (
  <button
    {...rest}
    disabled={disabled || loading}
    className={`inline-flex select-none items-center justify-center font-medium tracking-[-0.005em] transition-colors duration-100 disabled:opacity-45 disabled:pointer-events-none cursor-pointer whitespace-nowrap [&_svg]:shrink-0 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
  >
    {loading ? <Loader2 className="size-4 animate-spin" /> : icon}
    {children}
  </button>
)

export const Card = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`rounded-xl border border-ink-700 bg-ink-900 shadow-[inset_0_1px_0_rgb(255_255_255/.025)] ${className}`}>{children}</div>
)

export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="flex flex-col gap-1.5">
    <span className="text-[12.5px] font-medium text-gray-300">{label}</span>
    {children}
    {hint && <span className="text-[12px] leading-snug text-gray-500">{hint}</span>}
  </label>
)

export const inputCls =
  'w-full rounded-lg border border-ink-700 bg-ink-950 px-3 py-2 text-[13.5px] text-gray-100 placeholder:text-gray-500 outline-none transition-colors hover:border-ink-600 focus:border-mint-400/60 focus:ring-[3px] focus:ring-mint-400/12 focus-visible:outline-none disabled:opacity-50'

/** AI wait indicator: the mascot at work next to a status line. */
export const Thinking = ({ label, className = '' }: { label: string; className?: string }) => (
  <div role="status" aria-live="polite" className={`flex items-center gap-3 rounded-xl border border-ink-700 bg-ink-900 py-2 pl-2.5 pr-4 text-[13px] text-gray-200 ${className}`}>
    <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-ink-700 bg-ink-850">
      <Mascot size={32} mood="thinking" />
    </span>
    <span className="min-w-0 flex-1">{label}</span>
    <span className="bx-dots flex shrink-0 gap-1" aria-hidden>
      <span className="size-1 rounded-full bg-mint-400" />
      <span className="size-1 rounded-full bg-mint-400" />
      <span className="size-1 rounded-full bg-mint-400" />
    </span>
  </div>
)

export const Empty = ({ icon, title, text, action, mascot }: {
  icon: ReactNode; title: string; text: string; action?: ReactNode
  /** Show the mascot in this mood instead of the icon. */
  mascot?: MascotMood
}) => (
  <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
    {mascot ? (
      <Mascot size={64} mood={mascot} />
    ) : (
      <div className="grid size-11 place-items-center rounded-xl border border-ink-700 bg-ink-850 text-mint-400 [&_svg]:size-5">{icon}</div>
    )}
    <h3 className="mt-1 font-display text-lg font-semibold tracking-tight text-gray-50">{title}</h3>
    <p className="max-w-md text-[13.5px] leading-relaxed text-gray-400">{text}</p>
    {action && <div className="mt-2">{action}</div>}
  </div>
)

/** Keyboard key hint, e.g. <Kbd>Esc</Kbd>. */
export const Kbd = ({ children }: { children: ReactNode }) => (
  <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-ink-600 bg-ink-850 px-1 font-mono text-[10.5px] font-medium text-gray-400">{children}</kbd>
)
