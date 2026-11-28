import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { Layout } from '@/components/Layout'
import { Card } from '@/components/ui/Card'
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

  return (
    <Layout>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Riwayat Nilai</h1>
          <p className="text-sm text-slate-500">
            Rekap nilai tugas dan kuis yang sudah Anda kerjakan.
          </p>
        </div>

        <Card className="space-y-3">
          <h2 className="font-semibold text-slate-900">Nilai Tugas</h2>
          {submissions.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada tugas dikumpulkan.</p>
          ) : (
            <div className="space-y-2 text-sm">
              {submissions.map((s) => {
                const a = assignmentMap.get(s.assignment_id)
                return (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
                  >
                    <div>
                      <p className="font-medium text-slate-900">
                        {a?.judul ?? 'Tugas'}
                      </p>
                      {s.feedback && (
                        <p className="text-xs text-slate-500">
                          Catatan: {s.feedback}
                        </p>
                      )}
                    </div>
                    <span className="font-semibold text-brand-700">
                      {s.score !== null ? `${s.score}/${a?.max_score ?? 100}` : 'Menunggu'}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </Card>

        <Card className="space-y-3">
          <h2 className="font-semibold text-slate-900">Nilai Kuis</h2>
          {attempts.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada kuis dikerjakan.</p>
          ) : (
            <div className="space-y-2 text-sm">
              {attempts.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
                >
                  <div>
                    <p className="font-medium text-slate-900">
                      {quizMap.get(att.quiz_id)?.judul ?? 'Kuis'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {att.submitted_at
                        ? new Date(att.submitted_at).toLocaleString('id-ID')
                        : ''}
                    </p>
                  </div>
                  <span className="font-semibold text-brand-700">
                    {att.score ?? 0}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </Layout>
  )
}
