import { useCallback, useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  ExternalLink,
  Play,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { compressSubmissionFile } from '@/lib/drive'
import { useAuth } from '@/contexts/AuthContext'
import { StudentEduLayout } from '@/components/StudentEduLayout'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { FileUploader } from '@/components/ui/file-upload-1'
import { Textarea } from '@/components/ui/textarea'
import { DecorativeWave } from '@/components/DecorativeWave'
import type {
  Assignment,
  Question,
  Quiz,
  QuizAttempt,
  Subject,
  Submission,
} from '@/types/database'

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export function MuridAssignmentsPage() {
  const { profile } = useAuth()
  const qc = useQueryClient()

  const [searchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const [activeTab, setActiveTab] = useState<'semua' | 'tugas' | 'kuis'>(
    tabParam === 'kuis' ? 'kuis' : tabParam === 'tugas' ? 'tugas' : 'semua'
  )
  const [filterSubject, setFilterSubject] = useState(searchParams.get('subject') ?? '')
  const [activeUploadId, setActiveUploadId] = useState<string | null>(null)
  const [uploadError, setUploadError] = useState('')

  // State Pengerjaan Kuis
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null)
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null)
  const [questions, setQuestions] = useState<Question[]>([])
  const [currentIdx, setCurrentIdx] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [violationCount, setViolationCount] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null)
  const [submittingQuiz, setSubmittingQuiz] = useState(false)
  const [quizErrorMsg, setQuizErrorMsg] = useState('')
  const [quizResultMsg, setQuizResultMsg] = useState('')

  const answersRef = useRef(answers)
  answersRef.current = answers
  const violationRef = useRef(violationCount)
  violationRef.current = violationCount
  const submittedRef = useRef(false)

  const { data: assignments = [], isLoading: loadingAssignments } = useQuery({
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

  const { data: quizzes = [], isLoading: loadingQuizzes } = useQuery({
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

  const uploadMutation = useMutation({
    mutationFn: async ({
      assignmentId,
      file,
    }: {
      assignmentId: string
      file: File
    }) => {
      setUploadError('')
      const readyFile = await compressSubmissionFile(file)
      const formData = new FormData()
      formData.append('assignmentId', assignmentId)
      formData.append('file', readyFile)

      const { data, error } = await supabase.functions.invoke('upload-submission', {
        body: formData,
      })
      if (error) {
        let detail = error.message
        try {
          const ctx = (error as { context?: Response }).context
          if (ctx) {
            const json = await ctx.json()
            if (json?.error) detail = json.error
          }
        } catch {
          // ignore non-json
        }
        throw new Error(detail)
      }
      if (data?.error) throw new Error(data.error)
      return data
    },
    onSuccess: () => {
      setActiveUploadId(null)
      qc.invalidateQueries({ queryKey: ['murid_submissions', profile?.id] })
    },
    onError: (err) => {
      setUploadError((err as Error).message)
    },
  })

  const submitQuiz = useCallback(
    async (isAuto = false) => {
      if (!attempt || submittedRef.current) return
      submittedRef.current = true
      setSubmittingQuiz(true)
      setQuizErrorMsg('')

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
          setQuizResultMsg(
            `${isAuto ? 'Waktu habis, jawaban otomatis tersimpan. ' : 'Kuis berhasil diselesaikan! '}Skor PG sementara: ${data.score}`
          )
          qc.invalidateQueries({ queryKey: ['murid_quiz_attempts'] })
          setSubmittingQuiz(false)
          return
        } catch (err) {
          lastErr = err as Error
          await new Promise((r) => setTimeout(r, 1500 * (retry + 1)))
        }
      }

      submittedRef.current = false
      setSubmittingQuiz(false)
      setQuizErrorMsg(
        `Gagal mengirim jawaban (${lastErr?.message}). Jawaban tetap tersimpan di perangkat, silakan klik tombol Kumpulkan lagi.`
      )
    },
    [attempt, qc]
  )

  async function startQuiz(quiz: Quiz) {
    setQuizErrorMsg('')
    setQuizResultMsg('')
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
      setQuizErrorMsg(msg)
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
  const subMap = new Map(submissions.map((s) => [s.assignment_id, s]))

  const filteredAssignments = assignments.filter((a) =>
    filterSubject ? a.subject_id === filterSubject : true
  )
  const filteredQuizzes = quizzes.filter((q) =>
    filterSubject ? q.subject_id === filterSubject : true
  )

  // Tampilan Pengerjaan Kuis
  if (activeQuiz && attempt) {
    const q = questions[currentIdx]
    const mins = secondsLeft !== null ? Math.floor(secondsLeft / 60) : 0
    const secs = secondsLeft !== null ? String(secondsLeft % 60).padStart(2, '0') : '00'

    return (
      <StudentEduLayout>
        <div className="space-y-4">
          <Card>
            <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-sm font-bold text-foreground">
                  {activeQuiz.judul}
                </h1>
                <p className="text-xs text-muted-foreground">
                  Soal {currentIdx + 1} dari {questions.length} · Jawaban tersimpan otomatis
                </p>
              </div>

              <div className="flex items-center gap-3">
                {violationCount > 0 && (
                  <Badge variant="destructive" className="rounded-[2px] font-normal gap-1">
                    <AlertTriangle className="h-3 w-3" />
                    Peringatan Keluar Layar: {violationCount}x
                  </Badge>
                )}
                <div className="inline-flex items-center gap-1.5 rounded-[2px] border border-border bg-muted/50 px-2.5 py-1 font-mono text-xs font-bold text-foreground">
                  <Clock className="h-3.5 w-3.5" />
                  <span>
                    {String(mins).padStart(2, '0')}:{secs}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {quizErrorMsg && (
            <div className="rounded-[3px] border border-red-200 bg-red-50 p-3 text-xs text-red-600">
              {quizErrorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
            <div className="lg:col-span-3 space-y-4">
              {q ? (
                <Card>
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-center gap-2 border-b border-border pb-3">
                      <Badge variant="default" className="rounded-[2px] text-[10px] py-0 px-1.5">
                        {currentIdx + 1}
                      </Badge>
                      <span className="text-xs font-semibold uppercase text-muted-foreground">
                        {q.tipe === 'pg' ? 'Pilihan Ganda' : 'Esai'}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm font-medium text-foreground leading-relaxed whitespace-pre-line">
                      {q.teks}
                    </p>

                    <div className="pt-2">
                      {q.tipe === 'pg' && q.opsi ? (
                        <div className="space-y-2">
                          {q.opsi.map((o) => {
                            const selected = answers[q.id] === o.key
                            return (
                              <button
                                type="button"
                                key={o.key}
                                onClick={() => updateAnswer(q.id, o.key)}
                                className={`flex w-full items-center gap-3 rounded-[3px] border p-2.5 text-left text-xs transition-colors ${
                                  selected
                                    ? 'border-black bg-muted/60 text-foreground font-semibold'
                                    : 'border-border bg-white text-muted-foreground hover:border-gray-400'
                                }`}
                              >
                                <span
                                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[2px] text-xs font-bold ${
                                    selected
                                      ? 'bg-black text-white'
                                      : 'border border-border bg-muted text-muted-foreground'
                                  }`}
                                >
                                  {o.key}
                                </span>
                                <span>{o.label}</span>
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
                          className="rounded-[3px] text-xs"
                        />
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t border-border">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={currentIdx === 0}
                        onClick={() => setCurrentIdx((i) => i - 1)}
                        className="rounded-[2px]"
                      >
                        Sebelumnya
                      </Button>

                      {currentIdx < questions.length - 1 ? (
                        <Button
                          size="sm"
                          onClick={() => setCurrentIdx((i) => i + 1)}
                          className="rounded-[2px]"
                        >
                          Berikutnya
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          onClick={() => submitQuiz(false)}
                          disabled={submittingQuiz}
                          className="rounded-[2px]"
                        >
                          {submittingQuiz ? 'Mengirim...' : 'Kumpulkan Kuis'}
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ) : null}
            </div>

            {/* Sidebar Palet Nomor Soal */}
            <div>
              <Card>
                <CardHeader className="py-3 px-4">
                  <CardTitle className="text-xs">Nomor Soal</CardTitle>
                </CardHeader>
                <CardContent className="p-4">
                  <div className="grid grid-cols-5 gap-1.5">
                    {questions.map((item, idx) => {
                      const answered = Boolean(answers[item.id])
                      const isCurrent = idx === currentIdx
                      return (
                        <button
                          type="button"
                          key={item.id}
                          onClick={() => setCurrentIdx(idx)}
                          className={`flex h-7 w-full items-center justify-center rounded-[2px] text-xs font-bold transition-all ${
                            isCurrent
                              ? 'bg-black text-white'
                              : answered
                                ? 'bg-muted text-foreground'
                                : 'border border-border bg-background text-muted-foreground hover:bg-muted'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </StudentEduLayout>
    )
  }

  return (
    <StudentEduLayout>
      <div className="space-y-6">
        <Card>
          <CardHeader className="py-4 px-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border">
            <div>
              <CardTitle>Tugas &amp; Kuis Siswa</CardTitle>
              <CardDescription className="mt-1">
                Daftar lengkap tugas mandiri serta kuis ulangan yang harus diselesaikan.
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                className="h-7 rounded-[2px] border border-input bg-background px-2 text-xs font-medium text-foreground focus:outline-none focus:border-black"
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

              <div className="flex rounded-[3px] border border-border p-0.5 bg-muted">
                <button
                  type="button"
                  onClick={() => setActiveTab('semua')}
                  className={`rounded-[2px] px-2.5 py-1 text-xs font-medium transition-colors ${
                    activeTab === 'semua'
                      ? 'bg-black text-white'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Semua
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('tugas')}
                  className={`rounded-[2px] px-2.5 py-1 text-xs font-medium transition-colors ${
                    activeTab === 'tugas'
                      ? 'bg-black text-white'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Tugas ({filteredAssignments.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('kuis')}
                  className={`rounded-[2px] px-2.5 py-1 text-xs font-medium transition-colors ${
                    activeTab === 'kuis'
                      ? 'bg-black text-white'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Kuis ({filteredQuizzes.length})
                </button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-5 space-y-6">
            {uploadError && (
              <div className="flex items-center gap-2 rounded-[3px] border border-red-200 bg-red-50 p-2.5 text-xs text-red-600">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>Gagal mengunggah: {uploadError}</span>
              </div>
            )}

            {quizResultMsg && (
              <div className="flex items-center gap-2 rounded-[3px] border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>{quizResultMsg}</span>
              </div>
            )}

            {/* SECTION: TUGAS */}
            {(activeTab === 'semua' || activeTab === 'tugas') && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Tugas Mandiri &amp; Proyek
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {filteredAssignments.length} Tugas
                  </span>
                </div>

                {loadingAssignments ? (
                  <div className="p-8 text-center text-xs text-muted-foreground">
                    Memuat daftar tugas...
                  </div>
                ) : filteredAssignments.length === 0 ? (
                  <div className="p-8 text-center text-xs text-muted-foreground">
                    Tidak ada tugas untuk mata pelajaran ini.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredAssignments.map((a) => {
                      const sub = subMap.get(a.id)
                      const isUploaderOpen = activeUploadId === a.id
                      const subName = subjectMap.get(a.subject_id) || 'Mata Pelajaran'
                      const deadline = new Date(a.deadline)
                      const isLate = !sub && new Date() > deadline

                      return (
                        <div
                          key={a.id}
                          className="relative overflow-hidden flex flex-col justify-between rounded-[3px] border border-border bg-white p-4 space-y-3 group hover:border-black transition-colors"
                        >
                          {/* Accent Wave Organik (Konsep 70:15:15) */}
                          <DecorativeWave
                            variant={sub ? (sub.score !== null ? 'green' : 'cyan') : isLate ? 'red' : 'amber'}
                            className="absolute -right-2 -bottom-2 w-28 h-20 opacity-65 group-hover:opacity-95 group-hover:scale-105 transition-all duration-300"
                          />

                          <div className="relative z-10 space-y-2.5">
                            {/* Baris Badge Mapel & Status Tugas */}
                            <div className="flex items-center justify-between gap-1.5">
                              <Badge variant="secondary" className="rounded-[2px] text-[10px] py-0 px-1.5 font-normal">
                                {subName}
                              </Badge>

                              {sub ? (
                                <Badge
                                  variant="outline"
                                  className="rounded-[2px] text-[10px] py-0 px-1.5 font-normal text-emerald-700 bg-emerald-50 border-emerald-200"
                                >
                                  <CheckCircle2 className="h-3 w-3 mr-1" />
                                  {sub.score !== null ? `Dinilai: ${sub.score}/${a.max_score}` : 'Terkumpul'}
                                </Badge>
                              ) : isLate ? (
                                <Badge
                                  variant="outline"
                                  className="rounded-[2px] text-[10px] py-0 px-1.5 font-normal text-red-600 bg-red-50 border-red-200"
                                >
                                  <Clock className="h-3 w-3 mr-1" />
                                  Lewat Tenggat
                                </Badge>
                              ) : (
                                <Badge
                                  variant="outline"
                                  className="rounded-[2px] text-[10px] py-0 px-1.5 font-normal text-amber-700 bg-amber-50 border-amber-200"
                                >
                                  <Clock className="h-3 w-3 mr-1" />
                                  Belum Kumpul
                                </Badge>
                              )}
                            </div>

                            {/* Judul & Instruksi Tugas */}
                            <h2 className="text-xs sm:text-sm font-bold text-foreground line-clamp-2">
                              {a.judul}
                            </h2>

                            {a.instruksi && (
                              <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                                {a.instruksi}
                              </p>
                            )}

                            {/* Tenggat Waktu Pengumpulan */}
                            <div className="space-y-0.5 text-xs text-muted-foreground pt-0.5">
                              <p className="flex items-center gap-1 text-[11px]">
                                <Clock className="h-3 w-3 shrink-0" />
                                <span>
                                  Tenggat:{' '}
                                  {deadline.toLocaleDateString('id-ID', {
                                    day: 'numeric',
                                    month: 'short',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </p>
                            </div>

                            {/* Kotak Nilai & Umpan Balik Guru */}
                            {sub && (
                              <div className="space-y-1.5 pt-1">
                                {sub.score !== null ? (
                                  <div className="rounded-[2px] bg-emerald-50/90 border border-emerald-200 p-2 text-xs text-foreground">
                                    <div className="flex items-center justify-between font-semibold text-emerald-800">
                                      <span className="flex items-center gap-1.5">
                                        <Award className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                                        <span>Nilai Guru:</span>
                                      </span>
                                      <span className="text-xs font-bold text-emerald-900 bg-white px-2 py-0.5 rounded-[2px] border border-emerald-200">
                                        {sub.score} / {a.max_score}
                                      </span>
                                    </div>

                                    {/* Umpan Balik Guru */}
                                    {sub.feedback ? (
                                      <div className="mt-1.5 pt-1.5 border-t border-emerald-200/70 text-[11px] text-emerald-950">
                                        <span className="font-semibold block text-emerald-900">Umpan Balik Guru:</span>
                                        <p className="mt-0.5 whitespace-pre-line leading-relaxed italic text-emerald-900">
                                          &ldquo;{sub.feedback}&rdquo;
                                        </p>
                                      </div>
                                    ) : (
                                      <p className="mt-1 text-[10px] text-emerald-700 italic">
                                        (Belum ada catatan umpan balik)
                                      </p>
                                    )}
                                  </div>
                                ) : (
                                  <div className="rounded-[2px] bg-muted/60 border border-border p-2 text-xs space-y-1">
                                    <div className="flex items-center justify-between text-muted-foreground">
                                      <span className="flex items-center gap-1.5 font-medium text-foreground">
                                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                                        <span>Status:</span>
                                      </span>
                                      <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-[2px] border border-emerald-200">
                                        Menunggu Penilaian
                                      </span>
                                    </div>

                                    {sub.feedback && (
                                      <div className="mt-1 pt-1 border-t border-border text-[11px] text-foreground">
                                        <span className="font-semibold text-muted-foreground block">Catatan Guru:</span>
                                        <p className="mt-0.5 italic text-muted-foreground leading-relaxed">
                                          &ldquo;{sub.feedback}&rdquo;
                                        </p>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {/* Link file tugas yang dikirim */}
                                {sub.web_view_link && (
                                  <div className="pt-0.5">
                                    <a
                                      href={sub.web_view_link}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:underline"
                                    >
                                      <ExternalLink className="h-3 w-3" />
                                      <span>Lihat File Terkumpul di Drive</span>
                                    </a>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Tombol Aksi di Bawah Card */}
                          <div className="relative z-10 pt-2 border-t border-border">
                            {isUploaderOpen ? (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setActiveUploadId(null)}
                                className="w-full rounded-[2px] text-xs"
                              >
                                Tutup Pengunggah
                              </Button>
                            ) : (
                              <Button
                                variant={sub ? 'outline' : 'default'}
                                size="sm"
                                onClick={() => setActiveUploadId(a.id)}
                                className="w-full rounded-[2px] text-xs"
                              >
                                {sub ? 'Kirim Ulang Tugas' : 'Kumpulkan Tugas'}
                              </Button>
                            )}
                          </div>

                          {/* Form Uploader jika dibuka */}
                          {isUploaderOpen && (
                            <div className="relative z-10 pt-2 border-t border-border">
                              <FileUploader
                                title={`Kirim: ${a.judul}`}
                                description="Pilih foto tugas atau PDF dari perangkat Anda."
                                maxFiles={1}
                                maxSizeMB={10}
                                acceptedLabel="Foto (JPG, PNG) atau PDF · Maks 10 MB"
                                submitLabel={uploadMutation.isPending ? 'Mengunggah...' : 'Kirim Sekarang'}
                                cancelLabel="Batal"
                                onCancel={() => setActiveUploadId(null)}
                                onSubmit={(files) => {
                                  if (files[0]) {
                                    uploadMutation.mutate({
                                      assignmentId: a.id,
                                      file: files[0],
                                    })
                                  }
                                }}
                              />
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {/* SECTION: KUIS */}
            {(activeTab === 'semua' || activeTab === 'kuis') && (
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Kuis &amp; Ujian Online
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {filteredQuizzes.length} Kuis
                  </span>
                </div>

                {loadingQuizzes ? (
                  <div className="p-8 text-center text-xs text-muted-foreground">
                    Memuat daftar kuis...
                  </div>
                ) : filteredQuizzes.length === 0 ? (
                  <div className="p-8 text-center text-xs text-muted-foreground">
                    Tidak ada kuis untuk mata pelajaran ini.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredQuizzes.map((q) => {
                      const attemptsForQuiz = myAttempts.filter((a) => a.quiz_id === q.id)
                      const finished = attemptsForQuiz.filter((a) => a.submitted_at)
                      const hasActive = attemptsForQuiz.some((a) => !a.submitted_at)
                      const now = new Date()
                      const isOpen = now >= new Date(q.open_at) && now <= new Date(q.close_at)
                      const canStart =
                        isOpen && (hasActive || attemptsForQuiz.length < q.max_attempts)
                      const subName = subjectMap.get(q.subject_id) || 'Kuis'

                      return (
                        <div
                          key={q.id}
                          className="relative overflow-hidden flex flex-col justify-between rounded-[3px] border border-border bg-white p-4 space-y-3 group hover:border-black transition-colors"
                        >
                          {/* Accent Wave Organik Ungu/Indigo untuk Kuis */}
                          <DecorativeWave
                            variant="purple"
                            className="absolute -right-2 -bottom-2 w-28 h-20 opacity-65 group-hover:opacity-95 group-hover:scale-105 transition-all duration-300"
                          />

                          <div className="relative z-10 space-y-2">
                            <div className="flex items-center justify-between">
                              <Badge variant="default" className="rounded-[2px] text-[10px] py-0 px-1.5 font-normal">
                                {subName}
                              </Badge>
                              <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {q.duration_min} Menit
                              </span>
                            </div>

                            <h2 className="text-xs sm:text-sm font-bold text-foreground line-clamp-2">
                              {q.judul}
                            </h2>

                            <div className="space-y-0.5 text-xs text-muted-foreground pt-1">
                              <p>
                                Percobaan: {attemptsForQuiz.length}/{q.max_attempts}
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
                              <div className="rounded-[2px] bg-muted/60 border border-border p-2 text-xs font-semibold text-foreground flex items-center gap-1.5">
                                <Award className="h-3.5 w-3.5" />
                                <span>
                                  Skor Terakhir: {finished[finished.length - 1].score ?? 0}
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="pt-2 border-t border-border">
                            {canStart ? (
                              <Button
                                size="sm"
                                onClick={() => startQuiz(q)}
                                className="w-full rounded-[2px]"
                              >
                                <Play className="h-3 w-3 mr-1" />
                                <span>{hasActive ? 'Lanjutkan Kuis' : 'Mulai Kerjakan'}</span>
                              </Button>
                            ) : (
                              <div className="rounded-[2px] bg-muted py-1.5 text-center text-xs font-medium text-muted-foreground">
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
            )}
          </CardContent>
        </Card>
      </div>
    </StudentEduLayout>
  )
}
