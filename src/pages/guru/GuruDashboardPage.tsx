import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  BookOpen,
  ClipboardList,
  FileCheck2,
  GraduationCap,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { Layout } from '@/components/Layout'
import { StatCard } from '@/components/StatCard'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { ClassItem, Subject, TeachingAssignment } from '@/types/database'

export function GuruDashboardPage() {
  const { profile } = useAuth()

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

  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h1 className="text-base font-bold text-foreground">
            Selamat Datang, {profile?.nama}
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Ringkasan kelas, materi, tugas, dan kuis yang Anda kelola.
          </p>
        </div>

        {/* Stat Grid */}
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Kelas & Mapel"
            value={teachings.length}
            detail="Plotting mengajar aktif"
            icon={GraduationCap}
            variant="blue"
          />
          <StatCard
            label="Total Materi"
            value={materialCount}
            detail="Materi dipublikasikan"
            icon={BookOpen}
            variant="earth"
          />
          <StatCard
            label="Total Tugas"
            value={assignmentCount}
            detail="Tersinkron ke Drive"
            icon={FileCheck2}
            variant="amber"
          />
          <StatCard
            label="Total Kuis"
            value={quizCount}
            detail="PG & Esai aktif"
            icon={ClipboardList}
            variant="purple"
          />
        </section>

        {/* Pintasan Cepat */}
        <div className="grid gap-4 sm:grid-cols-3">
          <Link to="/guru/materi">
            <Card className="h-full hover:border-black transition-colors group">
              <CardHeader className="p-4 border-b-0 pb-1">
                <CardTitle className="flex items-center gap-2 text-xs font-semibold">
                  <BookOpen className="size-3.5 text-foreground" />
                  Kelola Materi
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-1 text-xs text-muted-foreground">
                Posting materi teks atau tautan YouTube ke kelas yang diampu.
              </CardContent>
            </Card>
          </Link>
          <Link to="/guru/tugas">
            <Card className="h-full hover:border-black transition-colors group">
              <CardHeader className="p-4 border-b-0 pb-1">
                <CardTitle className="flex items-center gap-2 text-xs font-semibold">
                  <FileCheck2 className="size-3.5 text-foreground" />
                  Kelola &amp; Nilai Tugas
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-1 text-xs text-muted-foreground">
                Buat tugas, tentukan tenggat waktu, dan beri nilai pengumpulan siswa.
              </CardContent>
            </Card>
          </Link>
          <Link to="/guru/kuis">
            <Card className="h-full hover:border-black transition-colors group">
              <CardHeader className="p-4 border-b-0 pb-1">
                <CardTitle className="flex items-center gap-2 text-xs font-semibold">
                  <ClipboardList className="size-3.5 text-foreground" />
                  Kelola Kuis
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-1 text-xs text-muted-foreground">
                Susun soal PG &amp; esai, pantau hasil ujian, dan nilai jawaban esai.
              </CardContent>
            </Card>
          </Link>
        </div>

        {/* Kelas & Mapel yang Diampu */}
        <Card>
          <CardHeader className="py-3 px-5 border-b border-border">
            <CardTitle>
              Kelas &amp; Mapel yang Anda Ampu ({teachings.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5">
            {teachings.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Belum ada plotting mengajar. Hubungi admin sekolah.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {teachings.map((t) => (
                  <Badge key={t.id} variant="secondary" className="rounded-[2px] font-normal px-2.5 py-1 text-xs">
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
