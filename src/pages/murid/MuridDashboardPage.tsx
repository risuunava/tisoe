import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowRight, Clock, School } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { StudentEduLayout } from '@/components/StudentEduLayout'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { DecorativeWave } from '@/components/DecorativeWave'
import type {
  Assignment,
  ClassItem,
  Material,
  Quiz,
  QuizAttempt,
  Subject,
  Submission,
} from '@/types/database'

export function MuridDashboardPage() {
  const { profile } = useAuth()
  const qc = useQueryClient()
  const [selectedClassId, setSelectedClassId] = useState('')

  const { data: allClasses = [] } = useQuery({
    queryKey: ['classes'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('classes')
        .select('*')
        .order('nama')
      if (error) throw error
      return data as ClassItem[]
    },
  })

  const { data: myMemberships = [] } = useQuery({
    queryKey: ['my_class_members', profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('class_members')
        .select('class_id')
        .eq('student_id', profile!.id)
      if (error) throw error
      return data as Array<{ class_id: string }>
    },
    enabled: Boolean(profile),
  })

  const joinClass = useMutation({
    mutationFn: async (e: FormEvent) => {
      e.preventDefault()
      if (!selectedClassId || !profile) return
      await supabase.from('class_members').delete().eq('student_id', profile.id)
      const { error } = await supabase.from('class_members').insert({
        class_id: selectedClassId,
        student_id: profile.id,
      })
      if (error) throw error
    },
    onSuccess: () => {
      setSelectedClassId('')
      qc.invalidateQueries({ queryKey: ['my_class_members'] })
      qc.invalidateQueries({ queryKey: ['murid_assignments'] })
      qc.invalidateQueries({ queryKey: ['murid_materials'] })
      qc.invalidateQueries({ queryKey: ['murid_quizzes'] })
    },
  })

  const { data: assignments = [] } = useQuery({
    queryKey: ['murid_assignments'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('assignments')
        .select('*')
        .order('deadline', { ascending: true })
      if (error) throw error
      return data as Assignment[]
    },
  })

  const { data: submissions = [] } = useQuery({
    queryKey: ['murid_submissions', profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('submissions')
        .select('*')
        .eq('student_id', profile!.id)
      if (error) throw error
      return data as Submission[]
    },
    enabled: Boolean(profile),
  })

  const { data: materials = [] } = useQuery({
    queryKey: ['murid_materials'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('materials')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as Material[]
    },
  })

  const { data: quizzes = [] } = useQuery({
    queryKey: ['murid_quizzes'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('quizzes')
        .select('*')
        .order('open_at', { ascending: false })
      if (error) throw error
      return data as Quiz[]
    },
  })

  const { data: attempts = [] } = useQuery({
    queryKey: ['murid_quiz_attempts', profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('quiz_attempts')
        .select('*')
        .eq('student_id', profile!.id)
        .not('submitted_at', 'is', null)
      if (error) throw error
      return data as QuizAttempt[]
    },
    enabled: Boolean(profile),
  })

  const { data: subjects = [] } = useQuery({
    queryKey: ['subjects'],
    queryFn: async () => {
      const { data, error } = await supabase.from('subjects').select('*')
      if (error) throw error
      return data as Subject[]
    },
  })

  const currentClass = allClasses.find((c) =>
    myMemberships.some((m) => m.class_id === c.id)
  )
  const subjectMap = new Map(subjects.map((s) => [s.id, s.nama]))
  const submittedIds = new Set(submissions.map((s) => s.assignment_id))

  const pendingAssignments = assignments.filter((a) => !submittedIds.has(a.id))
  const completedAssignments = submissions

  return (
    <StudentEduLayout>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* KOLOM KIRI (8 Kolom) */}
        <div className="lg:col-span-8 space-y-6">
          {/* Card Atas: Pembelajaran (Sesuai Wireframe Gambar 1) */}
          <Card>
            <CardHeader className="py-3 px-5">
              <CardTitle>Pembelajaran</CardTitle>
            </CardHeader>

            <CardContent className="p-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Box 1: Materi (Wave Biru) */}
                <Link
                  to="/materi"
                  className="relative overflow-hidden flex flex-col justify-between rounded-[3px] border border-border bg-white p-4 hover:border-black transition-colors group"
                >
                  <div className="relative z-10">
                    <span className="text-xs font-medium text-muted-foreground">
                      Materi
                    </span>
                    <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">
                      {materials.length}
                    </p>
                  </div>

                  <DecorativeWave
                    variant="blue"
                    className="absolute -right-1 bottom-0 w-28 h-20 sm:w-32 sm:h-24 opacity-85 group-hover:opacity-100 group-hover:scale-105 transition-all duration-300"
                  />

                  <div className="relative z-10 mt-4 flex items-center justify-between text-[11px] text-muted-foreground border-t border-border/80 pt-2 bg-white/70 backdrop-blur-[2px]">
                    <span>Modul &amp; video</span>
                    <ArrowRight className="h-3 w-3 group-hover:text-black group-hover:translate-x-0.5 transition-all" />
                  </div>
                </Link>

                {/* Box 2: Tugas Berjalan (Wave Kuning / Amber) */}
                <Link
                  to="/tugas"
                  className="relative overflow-hidden flex flex-col justify-between rounded-[3px] border border-border bg-white p-4 hover:border-black transition-colors group"
                >
                  <div className="relative z-10">
                    <span className="text-xs font-medium text-muted-foreground">
                      Tugas Berjalan
                    </span>
                    <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">
                      {pendingAssignments.length}
                    </p>
                  </div>

                  <DecorativeWave
                    variant="amber"
                    className="absolute -right-1 bottom-0 w-28 h-20 sm:w-32 sm:h-24 opacity-85 group-hover:opacity-100 group-hover:scale-105 transition-all duration-300"
                  />

                  <div className="relative z-10 mt-4 flex items-center justify-between text-[11px] text-muted-foreground border-t border-border/80 pt-2 bg-white/70 backdrop-blur-[2px]">
                    <span>Belum dikumpulkan</span>
                    <ArrowRight className="h-3 w-3 group-hover:text-black group-hover:translate-x-0.5 transition-all" />
                  </div>
                </Link>

                {/* Box 3: Tugas Selesai (Wave Hijau / Emerald) */}
                <Link
                  to="/tugas"
                  className="relative overflow-hidden flex flex-col justify-between rounded-[3px] border border-border bg-white p-4 hover:border-black transition-colors group"
                >
                  <div className="relative z-10">
                    <span className="text-xs font-medium text-muted-foreground">
                      Tugas Selesai
                    </span>
                    <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">
                      {completedAssignments.length}
                    </p>
                  </div>

                  <DecorativeWave
                    variant="green"
                    className="absolute -right-1 bottom-0 w-28 h-20 sm:w-32 sm:h-24 opacity-85 group-hover:opacity-100 group-hover:scale-105 transition-all duration-300"
                  />

                  <div className="relative z-10 mt-4 flex items-center justify-between text-[11px] text-muted-foreground border-t border-border/80 pt-2 bg-white/70 backdrop-blur-[2px]">
                    <span>Sudah dikirim</span>
                    <ArrowRight className="h-3 w-3 group-hover:text-black group-hover:translate-x-0.5 transition-all" />
                  </div>
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Card Bawah: Aktifitas (Sesuai Wireframe Gambar 1) */}
          <Card>
            <CardHeader className="py-3 px-5 flex flex-row items-center justify-between">
              <CardTitle>Aktifitas</CardTitle>
              <span className="text-[11px] text-muted-foreground">
                Pembaruan tugas &amp; kuis terbaru
              </span>
            </CardHeader>

            <CardContent className="p-5">
              {pendingAssignments.length === 0 && materials.length === 0 ? (
                <div className="py-10 text-center text-xs text-muted-foreground">
                  Belum ada aktivitas pembelajaran terbaru.
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Tugas terdekat */}
                  {pendingAssignments.slice(0, 4).map((a) => {
                    const subName = subjectMap.get(a.subject_id) || 'Mata Pelajaran'
                    const deadline = new Date(a.deadline)
                    return (
                      <div
                        key={a.id}
                        className="flex items-center justify-between rounded-[3px] border border-border bg-white p-3.5 hover:bg-muted/40 transition-colors"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Badge variant="secondary" className="rounded-[2px] text-[10px] py-0 px-1.5 font-normal">
                              {subName}
                            </Badge>
                            <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              Tenggat: {deadline.toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-foreground">
                            {a.judul}
                          </p>
                        </div>

                        <Link to="/tugas">
                          <Button variant="outline" size="sm" className="rounded-[2px]">
                            Kerjakan
                          </Button>
                        </Link>
                      </div>
                    )
                  })}

                  {/* Kuis terbaru */}
                  {quizzes.slice(0, 2).map((q) => {
                    const subName = subjectMap.get(q.subject_id) || 'Kuis'
                    return (
                      <div
                        key={q.id}
                        className="flex items-center justify-between rounded-[3px] border border-border bg-white p-3.5 hover:bg-muted/40 transition-colors"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Badge variant="default" className="rounded-[2px] text-[10px] py-0 px-1.5 font-normal">
                              {subName}
                            </Badge>
                            <span className="text-[11px] text-muted-foreground">
                              Durasi: {q.duration_min} menit
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-foreground">
                            {q.judul}
                          </p>
                        </div>

                        <Link to="/tugas">
                          <Button variant="outline" size="sm" className="rounded-[2px]">
                            Buka Kuis
                          </Button>
                        </Link>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* KOLOM KANAN (4 Kolom - Box Samping Wireframe Gambar 1) */}
        <div className="lg:col-span-4 space-y-6">
          <Card>
            <CardHeader className="py-3 px-5">
              <CardTitle>Informasi Kelas</CardTitle>
            </CardHeader>

            <CardContent className="p-5 space-y-4">
              <div className="relative overflow-hidden rounded-[3px] border border-border bg-white p-3.5 space-y-2">
                <DecorativeWave
                  variant="earth"
                  className="absolute -right-2 -bottom-2 w-28 h-20 opacity-60 pointer-events-none"
                />
                <div className="relative z-10">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <School className="h-3.5 w-3.5 text-foreground" />
                    <span>Kelas Terdaftar</span>
                  </div>
                  <p className="text-sm font-bold text-foreground mt-1">
                    {currentClass ? currentClass.nama : 'Belum Bergabung'}
                  </p>
                </div>
              </div>

              {/* Form Ganti/Pilih Kelas */}
              <form onSubmit={joinClass.mutate} className="space-y-2 pt-2 border-t border-border">
                <label className="text-xs font-medium text-foreground block">
                  {currentClass ? 'Ganti Kelas:' : 'Pilih Kelas Anda:'}
                </label>
                <div className="flex gap-2">
                  <select
                    className="flex-1 rounded-[2px] border border-input bg-background px-2.5 py-1 text-xs text-foreground focus:outline-none focus:border-black"
                    value={selectedClassId}
                    onChange={(e) => setSelectedClassId(e.target.value)}
                  >
                    <option value="">Pilih kelas...</option>
                    {allClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nama}
                      </option>
                    ))}
                  </select>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={!selectedClassId || joinClass.isPending}
                    className="rounded-[2px]"
                  >
                    Simpan
                  </Button>
                </div>
              </form>

              {/* Ringkasan Singkat Siswa */}
              <div className="border-t border-border pt-3 space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-border/50">
                  <span className="text-muted-foreground">Total Kuis Selesai</span>
                  <span className="font-semibold text-foreground">{attempts.length}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-border/50">
                  <span className="text-muted-foreground">Mata Pelajaran Aktif</span>
                  <span className="font-semibold text-foreground">{subjects.length}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-muted-foreground">Status Akun</span>
                  <Badge variant="outline" className="rounded-[2px] font-normal text-emerald-700 bg-emerald-50 border-emerald-200">
                    Aktif
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </StudentEduLayout>
  )
}
