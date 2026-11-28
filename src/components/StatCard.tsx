import type { LucideIcon } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface StatCardProps {
  label: string
  value: string | number
  detail: string
  icon: LucideIcon
  tone?: string
}

export function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  tone = 'bg-lime-300',
}: StatCardProps) {
  return (
    <Card className="flex min-h-28 flex-col justify-between rounded-2xl border-0 bg-card py-4 shadow-primary dark:bg-muted">
      <CardHeader className="flex flex-row items-center gap-2.5 space-y-0 px-4 pb-2 pt-0">
        <div
          className={cn(
            'flex items-center justify-center rounded-full p-2 shadow-[inset_0_1px_8px_1px_rgba(255,255,255,0.6),inset_0_-1px_8px_2px_rgba(0,0,0,0.3)]',
            tone
          )}
        >
          <Icon className="size-4 text-black" />
        </div>
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-0 pt-0">
        <div className="text-3xl font-semibold tracking-tight text-foreground">
          {value}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
      </CardContent>
    </Card>
  )
}
