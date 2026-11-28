import { useCallback, useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Filter,
  HelpCircle,
  Play,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { StudentEduLayout } from '@/components/StudentEduLayout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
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
  const [filterSubject, setFilterSubject] = useState('')
  const [search, setSearch] = useState('')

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
      const { data, error } = await supabase.from('subjects').select('*').order('nama')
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
            `${isAuto ? 'Waktu habis, jawaban otomatis tersimpan. ' : 'Kuis berhasil diselesaikan! '}Skor PG sementara: ${data.score}`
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
        `Gagal mengirim jawaban (${lastErr?.message}). Jawaban tetap tersimpan di perangkat, silakan klik tombol Kumpulkan lagi.`
      )
    },
    [attempt, qc]
  )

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
        // ignore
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

  function updateAnswer(questionId: string, value: string) {
    if (!attempt) return
    setAnswers((prev) => {
      const next = { ...prev, [questionId]: value }
      localStorage.setItem(`tisoe_quiz_${attempt.id}`, JSON.stringify(next))
      return next
    })
  }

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

  // Active quiz exam view
  if (activeQuiz && attempt) {
    const q = questions[currentIdx]
    const mins = secondsLeft !== null ? Math.floor(secondsLeft / 60) : 0
    const secs = secondsLeft !== null ? String(secondsLeft % 60).padStart(2, '0') : '00'

    return (
      <StudentEduLayout>
        <div className="space-y-5">
          {/* Top Bar for Quiz Exam */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EBF1EF] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
            <div>
              <h1 className="text-base font-bold text-slate-900">
                {activeQuiz.judul}
              </h1>
              <p className="text-xs text-slate-500">
                Soal {currentIdx + 1} dari {questions.length} · Jawaban tersimpan otomatis
              </p>
            </div>

            <div className="flex items-center gap-3">
              {violationCount > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-red-50 px-3 py-1 text-xs font-semibold text-red-600">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Keluar layar: {violationCount}x
                </span>
              )}
              <div className="inline-flex items-center gap-2 rounded-xl bg-[#E7F6F4] px-3.5 py-1.5 font-mono text-sm font-bold text-[#1A9E8F]">
                <Clock className="h-4 w-4" />
                <span>
                  {String(mins).padStart(2, '0')}:{secs}
                </span>
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-600">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-4">
            {/* Main Question Area */}
            <div className="lg:col-span-3 space-y-4">
              {q ? (
                <div className="rounded-2xl border border-[#EBF1EF] bg-white p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
                  <div className="flex items-center gap-2 mb-4">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#E7F6F4] text-xs font-bold text-[#1A9E8F]">
                      {currentIdx + 1}
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      {q.tipe === 'pg' ? 'Pilihan Ganda' : 'Esai'}
                    </span>
                  </div>

                  <p className="text-sm font-medium text-slate-900 leading-relaxed whitespace-pre-line">
                    {q.teks}
                  </p>

                  {/* Options */}
                  <div className="mt-6">
                    {q.tipe === 'pg' && q.opsi ? (
                      <div className="space-y-2.5">
                        {q.opsi.map((o) => {
                          const selected = answers[q.id] === o.key
                          return (
                            <button
                              type="button"
                              key={o.key}
                              onClick={() => updateAnswer(q.id, o.key)}
                              className={`flex w-full items-center gap-3.5 rounded-xl border p-3.5 text-left text-xs font-medium transition-all ${
                                selected
                                  ? 'border-[#1A9E8F] bg-[#E7F6F4]/50 text-[#1A9E8F] font-semibold'
                                  : 'border-[#E6ECEA] bg-white text-slate-700 hover:border-slate-300'
                              }`}
                            >
                              <span
                                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                  selected
                                    ? 'bg-[#1A9E8F] text-white'
                                    : 'border border-[#D1DCD8] bg-[#F8FAFA] text-slate-500'
                                }`}
                              >
                                {o.key}
                              </span>
                              <span className="flex-1">{o.label}</span>
                            </button>
                          )
                        })}
                      </div>
                    ) : (
                      <Textarea
                        rows={5}
                        placeholder="Tuliskan jawaban esai Anda secara lengkap..."
                        value={answers[q.id] ?? ''}
                        onChange={(e) => updateAnswer(q.id, e.target.value)}
                        className="rounded-xl border-[#E6ECEA] text-xs placeholder:text-slate-400 focus:border-[#1A9E8F]"
                      />
                    )}
                  </div>

                  {/* Action Navigation Buttons */}
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#F1F5F4]">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentIdx === 0}
                      onClick={() => setCurrentIdx((i) => i - 1)}
                      className="rounded-xl border-[#E2ECEA] text-xs font-semibold"
                    >
                      Sebelumnya
                    </Button>

                    <div className="flex items-center gap-2">
                      {currentIdx < questions.length - 1 ? (
                        <Button
                          size="sm"
                          onClick={() => setCurrentIdx((i) => i + 1)}
                          className="rounded-xl bg-[#1A9E8F] text-xs font-semibold hover:bg-[#158477]"
                        >
                          Berikutnya
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          onClick={() => submitQuiz(false)}
                          disabled={submitting}
                          className="rounded-xl bg-emerald-600 text-xs font-semibold hover:bg-emerald-700 text-white"
                        >
                          {submitting ? 'Mengirim...' : 'Kumpulkan Kuis'}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-[#EBF1EF] bg-white p-8 text-center text-xs text-slate-400">
                  Kuis ini belum memiliki daftar pertanyaan.
                </div>
              )}
            </div>

            {/* Sidebar Number Palette */}
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#EBF1EF] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
                <h3 className="text-xs font-bold text-slate-900 mb-3">
                  Navigasi Soal
                </h3>
                <div className="grid grid-cols-5 gap-2">
                  {questions.map((item, idx) => {
                    const answered = Boolean(answers[item.id])
                    const isCurrent = idx === currentIdx
                    return (
                      <button
                        type="button"
                        key={item.id}
                        onClick={() => setCurrentIdx(idx)}
                        className={`flex h-8 w-full items-center justify-center rounded-lg text-xs font-bold transition-all ${
                          isCurrent
                            ? 'bg-[#1A9E8F] text-white shadow-sm'
                            : answered
                              ? 'bg-[#E7F6F4] text-[#1A9E8F]'
                              : 'border border-[#E6ECEA] bg-[#F8FAFA] text-slate-500 hover:bg-slate-100'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    )
                  })}
                </div>

                <div className="mt-4 pt-3 border-t border-[#F1F5F4] space-y-1.5 text-[11px] text-slate-500">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-[#1A9E8F]" />
                    <span>Sedang dikerjakan</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-[#E7F6F4]" />
                    <span>Sudah dijawab</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-[#F8FAFA] border border-[#E6ECEA]" />
                    <span>Belum dijawab</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </StudentEduLayout>
    )
  }

  // Quiz list view
  const filtered = quizzes.filter((q) => {
    const matchesSubject = filterSubject ? q.subject_id === filterSubject : true
    const matchesSearch = search
      ? q.judul.toLowerCase().includes(search.toLowerCase())
      : true
    return matchesSubject && matchesSearch
  })

  return (
    <StudentEduLayout searchQuery={search} onSearchChange={setSearch}>
      <div className="space-y-6">
        {/* Header section */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Kuis &amp; Ujian
            </h1>
            <p className="text-xs text-slate-500">
              Kerjakan kuis sesuai batas waktu yang ditentukan oleh bapak/ibu guru.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <select
                className="h-9 rounded-xl border border-[#E6ECEA] bg-white pl-8 pr-4 text-xs font-medium text-slate-700 shadow-sm focus:border-[#1A9E8F] focus:outline-none"
                value={filterSubject}
                onChange={(e) => setFilterSubject(e.target.value)}
              >
                <option value="">Semua Mata Pelajaran</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {resultMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{resultMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-600">
            {errorMsg}
          </div>
        )}

        {/* Quizzes List */}
        {isLoading ? (
          <div className="flex items-center justify-center rounded-2xl border border-[#EBF1EF] bg-white p-12 text-xs text-slate-400">
            Memuat daftar kuis...
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#EBF1EF] bg-white p-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E7F6F4] text-[#1A9E8F]">
              <HelpCircle className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-slate-800">
              Belum ada kuis tersedia
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Kuis atau ulangan harian yang dijadwalkan akan muncul di sini.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((q) => {
              const attemptsForQuiz = myAttempts.filter((a) => a.quiz_id === q.id)
              const finished = attemptsForQuiz.filter((a) => a.submitted_at)
              const hasActive = attemptsForQuiz.some((a) => !a.submitted_at)
              const now = new Date()
              const isOpen = now >= new Date(q.open_at) && now <= new Date(q.close_at)
              const canStart =
                isOpen && (hasActive || attemptsForQuiz.length < q.max_attempts)
              const subjectName = subjectMap.get(q.subject_id) || 'Mata Pelajaran'

              return (
                <div
                  key={q.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#EBF1EF] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)] transition-all hover:border-[#1A9E8F]/40"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Badge className="bg-[#E7F6F4] text-[11px] font-semibold text-[#1A9E8F] hover:bg-[#E7F6F4]">
                        {subjectName}
                      </Badge>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <Clock className="h-3 w-3" />
                        {q.duration_min} Menit
                      </span>
                    </div>

                    <h2 className="text-sm font-bold text-slate-900 line-clamp-2">
                      {q.judul}
                    </h2>

                    <div className="space-y-1 text-[11px] text-slate-500">
                      <p>
                        Percobaan:{' '}
                        <span className="font-semibold text-slate-700">
                          {attemptsForQuiz.length}/{q.max_attempts}
                        </span>
                      </p>
                      <p>
                        Jadwal Buka:{' '}
                        {new Date(q.open_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>

                    {finished.length > 0 && (
                      <div className="flex items-center gap-1.5 rounded-xl bg-[#F8FAFA] p-2 text-xs font-semibold text-emerald-600">
                        <Award className="h-3.5 w-3.5" />
                        <span>
                          Skor Terakhir: {finished[finished.length - 1].score ?? 0}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="mt-5 pt-3 border-t border-[#F1F5F4]">
                    {canStart ? (
                      <Button
                        size="sm"
                        onClick={() => startQuiz(q)}
                        className="w-full rounded-xl bg-[#1A9E8F] text-xs font-semibold hover:bg-[#158477]"
                      >
                        <Play className="h-3.5 w-3.5" />
                        {hasActive ? 'Lanjutkan Kuis' : 'Mulai Kerjakan'}
                      </Button>
                    ) : (
                      <div className="flex items-center justify-center rounded-xl bg-[#F8FAFA] py-2 text-xs font-medium text-slate-400">
                        {!isOpen ? 'Kuis Ditutup' : 'Batas Percobaan Habis'}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </StudentEduLayout>
  )
}
