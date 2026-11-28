import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Cloud,
  FileCheck2,
  Link2,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { getGoogleDriveAuthUrl } from '@/lib/drive'
import { useAuth } from '@/contexts/AuthContext'
import { Layout } from '@/components/Layout'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import type { ClassItem, Subject, TeachingAssignment } from '@/types/database'

export function GuruDashboardPage() {
  const { profile } = useAuth()

  const { data: driveStatus = 'disconnected' } = useQuery({
    queryKey: ['drive_status', profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_my_drive_status')
      if (error) return 'disconnected'
      return (data as string) || 'disconnected'
    },
  })

  const { data: teachings = [] } = useQuery({
    queryKey: ['my_teachings', profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('teaching_assignments')
        .select('*')
        .eq('teacher_id', profile!.id)
      if (error) throw error
      return data as TeachingAssignment[]
    },
    enabled: Boolean(profile),
  })

  const { data: classes = [] } = useQuery({
    queryKey: ['classes'],
    queryFn: async () => {
      const { data, error } = await supabase.from('classes').select('*')
      if (error) throw error
      return data as ClassItem[]
    },
  })

  const { data: subjects = [] } = useQuery({
    queryKey: ['subjects'],
    queryFn: async () => {
      const { data, error } = await supabase.from('subjects').select('*')
      if (error) throw error
      return data as Subject[]
    },
  })

  const classMap = new Map(classes.map((c) => [c.id, c.nama]))
  const subjectMap = new Map(subjects.map((s) => [s.id, s.nama]))
  const driveAuthUrl = getGoogleDriveAuthUrl()

  return (
    <Layout>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Halo, {profile?.nama}
          </h1>
          <p className="text-sm text-slate-500">
            Kelola materi, tugas, dan pengumpulan murid Anda.
          </p>
        </div>

        {/* Status Koneksi Google Drive */}
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-brand-50 p-2.5 text-brand-700">
              <Cloud className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900">
                Koneksi Google Drive
              </h2>
              {driveStatus === 'connected' ? (
                <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-brand-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Terhubung — file tugas
                  murid akan tersimpan ke Drive Anda.
                </p>
              ) : (
                <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5" />{' '}
                  {driveStatus === 'expired'
                    ? 'Token Drive kedaluwarsa. Silakan hubungkan ulang.'
                    : 'Belum terhubung. Hubungkan Drive agar murid bisa mengumpulkan tugas.'}
                </p>
              )}
            </div>
          </div>

          {driveAuthUrl ? (
            <a href={driveAuthUrl}>
              <Button variant={driveStatus === 'connected' ? 'outline' : 'primary'} size="sm">
                <Link2 className="h-4 w-4" />
                {driveStatus === 'connected' ? 'Hubungkan Ulang' : 'Hubungkan Google Drive'}
              </Button>
            </a>
          ) : (
            <span className="text-xs text-slate-400">
              <code>VITE_GOOGLE_CLIENT_ID</code> belum diset di <code>.env</code>
            </span>
          )}
        </Card>

        {/* Pintasan Cepat */}
        <div className="grid gap-3 sm:grid-cols-2">
          <Link to="/guru/materi">
            <Card className="flex items-center gap-3 transition-colors hover:border-brand-600">
              <BookOpen className="h-6 w-6 text-brand-700" />
              <div>
                <h3 className="font-semibold text-slate-900">Kelola Materi</h3>
                <p className="text-xs text-slate-500">
                  Posting materi teks atau video YouTube ke banyak kelas.
                </p>
              </div>
            </Card>
          </Link>
          <Link to="/guru/tugas">
            <Card className="flex items-center gap-3 transition-colors hover:border-brand-600">
              <FileCheck2 className="h-6 w-6 text-brand-700" />
              <div>
                <h3 className="font-semibold text-slate-900">
                  Tugas &amp; Penilaian
                </h3>
                <p className="text-xs text-slate-500">
                  Buat tugas, pantau pengumpulan, dan beri nilai.
                </p>
              </div>
            </Card>
          </Link>
        </div>

        {/* Kelas & Mapel yang Diampu */}
        <Card className="space-y-3">
          <h2 className="font-semibold text-slate-900">
            Kelas &amp; Mapel yang Anda Ampu ({teachings.length})
          </h2>
          {teachings.length === 0 ? (
            <p className="text-sm text-slate-500">
              Belum ada plotting mengajar. Hubungi admin sekolah.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {teachings.map((t) => (
                <span
                  key={t.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700"
                >
                  {classMap.get(t.class_id) ?? 'Kelas'} ·{' '}
                  {subjectMap.get(t.subject_id) ?? 'Mapel'}
                </span>
              ))}
            </div>
          )}
        </Card>
      </div>
    </Layout>
  )
}
