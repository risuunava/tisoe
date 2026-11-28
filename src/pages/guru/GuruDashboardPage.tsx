import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Cloud,
  FileCheck2,
  GraduationCap,
  Link2,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { getGoogleDriveAuthUrl } from '@/lib/drive'
import { useAuth } from '@/contexts/AuthContext'
import { Layout } from '@/components/Layout'
import { StatCard } from '@/components/StatCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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

  const { data: materialCount = 0 } = useQuery({
    queryKey: ['guru_material_count', profile?.id],
    queryFn: async () => {
      const { count } = await supabase
        .from('materials')
        .select('id', { count: 'exact', head: true })
        .eq('teacher_id', profile!.id)
      return count ?? 0
    },
    enabled: Boolean(profile),
  })

  const { data: assignmentCount = 0 } = useQuery({
    queryKey: ['guru_assignment_count', profile?.id],
    queryFn: async () => {
      const { count } = await supabase
        .from('assignments')
        .select('id', { count: 'exact', head: true })
        .eq('teacher_id', profile!.id)
      return count ?? 0
    },
    enabled: Boolean(profile),
  })

  const { data: quizCount = 0 } = useQuery({
    queryKey: ['guru_quiz_count', profile?.id],
    queryFn: async () => {
      const { count } = await supabase
        .from('quizzes')
        .select('id', { count: 'exact', head: true })
        .eq('teacher_id', profile!.id)
      return count ?? 0
    },
    enabled: Boolean(profile),
  })

  const classMap = new Map(classes.map((c) => [c.id, c.nama]))
  const subjectMap = new Map(subjects.map((s) => [s.id, s.nama]))
  const driveAuthUrl = getGoogleDriveAuthUrl()

  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Selamat Datang, {profile?.nama}
          </h1>
          <p className="text-sm text-muted-foreground">
            Ringkasan kelas, materi, tugas, dan kuis yang Anda kelola.
          </p>
        </div>

        {/* Stat Grid gaya web3-dashboard */}
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Kelas & Mapel"
            value={teachings.length}
            detail="Plotting mengajar aktif"
            icon={GraduationCap}
            tone="bg-lime-300"
          />
          <StatCard
            label="Total Materi"
            value={materialCount}
            detail="Materi dipublikasikan"
            icon={BookOpen}
            tone="bg-sky-300"
          />
          <StatCard
            label="Total Tugas"
            value={assignmentCount}
            detail="Tersinkron ke Drive"
            icon={FileCheck2}
            tone="bg-amber-300"
          />
          <StatCard
            label="Total Kuis"
            value={quizCount}
            detail="PG & Esai aktif"
            icon={ClipboardList}
            tone="bg-purple-300"
          />
        </section>

        {/* Status Koneksi Google Drive */}
        <Card className="rounded-2xl border-0 shadow-primary dark:bg-muted">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="flex items-start gap-3.5">
              <div className="flex size-10 items-center justify-center rounded-full bg-lime-300 shadow-[inset_0_1px_8px_1px_rgba(255,255,255,0.6),inset_0_-1px_8px_2px_rgba(0,0,0,0.3)]">
                <Cloud className="size-5 text-black" />
              </div>
              <div>
                <h2 className="font-semibold">Koneksi Google Drive</h2>
                {driveStatus === 'connected' ? (
                  <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Terhubung — file tugas
                    murid otomatis masuk ke Drive Anda.
                  </p>
                ) : (
                  <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {driveStatus === 'expired'
                      ? 'Token Drive kedaluwarsa. Silakan hubungkan ulang.'
                      : 'Belum terhubung. Hubungkan Drive agar murid bisa mengumpulkan tugas.'}
                  </p>
                )}
              </div>
            </div>

            {driveAuthUrl ? (
              <a href={driveAuthUrl}>
                <Button
                  variant={driveStatus === 'connected' ? 'outline' : 'default'}
                  size="sm"
                >
                  <Link2 className="h-4 w-4" />
                  {driveStatus === 'connected'
                    ? 'Hubungkan Ulang'
                    : 'Hubungkan Google Drive'}
                </Button>
              </a>
            ) : (
              <span className="text-xs text-muted-foreground">
                <code>VITE_GOOGLE_CLIENT_ID</code> belum diset
              </span>
            )}
          </CardContent>
        </Card>

        {/* Pintasan Cepat */}
        <div className="grid gap-3 sm:grid-cols-3">
          <Link to="/guru/materi">
            <Card className="h-full rounded-2xl border-0 shadow-primary transition-transform hover:-translate-y-0.5 dark:bg-muted">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <BookOpen className="size-4 text-sidebar-primary" />
                  Kelola Materi
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Posting materi teks atau tautan YouTube ke banyak kelas sekaligus.
              </CardContent>
            </Card>
          </Link>
          <Link to="/guru/tugas">
            <Card className="h-full rounded-2xl border-0 shadow-primary transition-transform hover:-translate-y-0.5 dark:bg-muted">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileCheck2 className="size-4 text-sidebar-primary" />
                  Tugas &amp; Penilaian
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Buat tugas, pantau pengumpulan Drive, dan beri nilai + catatan.
              </CardContent>
            </Card>
          </Link>
          <Link to="/guru/kuis">
            <Card className="h-full rounded-2xl border-0 shadow-primary transition-transform hover:-translate-y-0.5 dark:bg-muted">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ClipboardList className="size-4 text-sidebar-primary" />
                  Kuis &amp; Ujian
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Buat kuis PG auto-grading &amp; esai dengan timer server.
              </CardContent>
            </Card>
          </Link>
        </div>

        {/* Kelas & Mapel yang Diampu */}
        <Card className="rounded-2xl border-0 shadow-primary dark:bg-muted">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Kelas &amp; Mapel yang Anda Ampu ({teachings.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {teachings.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Belum ada plotting mengajar. Hubungi admin sekolah.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {teachings.map((t) => (
                  <Badge key={t.id} variant="secondary" className="px-3 py-1 text-xs">
                    {classMap.get(t.class_id) ?? 'Kelas'} ·{' '}
                    {subjectMap.get(t.subject_id) ?? 'Mapel'}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  )
}
