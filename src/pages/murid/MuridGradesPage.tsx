import { useQuery } from '@tanstack/react-query'
import { Award, CheckCircle2, FileCheck2, HelpCircle } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { StudentEduLayout } from '@/components/StudentEduLayout'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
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
        <Card>
          <CardHeader className="py-4 px-5 border-b border-border">
            <CardTitle>Riwayat &amp; Rekap Nilai</CardTitle>
            <CardDescription className="mt-1">
              Pantau perkembangan hasil belajar dan umpan balik tugas serta kuis Anda.
            </CardDescription>
          </CardHeader>

          <CardContent className="p-5 space-y-6">
            {/* Stats Grid */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-[3px] border border-border bg-white p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Rata-rata Tugas</span>
                  <FileCheck2 className="h-4 w-4" />
                </div>
                <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">
                  {avgAssignmentScore}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Dari {scoredSubmissions.length} tugas dinilai
                </p>
              </div>

              <div className="rounded-[3px] border border-border bg-white p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Rata-rata Kuis</span>
                  <Award className="h-4 w-4" />
                </div>
                <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">
                  {avgQuizScore}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Dari {scoredAttempts.length} kuis diselesaikan
                </p>
              </div>

              <div className="rounded-[3px] border border-border bg-white p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Tugas Terkumpul</span>
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">
                  {submissions.length}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Dari total {assignments.length} tugas aktif
                </p>
              </div>

              <div className="rounded-[3px] border border-border bg-white p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Kuis Dikerjakan</span>
                  <HelpCircle className="h-4 w-4" />
                </div>
                <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">
                  {attempts.length}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Percobaan ujian terselesaikan
                </p>
              </div>
            </div>

            {/* List Tugas & Kuis */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Kolom 1: Nilai Tugas */}
              <div className="rounded-[3px] border border-border bg-white p-4">
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <span className="text-xs font-bold text-foreground">
                    Nilai Tugas Harian
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {submissions.length} Riwayat
                  </span>
                </div>

                <div className="mt-3 space-y-2">
                  {submissions.length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">
                      Belum ada tugas yang dikumpulkan.
                    </p>
                  ) : (
                    submissions.map((s) => {
                      const a = assignmentMap.get(s.assignment_id)
                      return (
                        <div
                          key={s.id}
                          className="flex items-start justify-between gap-3 rounded-[2px] border border-border bg-muted/20 p-2.5"
                        >
                          <div className="space-y-0.5">
                            <p className="text-xs font-semibold text-foreground">
                              {a?.judul || 'Tugas Siswa'}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {new Date(s.submitted_at).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </p>
                            {s.feedback && (
                              <p className="text-[11px] text-muted-foreground pt-1">
                                Catatan: {s.feedback}
                              </p>
                            )}
                          </div>

                          <div className="shrink-0 text-right">
                            {s.score !== null ? (
                              <Badge variant="secondary" className="rounded-[2px] font-semibold text-xs">
                                {s.score} / {a?.max_score ?? 100}
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="rounded-[2px] font-normal text-amber-700 bg-amber-50 border-amber-200">
                                Menunggu Dinilai
                              </Badge>
                            )}
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>

              {/* Kolom 2: Nilai Kuis */}
              <div className="rounded-[3px] border border-border bg-white p-4">
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <span className="text-xs font-bold text-foreground">
                    Nilai Kuis &amp; Ujian
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {attempts.length} Percobaan
                  </span>
                </div>

                <div className="mt-3 space-y-2">
                  {attempts.length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">
                      Belum ada kuis yang selesai dikerjakan.
                    </p>
                  ) : (
                    attempts.map((att) => {
                      const q = quizMap.get(att.quiz_id)
                      return (
                        <div
                          key={att.id}
                          className="flex items-start justify-between gap-3 rounded-[2px] border border-border bg-muted/20 p-2.5"
                        >
                          <div className="space-y-0.5">
                            <p className="text-xs font-semibold text-foreground">
                              {q?.judul || 'Kuis Ujian'}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              Selesai:{' '}
                              {att.submitted_at
                                ? new Date(att.submitted_at).toLocaleDateString('id-ID', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric',
                                  })
                                : '-'}
                            </p>
                          </div>

                          <div className="shrink-0 text-right">
                            <Badge variant="secondary" className="rounded-[2px] font-semibold text-xs">
                              Skor: {att.score ?? 0}
                            </Badge>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </StudentEduLayout>
  )
}
