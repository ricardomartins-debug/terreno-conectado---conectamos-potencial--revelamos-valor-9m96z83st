import { cn } from '@/lib/utils'

interface LogoMarkProps {
  className?: string
  /** Cor dos traços (quadrados + linha). Padrão: branco quente da marca. */
  strokeColor?: string
  /** Cor do ponto final da linha. Padrão: laranja terracota da marca. */
  dotColor?: string
  title?: string
}

/**
 * Marca "Terreno Conectado" (by SOMA): quadrado delimitado por linhas finas,
 * dividido por uma linha vertical, com uma linha horizontal que se estende
 * para fora e termina num ponto laranja sólido.
 */
export function LogoMark({
  className,
  strokeColor = '#f5f3ee',
  dotColor = '#D2571E',
  title,
}: LogoMarkProps) {
  return (
    <svg
      viewBox="0 0 40 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={title ?? 'Terreno Conectado'}
      className={cn('shrink-0', className)}
    >
      {title ? <title>{title}</title> : null}
      <rect x="0.75" y="0.75" width="26.5" height="26.5" stroke={strokeColor} strokeWidth="1.5" />
      <line x1="9.5" y1="0" x2="9.5" y2="28" stroke={strokeColor} strokeWidth="1.5" />
      <line x1="9.5" y1="16" x2="34.5" y2="16" stroke={strokeColor} strokeWidth="1.5" />
      <circle cx="36.5" cy="16" r="2.6" fill={dotColor} />
    </svg>
  )
}

/** Logo completa: marca + tipografia espaçada + assinatura "by SOMA". */
export function LogoLockup({
  className,
  compact = false,
}: {
  className?: string
  compact?: boolean
}) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <LogoMark className="h-7 w-auto" />
      <div className="flex flex-col">
        <span
          className={cn(
            'font-semibold text-brand-ivory uppercase tracking-[0.35em] leading-tight',
            compact ? 'text-sm' : 'text-base',
          )}
        >
          Terreno
          <br />
          Conectado
        </span>
        {!compact ? (
          <span className="mt-1 text-[10px] tracking-wide text-brand-muted">
            by SOMA Inteligência Imobiliária
          </span>
        ) : null}
      </div>
    </div>
  )
}
