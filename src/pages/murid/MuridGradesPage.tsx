import { useQuery } from '@tanstack/react-query'
import { Award, CheckCircle2, FileCheck2, HelpCircle } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { StudentEduLayout } from '@/components/StudentEduLayout'
import type { Assignment, Quiz, QuizAttempt, Submission } from '@/types/database'

export function MuridGradesPage() {
  const { profile } = useAuth()

  const { data: assignments = [] } = useQuery({
    queryKey: ['murid_assignments'],
    queryFn: async () => {
      const { data, error } = await supabase.from('assignments').select('*')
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

  const { data: quizzes = [] } = useQuery({
    queryKey: ['murid_quizzes'],
    queryFn: async () => {
      const { data, error } = await supabase.from('quizzes').select('*')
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

  const assignmentMap = new Map(assignments.map((a) => [a.id, a]))
  const quizMap = new Map(quizzes.map((q) => [q.id, q]))

  // Calculation for stats
  const scoredSubmissions = submissions.filter((s) => s.score !== null)
  const avgAssignmentScore =
    scoredSubmissions.length > 0
      ? (
          scoredSubmissions.reduce((acc, cur) => acc + (cur.score || 0), 0) /
          scoredSubmissions.length
        ).toFixed(1)
      : '0.0'

  const scoredAttempts = attempts.filter((a) => a.score !== null)
  const avgQuizScore =
    scoredAttempts.length > 0
      ? (
          scoredAttempts.reduce((acc, cur) => acc + (cur.score || 0), 0) /
          scoredAttempts.length
        ).toFixed(1)
      : '0.0'

  return (
    <StudentEduLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Riwayat &amp; Rekap Nilai
          </h1>
          <p className="text-xs text-slate-500">
            Pantau perkembangan hasil belajar dan umpan balik tugas serta kuis Anda.
          </p>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#EBF1EF] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Rata-rata Tugas
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E7F6F4] text-[#1A9E8F]">
                <FileCheck2 className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-900">
              {avgAssignmentScore}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Dari {scoredSubmissions.length} tugas dinilai
            </p>
          </div>

          <div className="rounded-2xl border border-[#EBF1EF] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Rata-rata Kuis
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E7F6F4] text-[#1A9E8F]">
                <Award className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-900">
              {avgQuizScore}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Dari {scoredAttempts.length} kuis diselesaikan
            </p>
          </div>

          <div className="rounded-2xl border border-[#EBF1EF] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Tugas Terkumpul
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-900">
              {submissions.length}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Dari total {assignments.length} tugas aktif
            </p>
          </div>

          <div className="rounded-2xl border border-[#EBF1EF] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Kuis Dikerjakan
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-50 text-purple-600">
                <HelpCircle className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-900">
              {attempts.length}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Percobaan ujian terselesaikan
            </p>
          </div>
        </div>

        {/* Tables / Lists Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Card: Nilai Tugas */}
          <div className="rounded-2xl border border-[#EBF1EF] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
            <div className="flex items-center justify-between pb-4 border-b border-[#F1F5F4]">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-[#1A9E8F]" />
                <h2 className="text-sm font-bold text-slate-900">
                  Nilai Tugas Harian
                </h2>
              </div>
              <span className="text-xs text-slate-400">
                {submissions.length} Riwayat
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {submissions.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  Belum ada tugas yang dikumpulkan.
                </p>
              ) : (
                submissions.map((s) => {
                  const a = assignmentMap.get(s.assignment_id)
                  return (
                    <div
                      key={s.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-[#EBF1EF] bg-[#F8FAFA] p-3 transition-colors hover:bg-slate-50"
                    >
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-slate-900">
                          {a?.judul || 'Tugas Siswa'}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Dikumpulkan:{' '}
                          {new Date(s.submitted_at).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </p>
                        {s.feedback && (
                          <p className="text-[11px] text-slate-600 bg-white p-2 rounded-lg border border-[#EBF1EF] mt-1">
                            <span className="font-semibold text-slate-700">Catatan Guru:</span>{' '}
                            {s.feedback}
                          </p>
                        )}
                      </div>

                      <div className="shrink-0 text-right">
                        {s.score !== null ? (
                          <span className="inline-flex items-center rounded-lg bg-[#E7F6F4] px-2.5 py-1 text-xs font-bold text-[#1A9E8F]">
                            {s.score} / {a?.max_score ?? 100}
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-700">
                            Menunggu Dinilai
                          </span>
                        )}
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>

          {/* Card: Nilai Kuis */}
          <div className="rounded-2xl border border-[#EBF1EF] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
            <div className="flex items-center justify-between pb-4 border-b border-[#F1F5F4]">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-[#1A9E8F]" />
                <h2 className="text-sm font-bold text-slate-900">
                  Nilai Kuis &amp; Ujian
                </h2>
              </div>
              <span className="text-xs text-slate-400">
                {attempts.length} Percobaan
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {attempts.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  Belum ada kuis yang selesai dikerjakan.
                </p>
              ) : (
                attempts.map((att) => {
                  const q = quizMap.get(att.quiz_id)
                  return (
                    <div
                      key={att.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-[#EBF1EF] bg-[#F8FAFA] p-3 transition-colors hover:bg-slate-50"
                    >
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-slate-900">
                          {q?.judul || 'Kuis Ujian'}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Selesai:{' '}
                          {att.submitted_at
                            ? new Date(att.submitted_at).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })
                            : '-'}
                        </p>
                        {att.violation_count > 0 && (
                          <span className="inline-block text-[10px] text-red-500 font-medium">
                            Peringatan keluar layar: {att.violation_count}x
                          </span>
                        )}
                      </div>

                      <div className="shrink-0 text-right">
                        <span className="inline-flex items-center rounded-lg bg-[#E7F6F4] px-2.5 py-1 text-xs font-bold text-[#1A9E8F]">
                          Skor: {att.score ?? 0}
                        </span>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </StudentEduLayout>
  )
}
