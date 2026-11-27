import { BookOpen, ClipboardList, FileCheck2 } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { Layout } from '@/components/Layout'
import { Card } from '@/components/ui/Card'

export function DashboardPlaceholder() {
  const { profile } = useAuth()

  return (
    <Layout>
      <div className="space-y-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Halo, {profile?.nama}
          </h1>
          <p className="text-sm text-slate-500">
            Login berhasil sebagai{' '}
            <span className="font-medium uppercase">{profile?.role}</span>.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Card className="space-y-1.5">
            <BookOpen className="h-5 w-5 text-brand-700" />
            <h2 className="font-semibold text-slate-900">Materi</h2>
            <p className="text-xs text-slate-500">
              Siap dikembangkan pada Tahap 2 (Drive &amp; Materi).
            </p>
          </Card>
          <Card className="space-y-1.5">
            <FileCheck2 className="h-5 w-5 text-brand-700" />
            <h2 className="font-semibold text-slate-900">Tugas</h2>
            <p className="text-xs text-slate-500">
              Unggah tugas ke Google Drive guru pada Tahap 2.
            </p>
          </Card>
          <Card className="space-y-1.5">
            <ClipboardList className="h-5 w-5 text-brand-700" />
            <h2 className="font-semibold text-slate-900">Kuis</h2>
            <p className="text-xs text-slate-500">
              Kuis dengan timer server &amp; autosave pada Tahap 3.
            </p>
          </Card>
        </div>
      </div>
    </Layout>
  )
}
