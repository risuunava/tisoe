import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BarChart2,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  Hash,
  Lightbulb,
  MessageSquare,
  RefreshCw,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { StudentEduLayout } from '@/components/StudentEduLayout'
import type {
  Assignment,
  ClassItem,
  Material,
  Quiz,
  QuizAttempt,
  Subject,
  Submission,
} from '@/types/database'

const SUBJECT_BADGE_STYLES = [
  'bg-[#1A9E8F] text-white',
  'bg-[#5B6BE1] text-white',
  'bg-[#F06A6A] text-white',
]

const SUBJECT_ILLUSTRATION_BG = [
  'bg-[#E8F8F5]',
  'bg-[#EEF0FD]',
  'bg-[#FDECEC]',
]

export function MuridDashboardPage() {
  const { profile } = useAuth()
  const qc = useQueryClient()
  const [selectedClassId, setSelectedClassId] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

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

  const qLower = searchQuery.trim().toLowerCase()
  const filteredMaterials = qLower
    ? materials.filter((m) => m.judul.toLowerCase().includes(qLower))
    : materials
  const filteredAssignments = qLower
    ? assignments.filter((a) => a.judul.toLowerCase().includes(qLower))
    : assignments

  const pendingAssignments = filteredAssignments.filter(
    (a) => !submittedIds.has(a.id)
  )
  const completedAssignmentsCount = submissions.length

  // Hitung rata-rata nilai dari tugas yang sudah dinilai + kuis yang sudah selesai
  const gradedScores = [
    ...submissions
      .filter((s) => s.score !== null)
      .map((s) => Number(s.score)),
    ...attempts
      .filter((a) => a.score !== null)
      .map((a) => Number(a.score)),
  ]
  const averageScore =
    gradedScores.length > 0
      ? (gradedScores.reduce((sum, v) => sum + v, 0) / gradedScores.length).toFixed(
          2
        )
      : '0.00'

  // Data bar chart (8 nilai terakhir atau placeholder bar agar visual tetap seimbang)
  const chartBars = (() => {
    const recent = gradedScores.slice(-8)
    const padded = [...recent]
    while (padded.length < 8) padded.push(0)
    return padded.map((val, idx) => ({
      val,
      heightPct: val > 0 ? Math.max(18, Math.min(100, val)) : 28 + ((idx * 11) % 50),
      isReal: val > 0,
      isHighlight: idx === 0 || (recent.length > 0 && idx === recent.length - 1),
    }))
  })()

  // Hitung materi per mapel untuk Topik Teratas & Kartu Materi
  const subjectStats = subjects.map((s) => {
    const matCount = materials.filter((m) => m.subject_id === s.id).length
    const taskCount = assignments.filter((a) => a.subject_id === s.id).length
    const doneCount = assignments.filter(
      (a) => a.subject_id === s.id && submittedIds.has(a.id)
    ).length
    const progress =
      taskCount > 0 ? Math.round((doneCount / taskCount) * 100) : matCount > 0 ? 100 : 0
    return {
      id: s.id,
      nama: s.nama,
      matCount,
      taskCount,
      progress,
    }
  })

  return (
    <StudentEduLayout
      classNameLabel={currentClass ? `Kelas ${currentClass.nama}` : 'Belum pilih kelas'}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      <div className="grid gap-5 lg:grid-cols-12">
        {/* KOLOM KIRI (8 kolom) */}
        <div className="space-y-5 lg:col-span-8">
          {/* Card 1: Mata Pelajaran & Materi (mirip "My Courses") */}
          <section className="rounded-2xl border border-[#EBF1EF] bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-slate-700" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Materi &amp; Mata Pelajaran
                </h2>
              </div>
              <Link
                to="/materi"
                className="inline-flex items-center gap-1 rounded-full border border-[#E6ECEA] px-3 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50"
              >
                Lihat Semua <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* 3 Stat Baris Inline */}
            <div className="mt-4 grid grid-cols-3 gap-3 border-b border-[#F1F5F4] pb-4 text-xs sm:text-sm">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 shrink-0 text-[#F06A6A]" />
                <span className="text-slate-500">Total Materi</span>
                <strong className="text-slate-900">{filteredMaterials.length}</strong>
              </div>
              <div className="flex items-center gap-2">
                <RefreshCw className="h-4 w-4 shrink-0 text-[#5B6BE1]" />
                <span className="text-slate-500">Tugas Tertunda</span>
                <strong className="text-slate-900">{pendingAssignments.length}</strong>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1A9E8F]" />
                <span className="text-slate-500">Tugas Selesai</span>
                <strong className="text-slate-900">{completedAssignmentsCount}</strong>
              </div>
            </div>

            {/* 3 Kartu Materi / Mapel Horizontal */}
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {(filteredMaterials.length > 0
                ? filteredMaterials.slice(0, 3)
                : [
                    {
                      id: 'empty-1',
                      judul: 'Belum ada materi',
                      subject_id: '',
                    },
                  ]
              ).map((m, idx) => {
                const subName = subjectMap.get(m.subject_id) || 'Materi Kelas'
                const subStat = subjectStats.find((s) => s.id === m.subject_id)
                const pct = subStat?.progress ?? 40
                return (
                  <Link
                    key={m.id}
                    to="/materi"
                    className="group flex items-center gap-3 rounded-xl border border-[#EEF3F2] bg-[#FAFDFC] p-3 transition-all hover:border-[#1A9E8F]/40 hover:bg-white"
                  >
                    <div
                      className={`flex h-16 w-14 shrink-0 items-center justify-center rounded-xl ${
                        SUBJECT_ILLUSTRATION_BG[idx % 3]
                      }`}
                    >
                      <BookOpen className="h-6 w-6 text-slate-700" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          SUBJECT_BADGE_STYLES[idx % 3]
                        }`}
                      >
                        {subName}
                      </span>
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {m.judul}
                      </p>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                          <span>Progress</span>
                          <span className="font-semibold text-slate-700">{pct}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-[#1A9E8F]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>
          </section>

          {/* Baris Bawah Kolom Kiri: Tugas Aktif (kiri) + Banner Kelas & Kuis (kanan) */}
          <div className="grid gap-5 md:grid-cols-12">
            {/* Tugas Aktif (mirip "On Going Courses") */}
            <section className="rounded-2xl border border-[#EBF1EF] bg-white p-5 md:col-span-6">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Lightbulb className="h-4 w-4 text-slate-700" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    Tugas Aktif
                  </h2>
                </div>
                <Link
                  to="/tugas"
                  className="inline-flex items-center gap-1 rounded-full border border-[#E6ECEA] px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Lihat Semua <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {filteredAssignments.length === 0 ? (
                  <p className="col-span-2 py-6 text-center text-xs text-slate-400">
                    Belum ada tugas untuk kelas ini.
                  </p>
                ) : (
                  filteredAssignments.slice(0, 4).map((a, idx) => {
                    const isFeatured = idx === 1 || (filteredAssignments.length === 1 && idx === 0)
                    const isDone = submittedIds.has(a.id)
                    const deadlineStr = new Date(a.deadline).toLocaleDateString(
                      'id-ID',
                      { day: '2-digit', month: 'short' }
                    )

                    return (
                      <div
                        key={a.id}
                        className={
                          isFeatured
                            ? 'flex flex-col justify-between rounded-2xl bg-gradient-to-br from-[#F47B7B] to-[#EE5D5D] p-3.5 text-white shadow-sm'
                            : 'flex flex-col justify-between rounded-2xl border border-[#EEF3F2] bg-[#FAFDFC] p-3.5'
                        }
                      >
                        <div className="space-y-1.5">
                          <p
                            className={`line-clamp-2 text-xs font-semibold leading-snug ${
                              isFeatured ? 'text-white' : 'text-slate-900'
                            }`}
                          >
                            {a.judul}
                          </p>
                          <p
                            className={`inline-flex items-center gap-1 text-[10px] ${
                              isFeatured ? 'text-white/90' : 'text-slate-400'
                            }`}
                          >
                            <Clock className="h-3 w-3" />
                            Tenggat {deadlineStr}
                          </p>
                          <p
                            className={`text-[11px] font-medium ${
                              isFeatured ? 'text-white/90' : 'text-slate-500'
                            }`}
                          >
                            {subjectMap.get(a.subject_id) ?? 'Mapel'}
                          </p>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2">
                          <span
                            className={`text-xs font-bold ${
                              isFeatured ? 'text-white' : 'text-slate-900'
                            }`}
                          >
                            {isDone ? 'Terkirim' : `${a.max_score} pt`}
                          </span>
                          <Link
                            to="/tugas"
                            className={
                              isFeatured
                                ? 'inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-[#EE5D5D] shadow-sm hover:bg-white/90'
                                : 'inline-flex items-center gap-1 rounded-full bg-[#1A9E8F] px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-[#158477]'
                            }
                          >
                            {isDone ? 'Lihat' : 'Kumpul'}{' '}
                            <ArrowRight className="h-2.5 w-2.5" />
                          </Link>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </section>

            {/* Kanan Bawah: Banner Pilih Kelas (mint) + Kartu Kuis (2x2 grid) */}
            <div className="flex flex-col gap-5 md:col-span-6">
              {/* Banner Pilih / Ganti Kelas (mirip banner mint "Discover course premium now") */}
              <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#DFF7F2] via-[#C8F1E9] to-[#B7ECE2] p-5">
                <div className="relative z-10 space-y-3">
                  <div>
                    <p className="text-xs font-medium text-[#11695F]">
                      {currentClass
                        ? `Kelas aktif: ${currentClass.nama}`
                        : 'Anda belum bergabung ke kelas'}
                    </p>
                    <h3 className="mt-0.5 text-base font-bold text-slate-900">
                      {currentClass
                        ? 'Pindah atau ganti kelas'
                        : 'Pilih kelas Anda sekarang'}
                    </h3>
                  </div>

                  <form
                    onSubmit={joinClass.mutate}
                    className="flex flex-wrap items-center gap-2"
                  >
                    <select
                      className="h-8 rounded-full border border-[#A5DFD6] bg-white/90 px-3 text-xs text-slate-800 focus:outline-none"
                      value={selectedClassId}
                      onChange={(e) => setSelectedClassId(e.target.value)}
                      required
                    >
                      <option value="">-- Pilih Kelas --</option>
                      {allClasses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nama}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      disabled={joinClass.isPending}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#1A9E8F] px-3.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#158477] disabled:opacity-60"
                    >
                      {joinClass.isPending ? 'Menyimpan...' : 'Masuk Kelas'}
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </form>
                </div>
              </section>

              {/* Kartu Kuis (mirip "Discussion" 2x2 grid dengan 1 blok coral) */}
              <section className="flex-1 rounded-2xl border border-[#EBF1EF] bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-slate-700" />
                    <h2 className="text-sm font-semibold text-slate-900">
                      Kuis &amp; Ujian
                    </h2>
                  </div>
                  <Link
                    to="/kuis"
                    className="rounded-full border border-[#E6ECEA] px-2.5 py-1 text-[11px] font-medium text-slate-500 hover:bg-slate-50"
                  >
                    Lihat Semua
                  </Link>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  {quizzes.slice(0, 3).map((q) => (
                    <Link
                      key={q.id}
                      to="/kuis"
                      className="flex flex-col justify-between rounded-xl border border-[#EEF3F2] bg-[#FAFDFC] p-3 transition-colors hover:border-[#1A9E8F]/40"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-1 text-xs font-semibold text-slate-900">
                          {q.judul}
                        </p>
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1A9E8F] text-white">
                          <ArrowRight className="h-3 w-3" />
                        </span>
                      </div>
                      <p className="mt-2 text-[10px] text-slate-400">
                        {q.duration_min} menit ·{' '}
                        {new Date(q.open_at).toLocaleDateString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                        })}
                      </p>
                    </Link>
                  ))}

                  {/* Blok Coral "N + Kuis" */}
                  <Link
                    to="/kuis"
                    className="flex flex-col justify-between rounded-xl bg-gradient-to-br from-[#F47B7B] to-[#EE5D5D] p-3.5 text-white shadow-sm transition-opacity hover:opacity-95"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xl font-bold">{quizzes.length} +</span>
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#EE5D5D]">
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-white/95">
                      Total Kuis Kelas
                    </p>
                  </Link>
                </div>
              </section>
            </div>
          </div>
        </div>

        {/* KOLOM KANAN (4 kolom) */}
        <div className="space-y-5 lg:col-span-4">
          {/* Card 1: Statistik Nilai (mirip "Score Statistic") */}
          <section className="rounded-2xl border border-[#EBF1EF] bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart2 className="h-4 w-4 text-slate-700" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Statistik Nilai
                </h2>
              </div>
              <Link
                to="/nilai"
                className="inline-flex items-center gap-1 rounded-full border border-[#E6ECEA] px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Lihat Semua <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-4 grid grid-cols-2 items-center gap-3">
              <div className="space-y-1.5">
                <span className="inline-block rounded-lg bg-[#FFF3D6] px-2.5 py-1 text-[11px] font-semibold text-[#B97810]">
                  {currentClass ? `Kelas ${currentClass.nama}` : 'Siswa Aktif'}
                </span>
                <p className="text-xs text-slate-500">Rata-rata Nilai</p>
                <div className="text-3xl font-extrabold tracking-tight text-slate-900">
                  {averageScore}
                </div>
                <p className="text-[11px] text-slate-400">
                  Dari{' '}
                  <span className="font-semibold text-[#1A9E8F]">
                    {gradedScores.length} penilaian
                  </span>
                </p>
              </div>

              <div className="flex flex-col items-center justify-center rounded-2xl bg-[#FDE8E8] p-3 text-center">
                <p className="text-[11px] font-semibold leading-snug text-slate-700">
                  Selesaikan tugas &amp; kuis untuk naikkan nilaimu.
                </p>
                <div className="mt-2 flex h-12 w-12 items-center justify-center rounded-full bg-white/80 text-[#F06A6A] shadow-sm">
                  <BarChart2 className="h-6 w-6" />
                </div>
              </div>
            </div>

            {/* Bar Chart Vertikal */}
            <div className="mt-6 flex h-40 items-end justify-between gap-2 pt-4">
              {chartBars.map((bar, idx) => (
                <div
                  key={idx}
                  className="group relative flex h-full flex-1 flex-col items-center justify-end"
                >
                  {bar.isHighlight && bar.isReal && (
                    <div className="mb-1.5 rounded-lg border border-[#EBF1EF] bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-800 shadow-sm">
                      {bar.val}
                    </div>
                  )}
                  <div
                    className={`w-full rounded-t-xl transition-all ${
                      bar.isHighlight
                        ? 'bg-[#F06A6A]'
                        : 'bg-[#EEF2F1] group-hover:bg-[#1A9E8F]/40'
                    }`}
                    style={{ height: `${bar.heightPct}%` }}
                    title={bar.isReal ? `Nilai: ${bar.val}` : 'Belum ada data'}
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Card 2: Topik / Mapel Teratas (mirip "Top Topic") */}
          <section className="rounded-2xl border border-[#EBF1EF] bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Hash className="h-4 w-4 text-slate-700" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Mapel Teratas
                </h2>
              </div>
              <Link
                to="/materi"
                className="inline-flex items-center gap-1 rounded-full border border-[#E6ECEA] px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Lihat Semua <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-4 grid grid-cols-12 items-center gap-3">
              <div className="col-span-7 space-y-2.5">
                {subjectStats.slice(0, 3).map((s, idx) => {
                  const widthPct = Math.max(35, Math.min(100, s.matCount * 25 + 40))
                  return (
                    <div key={s.id} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="truncate font-medium text-slate-700">
                          {s.nama}
                        </span>
                        <span className="text-slate-400">{s.matCount} materi</span>
                      </div>
                      <div className="h-4 w-full overflow-hidden rounded-full bg-[#F1F5F4]">
                        <div
                          className={`h-full rounded-full ${
                            idx === 1 ? 'bg-[#56B8AC]' : 'bg-[#DDE6E4]'
                          }`}
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
                {subjectStats.length === 0 && (
                  <p className="text-xs text-slate-400">Belum ada data mapel.</p>
                )}
              </div>

              <Link
                to="/materi"
                className="col-span-5 flex flex-col items-center justify-center rounded-2xl bg-[#F6F9F8] p-4 text-center transition-colors hover:bg-[#EBF4F2]"
              >
                <span className="text-3xl font-black text-[#F06A6A]">#</span>
                <p className="mt-1 text-xs font-semibold text-slate-800">
                  Lihat {materials.length}+ Materi
                </p>
              </Link>
            </div>
          </section>
        </div>
      </div>
    </StudentEduLayout>
  )
}
