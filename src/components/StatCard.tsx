import type { LucideIcon } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { DecorativeWave, type WaveVariant } from '@/components/DecorativeWave'

interface StatCardProps {
  label: string
  value: string | number
  detail: string
  icon: LucideIcon
  tone?: string
  variant?: WaveVariant
}

export function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  variant,
}: StatCardProps) {
  return (
    <Card className="relative overflow-hidden flex flex-col justify-between rounded-[3px] border border-border bg-white p-4 group hover:border-black transition-colors">
      <div className="relative z-10 flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">
          {label}
        </span>
        <div className="flex h-7 w-7 items-center justify-center rounded-[2px] border border-border bg-muted/50 text-foreground">
          <Icon className="size-3.5" />
        </div>
      </div>

      {variant && (
        <DecorativeWave
          variant={variant}
          className="absolute -right-2 -bottom-2 w-28 h-20 sm:w-32 sm:h-22 opacity-75 group-hover:opacity-100 group-hover:scale-105 transition-all duration-300"
        />
      )}

      <div className="relative z-10 mt-3">
        <div className="text-2xl font-bold tracking-tight text-foreground">
          {value}
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">{detail}</p>
      </div>
    </Card>
  )
}
