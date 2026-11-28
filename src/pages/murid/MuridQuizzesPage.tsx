import { useCallback, useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, Clock, Play } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { Layout } from '@/components/Layout'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import type { Question, Quiz, QuizAttempt, Subject } from '@/types/database'

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export function MuridQuizzesPage() {
  const { profile } = useAuth()
  const qc = useQueryClient()

  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null)
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null)
  const [questions, setQuestions] = useState<Question[]>([])
  const [currentIdx, setCurrentIdx] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [violationCount, setViolationCount] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [resultMsg, setResultMsg] = useState('')

  const answersRef = useRef(answers)
  answersRef.current = answers
  const violationRef = useRef(violationCount)
  violationRef.current = violationCount
  const submittedRef = useRef(false)

  const { data: quizzes = [], isLoading } = useQuery({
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

  const { data: myAttempts = [] } = useQuery({
    queryKey: ['murid_quiz_attempts', profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('quiz_attempts')
        .select('*')
        .eq('student_id', profile!.id)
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

  const submitQuiz = useCallback(
    async (isAuto = false) => {
      if (!attempt || submittedRef.current) return
      submittedRef.current = true
      setSubmitting(true)
      setErrorMsg('')

      let lastErr: Error | null = null
      for (let retry = 0; retry < 3; retry++) {
        try {
          const { data, error } = await supabase.functions.invoke('submit-quiz', {
            body: {
              attemptId: attempt.id,
              answers: answersRef.current,
              violationCount: violationRef.current,
            },
          })
          if (error) throw error
          if (data?.error) throw new Error(data.error)

          localStorage.removeItem(`tisoe_quiz_${attempt.id}`)
          setAttempt(null)
          setActiveQuiz(null)
          setResultMsg(
            `${isAuto ? 'Waktu habis, kuis otomatis dikumpulkan. ' : 'Kuis berhasil dikumpulkan! '}Skor PG sementara: ${data.score}`
          )
          qc.invalidateQueries({ queryKey: ['murid_quiz_attempts'] })
          setSubmitting(false)
          return
        } catch (err) {
          lastErr = err as Error
          await new Promise((r) => setTimeout(r, 1500 * (retry + 1)))
        }
      }

      submittedRef.current = false
      setSubmitting(false)
      setErrorMsg(
        `Gagal mengirim jawaban (${lastErr?.message}). Jawaban tetap tersimpan di perangkat, silakan klik Kumpulkan lagi.`
      )
    },
    [attempt, qc]
  )

  // Mulai / lanjutkan kuis
  async function startQuiz(quiz: Quiz) {
    setErrorMsg('')
    setResultMsg('')
    submittedRef.current = false

    const { data, error } = await supabase.functions.invoke('start-quiz', {
      body: { quizId: quiz.id },
    })

    if (error || data?.error) {
      let msg = data?.error || error?.message || 'Gagal memulai kuis'
      try {
        const ctx = (error as { context?: Response })?.context
        if (ctx) {
          const j = await ctx.json()
          if (j?.error) msg = j.error
        }
      } catch {
        // abaikan
      }
      setErrorMsg(msg)
      return
    }

    const att = data.attempt as QuizAttempt
    let qList = data.questions as Question[]
    if (quiz.shuffle) {
      qList = shuffleArray(qList).map((q) => ({
        ...q,
        opsi: q.opsi ? shuffleArray(q.opsi) : null,
      }))
    }

    // Gabungkan jawaban dari server + autosave lokal
    const serverAns: Record<string, string> = {}
    for (const row of data.savedAnswers || []) {
      if (row.jawaban) serverAns[row.question_id] = row.jawaban
    }
    const localRaw = localStorage.getItem(`tisoe_quiz_${att.id}`)
    const localAns = localRaw ? (JSON.parse(localRaw) as Record<string, string>) : {}

    setActiveQuiz(quiz)
    setAttempt(att)
    setQuestions(qList)
    setAnswers({ ...serverAns, ...localAns })
    setViolationCount(att.violation_count || 0)
    setCurrentIdx(0)
  }

  // Simpan jawaban ke state & localStorage
  function updateAnswer(questionId: string, value: string) {
    if (!attempt) return
    setAnswers((prev) => {
      const next = { ...prev, [questionId]: value }
      localStorage.setItem(`tisoe_quiz_${attempt.id}`, JSON.stringify(next))
      return next
    })
  }

  // Sinkronisasi ringan ke server tiap 30 detik
  useEffect(() => {
    if (!attempt) return
    const interval = setInterval(async () => {
      const entries = Object.entries(answersRef.current)
      if (entries.length === 0) return
      await supabase.from('quiz_answers').upsert(
        entries.map(([question_id, jawaban]) => ({
          attempt_id: attempt.id,
          question_id,
          jawaban,
        })),
        { onConflict: 'attempt_id,question_id' }
      )
    }, 30_000)
    return () => clearInterval(interval)
  }, [attempt])

  // Deteksi pindah tab / keluar layar (KUI-8)
  useEffect(() => {
    if (!attempt) return
    function onVisChange() {
      if (document.hidden) {
        setViolationCount((c) => c + 1)
      }
    }
    document.addEventListener('visibilitychange', onVisChange)
    return () => document.removeEventListener('visibilitychange', onVisChange)
  }, [attempt])

  // Hitung mundur server deadline + auto-submit dengan jitter 0-3 detik
  useEffect(() => {
    if (!attempt) {
      setSecondsLeft(null)
      return
    }
    const deadlineMs = new Date(attempt.deadline_at).getTime()
    const timer = setInterval(() => {
      const diff = Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000))
      setSecondsLeft(diff)
      if (diff <= 0 && !submittedRef.current) {
        clearInterval(timer)
        const jitter = Math.floor(Math.random() * 3000)
        setTimeout(() => submitQuiz(true), jitter)
      }
    }, 1000)
    return () => clearInterval(timer)
  }, [attempt, submitQuiz])

  const subjectMap = new Map(subjects.map((s) => [s.id, s.nama]))

  // Mode mengerjakan kuis (100% client-side navigation)
  if (activeQuiz && attempt) {
    const q = questions[currentIdx]
    const mins = secondsLeft !== null ? Math.floor(secondsLeft / 60) : '--'
    const secs =
      secondsLeft !== null ? String(secondsLeft % 60).padStart(2, '0') : '--'

    return (
      <Layout>
        <div className="space-y-4">
          <Card className="flex flex-wrap items-center justify-between gap-2 bg-brand-50/50">
            <div>
              <h1 className="font-bold text-slate-900">{activeQuiz.judul}</h1>
              <p className="text-xs text-slate-500">
                Soal {currentIdx + 1} dari {questions.length} · Tersimpan lokal
              </p>
            </div>
            <div className="flex items-center gap-3">
              {violationCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-1 text-xs font-medium text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5" /> Keluar layar: {violationCount}×
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 font-mono text-sm font-semibold text-white">
                <Clock className="h-4 w-4" />
                {mins}:{secs}
              </span>
            </div>
          </Card>

          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          {q ? (
            <Card className="space-y-4">
              <p className="text-sm font-medium text-slate-900">
                {currentIdx + 1}. {q.teks}
              </p>

              {q.tipe === 'pg' && q.opsi ? (
                <div className="space-y-2">
                  {q.opsi.map((o) => {
                    const selected = answers[q.id] === o.key
                    return (
                      <button
                        type="button"
                        key={o.key}
                        onClick={() => updateAnswer(q.id, o.key)}
                        className={`flex w-full items-center gap-3 rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors ${
                          selected
                            ? 'border-brand-700 bg-brand-50 font-medium text-brand-800'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold">
                          {o.key}
                        </span>
                        <span>{o.label}</span>
                      </button>
                    )
                  })}
                </div>
              ) : (
                <textarea
                  rows={4}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Tulis jawaban esai Anda di sini..."
                  value={answers[q.id] ?? ''}
                  onChange={(e) => updateAnswer(q.id, e.target.value)}
                />
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => i - 1)}
                >
                  Sebelumnya
                </Button>

                {currentIdx < questions.length - 1 ? (
                  <Button size="sm" onClick={() => setCurrentIdx((i) => i + 1)}>
                    Berikutnya
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => submitQuiz(false)}
                    disabled={submitting}
                  >
                    {submitting ? 'Mengumpulkan...' : 'Kumpulkan Kuis'}
                  </Button>
                )}
              </div>
            </Card>
          ) : (
            <Card>
              <p className="text-sm text-slate-500">Kuis ini belum memiliki soal.</p>
            </Card>
          )}

          {/* Navigasi nomor soal instan */}
          <Card className="flex flex-wrap gap-1.5">
            {questions.map((item, idx) => {
              const answered = Boolean(answers[item.id])
              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => setCurrentIdx(idx)}
                  className={`h-8 w-8 rounded-lg text-xs font-semibold ${
                    idx === currentIdx
                      ? 'bg-slate-900 text-white'
                      : answered
                        ? 'bg-brand-100 text-brand-800'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {idx + 1}
                </button>
              )
            })}
          </Card>
        </div>
      </Layout>
    )
  }

  return (
    <Layout>
      <div className="space-y-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Kuis &amp; Ujian</h1>
          <p className="text-sm text-slate-500">
            Jawaban tersimpan otomatis di perangkat Anda selama pengerjaan.
          </p>
        </div>

        {resultMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-brand-600/30 bg-brand-50 p-3 text-sm text-brand-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{resultMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            {errorMsg}
          </div>
        )}

        {isLoading ? (
          <p className="text-sm text-slate-500">Memuat kuis...</p>
        ) : quizzes.length === 0 ? (
          <Card>
            <p className="text-sm text-slate-500">Belum ada kuis untuk kelas Anda.</p>
          </Card>
        ) : (
          <div className="space-y-3">
            {quizzes.map((q) => {
              const attemptsForQuiz = myAttempts.filter((a) => a.quiz_id === q.id)
              const finished = attemptsForQuiz.filter((a) => a.submitted_at)
              const hasActive = attemptsForQuiz.some((a) => !a.submitted_at)
              const now = new Date()
              const isOpen =
                now >= new Date(q.open_at) && now <= new Date(q.close_at)
              const canStart =
                isOpen && (hasActive || attemptsForQuiz.length < q.max_attempts)

              return (
                <Card
                  key={q.id}
                  className="flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <span className="inline-block rounded bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
                      {subjectMap.get(q.subject_id) ?? 'Mapel'}
                    </span>
                    <h2 className="font-semibold text-slate-900">{q.judul}</h2>
                    <p className="text-xs text-slate-500">
                      Durasi {q.duration_min} menit · Percobaan:{' '}
                      {attemptsForQuiz.length}/{q.max_attempts}
                    </p>
                    {finished.length > 0 && (
                      <p className="text-xs font-medium text-brand-700">
                        Nilai terakhir: {finished[finished.length - 1].score ?? 0}
                      </p>
                    )}
                  </div>

                  {canStart ? (
                    <Button size="sm" onClick={() => startQuiz(q)}>
                      <Play className="h-4 w-4" />
                      {hasActive ? 'Lanjutkan' : 'Mulai Kuis'}
                    </Button>
                  ) : (
                    <span className="text-xs text-slate-400">
                      {!isOpen ? 'Kuis belum/sudah tutup' : 'Selesai'}
                    </span>
                  )}
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </Layout>
  )
}
