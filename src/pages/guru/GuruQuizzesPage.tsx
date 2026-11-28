import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, Plus, Trash2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { Layout } from '@/components/Layout'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import type {
  ClassItem,
  Profile,
  Question,
  Quiz,
  QuizAnswer,
  QuizAttempt,
  Subject,
  TeachingAssignment,
} from '@/types/database'

export function GuruQuizzesPage() {
  const { profile } = useAuth()
  const qc = useQueryClient()

  // Form buat kuis
  const [judul, setJudul] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [durationMin, setDurationMin] = useState(30)
  const [openAt, setOpenAt] = useState('')
  const [closeAt, setCloseAt] = useState('')
  const [shuffle, setShuffle] = useState(true)
  const [maxAttempts, setMaxAttempts] = useState(1)
  const [selectedClasses, setSelectedClasses] = useState<string[]>([])

  // Panel kelola soal & hasil
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null)
  const [panelTab, setPanelTab] = useState<'soal' | 'hasil'>('soal')

  // Form tambah soal
  const [qType, setQType] = useState<'pg' | 'esai'>('pg')
  const [qText, setQText] = useState('')
  const [qPoints, setQPoints] = useState(10)
  const [optA, setOptA] = useState('')
  const [optB, setOptB] = useState('')
  const [optC, setOptC] = useState('')
  const [optD, setOptD] = useState('')
  const [correctKey, setCorrectKey] = useState('A')

  // Penilaian esai per attempt
  const [activeAttemptId, setActiveAttemptId] = useState<string | null>(null)
  const [essayScores, setEssayScores] = useState<Record<string, string>>({})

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
      const { data, error } = await supabase.from('classes').select('*').order('nama')
      if (error) throw error
      return data as ClassItem[]
    },
  })

  const { data: subjects = [] } = useQuery({
    queryKey: ['subjects'],
    queryFn: async () => {
      const { data, error } = await supabase.from('subjects').select('*').order('nama')
      if (error) throw error
      return data as Subject[]
    },
  })

  const { data: quizzes = [] } = useQuery({
    queryKey: ['guru_quizzes', profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('quizzes')
        .select('*')
        .eq('teacher_id', profile!.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as Quiz[]
    },
    enabled: Boolean(profile),
  })

  const { data: questions = [] } = useQuery({
    queryKey: ['quiz_questions', activeQuizId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('questions')
        .select('*')
        .eq('quiz_id', activeQuizId!)
        .order('urutan')
      if (error) throw error
      return data as Question[]
    },
    enabled: Boolean(activeQuizId),
  })

  const { data: attempts = [] } = useQuery({
    queryKey: ['quiz_attempts_guru', activeQuizId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('quiz_attempts')
        .select('*')
        .eq('quiz_id', activeQuizId!)
        .order('started_at', { ascending: false })
      if (error) throw error
      return data as QuizAttempt[]
    },
    enabled: Boolean(activeQuizId && panelTab === 'hasil'),
  })

  const { data: students = [] } = useQuery({
    queryKey: ['students_list'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'murid')
      if (error) throw error
      return data as Profile[]
    },
    enabled: Boolean(activeQuizId && panelTab === 'hasil'),
  })

  const { data: attemptAnswers = [] } = useQuery({
    queryKey: ['attempt_answers', activeAttemptId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('quiz_answers')
        .select('*')
        .eq('attempt_id', activeAttemptId!)
      if (error) throw error
      return data as QuizAnswer[]
    },
    enabled: Boolean(activeAttemptId),
  })

  const mySubjectIds = new Set(teachings.map((t) => t.subject_id))
  const myClassIds = new Set(teachings.map((t) => t.class_id))
  const availableSubjects =
    mySubjectIds.size > 0
      ? subjects.filter((s) => mySubjectIds.has(s.id))
      : subjects
  const availableClasses =
    myClassIds.size > 0 ? classes.filter((c) => myClassIds.has(c.id)) : classes

  function toggleClass(id: string) {
    setSelectedClasses((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const createQuiz = useMutation({
    mutationFn: async (e: FormEvent) => {
      e.preventDefault()
      if (selectedClasses.length === 0) throw new Error('Pilih minimal 1 kelas.')

      const { data: quiz, error } = await supabase
        .from('quizzes')
        .insert({
          judul: judul.trim(),
          subject_id: subjectId,
          teacher_id: profile!.id,
          duration_min: durationMin,
          open_at: new Date(openAt).toISOString(),
          close_at: new Date(closeAt).toISOString(),
          shuffle,
          max_attempts: maxAttempts,
        })
        .select()
        .single()
      if (error) throw error

      const { error: targetErr } = await supabase.from('quiz_targets').insert(
        selectedClasses.map((cid) => ({ quiz_id: quiz.id, class_id: cid }))
      )
      if (targetErr) throw targetErr
      return quiz as Quiz
    },
    onSuccess: (quiz) => {
      setJudul('')
      setOpenAt('')
      setCloseAt('')
      setSelectedClasses([])
      setActiveQuizId(quiz.id)
      setPanelTab('soal')
      qc.invalidateQueries({ queryKey: ['guru_quizzes'] })
    },
  })

  const addQuestion = useMutation({
    mutationFn: async (e: FormEvent) => {
      e.preventDefault()
      if (!activeQuizId) return

      const opsi =
        qType === 'pg'
          ? [
              { key: 'A', label: optA.trim() },
              { key: 'B', label: optB.trim() },
              { key: 'C', label: optC.trim() },
              { key: 'D', label: optD.trim() },
            ]
          : null

      const { data: q, error } = await supabase
        .from('questions')
        .insert({
          quiz_id: activeQuizId,
          tipe: qType,
          teks: qText.trim(),
          opsi,
          poin: qPoints,
          urutan: questions.length + 1,
        })
        .select()
        .single()
      if (error) throw error

      if (qType === 'pg') {
        const { error: keyErr } = await supabase
          .from('question_keys')
          .insert({ question_id: q.id, kunci: correctKey })
        if (keyErr) throw keyErr
      }
    },
    onSuccess: () => {
      setQText('')
      setOptA('')
      setOptB('')
      setOptC('')
      setOptD('')
      qc.invalidateQueries({ queryKey: ['quiz_questions', activeQuizId] })
    },
  })

  const deleteQuestion = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('questions').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ['quiz_questions', activeQuizId] }),
  })

  const saveEssayGrades = useMutation({
    mutationFn: async (attemptId: string) => {
      for (const ans of attemptAnswers) {
        if (essayScores[ans.question_id] !== undefined && essayScores[ans.question_id] !== '') {
          const val = Number(essayScores[ans.question_id])
          const { error: ansUpdErr } = await supabase
            .from('quiz_answers')
            .update({ skor: val })
            .eq('attempt_id', attemptId)
            .eq('question_id', ans.question_id)
          if (ansUpdErr) throw ansUpdErr
        }
      }
      const { data: freshAnswers, error: fetchErr } = await supabase
        .from('quiz_answers')
        .select('skor')
        .eq('attempt_id', attemptId)
      if (fetchErr) throw fetchErr

      const total = (freshAnswers || []).reduce(
        (sum, r) => sum + Number(r.skor ?? 0),
        0
      )
      const { error: attUpdErr } = await supabase
        .from('quiz_attempts')
        .update({ score: total })
        .eq('id', attemptId)
      if (attUpdErr) throw attUpdErr
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['quiz_attempts_guru', activeQuizId] })
      qc.invalidateQueries({ queryKey: ['attempt_answers', activeAttemptId] })
    },
  })

  const subjectMap = new Map(subjects.map((s) => [s.id, s.nama]))
  const studentMap = new Map(students.map((s) => [s.id, s]))
  const questionMap = new Map(questions.map((q) => [q.id, q]))

  return (
    <Layout>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Kuis &amp; Ujian</h1>
          <p className="text-sm text-slate-500">
            Pilihan ganda dinilai otomatis di server; esai dinilai manual.
          </p>
        </div>

        {/* Form Buat Kuis */}
        <Card>
          <form onSubmit={createQuiz.mutate} className="space-y-4">
            <h2 className="font-semibold text-slate-900">Buat Kuis Baru</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Judul Kuis"
                placeholder="Contoh: Kuis Bab 1"
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                required
              />
              <div className="space-y-1">
                <label className="block text-sm font-medium text-slate-700">
                  Mata Pelajaran
                </label>
                <select
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  required
                >
                  <option value="">Pilih Mata Pelajaran</option>
                  {availableSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <Input
                label="Durasi (menit)"
                type="number"
                min={1}
                value={durationMin}
                onChange={(e) => setDurationMin(Number(e.target.value))}
                required
              />
              <Input
                label="Maks. Percobaan"
                type="number"
                min={1}
                max={10}
                value={maxAttempts}
                onChange={(e) => setMaxAttempts(Number(e.target.value))}
                required
              />
              <Input
                label="Waktu Buka"
                type="datetime-local"
                value={openAt}
                onChange={(e) => setOpenAt(e.target.value)}
                required
              />
              <Input
                label="Waktu Tutup"
                type="datetime-local"
                value={closeAt}
                onChange={(e) => setCloseAt(e.target.value)}
                required
              />
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={shuffle}
                  onChange={(e) => setShuffle(e.target.checked)}
                />
                Acak urutan soal &amp; opsi
              </label>
            </div>

            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-slate-700">
                Kelas Tujuan:
              </span>
              <div className="flex flex-wrap gap-2">
                {availableClasses.map((c) => {
                  const checked = selectedClasses.includes(c.id)
                  return (
                    <button
                      type="button"
                      key={c.id}
                      onClick={() => toggleClass(c.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                        checked
                          ? 'border-brand-700 bg-brand-700 text-white'
                          : 'border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      {c.nama}
                    </button>
                  )
                })}
              </div>
            </div>

            {createQuiz.error && (
              <p className="text-xs text-red-600">
                {(createQuiz.error as Error).message}
              </p>
            )}
            <Button type="submit" disabled={createQuiz.isPending}>
              <Plus className="h-4 w-4" />
              {createQuiz.isPending ? 'Membuat...' : 'Buat Kuis & Tambah Soal'}
            </Button>
          </form>
        </Card>

        {/* Daftar Kuis */}
        <div className="space-y-3">
          <h2 className="font-semibold text-slate-900">
            Daftar Kuis Anda ({quizzes.length})
          </h2>
          {quizzes.map((q) => {
            const isSelected = activeQuizId === q.id
            return (
              <Card key={q.id} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="rounded bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
                      {subjectMap.get(q.subject_id) ?? 'Mapel'}
                    </span>
                    <h3 className="mt-1 font-semibold text-slate-900">{q.judul}</h3>
                    <p className="text-xs text-slate-500">
                      {q.duration_min} menit · Buka:{' '}
                      {new Date(q.open_at).toLocaleString('id-ID')} s/d{' '}
                      {new Date(q.close_at).toLocaleString('id-ID')}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant={isSelected && panelTab === 'soal' ? 'primary' : 'outline'}
                      size="sm"
                      onClick={() => {
                        setActiveQuizId(q.id)
                        setPanelTab('soal')
                      }}
                    >
                      Kelola Soal
                    </Button>
                    <Button
                      variant={isSelected && panelTab === 'hasil' ? 'primary' : 'outline'}
                      size="sm"
                      onClick={() => {
                        setActiveQuizId(q.id)
                        setPanelTab('hasil')
                        setActiveAttemptId(null)
                      }}
                    >
                      Hasil &amp; Esai
                    </Button>
                  </div>
                </div>

                {isSelected && panelTab === 'soal' && (
                  <div className="space-y-4 border-t border-slate-100 pt-4">
                    <form onSubmit={addQuestion.mutate} className="space-y-3 rounded-lg bg-slate-50 p-3">
                      <div className="flex flex-wrap gap-3">
                        <select
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                          value={qType}
                          onChange={(e) => setQType(e.target.value as 'pg' | 'esai')}
                        >
                          <option value="pg">Pilihan Ganda</option>
                          <option value="esai">Esai</option>
                        </select>
                        <Input
                          type="number"
                          min={1}
                          className="w-28"
                          value={qPoints}
                          onChange={(e) => setQPoints(Number(e.target.value))}
                          placeholder="Poin"
                        />
                      </div>

                      <textarea
                        rows={2}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        placeholder="Tulis pertanyaan..."
                        value={qText}
                        onChange={(e) => setQText(e.target.value)}
                        required
                      />

                      {qType === 'pg' && (
                        <div className="grid gap-2 sm:grid-cols-2">
                          <Input placeholder="Opsi A" value={optA} onChange={(e) => setOptA(e.target.value)} required />
                          <Input placeholder="Opsi B" value={optB} onChange={(e) => setOptB(e.target.value)} required />
                          <Input placeholder="Opsi C" value={optC} onChange={(e) => setOptC(e.target.value)} required />
                          <Input placeholder="Opsi D" value={optD} onChange={(e) => setOptD(e.target.value)} required />
                          <div className="sm:col-span-2">
                            <label className="mr-2 text-xs font-medium text-slate-700">
                              Kunci Jawaban:
                            </label>
                            <select
                              className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-sm"
                              value={correctKey}
                              onChange={(e) => setCorrectKey(e.target.value)}
                            >
                              <option value="A">A</option>
                              <option value="B">B</option>
                              <option value="C">C</option>
                              <option value="D">D</option>
                            </select>
                          </div>
                        </div>
                      )}

                      <Button type="submit" size="sm" disabled={addQuestion.isPending}>
                        <Plus className="h-4 w-4" /> Tambah Soal
                      </Button>
                    </form>

                    <div className="space-y-2">
                      {questions.map((item, idx) => (
                        <div
                          key={item.id}
                          className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 p-3 text-sm"
                        >
                          <div>
                            <p className="font-medium text-slate-900">
                              {idx + 1}. [{item.tipe.toUpperCase()} · {item.poin} poin]{' '}
                              {item.teks}
                            </p>
                            {item.opsi && (
                              <ul className="mt-1 grid gap-1 text-xs text-slate-600 sm:grid-cols-2">
                                {item.opsi.map((o) => (
                                  <li key={o.key}>
                                    {o.key}. {o.label}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => deleteQuestion.mutate(item.id)}
                            className="text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {isSelected && panelTab === 'hasil' && (
                  <div className="space-y-3 border-t border-slate-100 pt-4">
                    {attempts.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Belum ada murid yang mengerjakan kuis ini.
                      </p>
                    ) : (
                      attempts.map((att) => {
                        const st = studentMap.get(att.student_id)
                        const isAttOpen = activeAttemptId === att.id
                        return (
                          <div
                            key={att.id}
                            className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="font-medium text-slate-900">
                                  {st?.no_absen ? `${st.no_absen}. ` : ''}
                                  {st?.nama ?? att.student_id}
                                </p>
                                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                                  <span className="inline-flex items-center gap-1 text-brand-700 font-medium">
                                    <CheckCircle2 className="h-3.5 w-3.5" /> Skor:{' '}
                                    {att.score ?? 0}
                                  </span>
                                  {att.violation_count > 0 && (
                                    <span className="inline-flex items-center gap-1 text-amber-700">
                                      <AlertTriangle className="h-3.5 w-3.5" /> Keluar
                                      layar: {att.violation_count}×
                                    </span>
                                  )}
                                </div>
                              </div>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  setActiveAttemptId(isAttOpen ? null : att.id)
                                }
                              >
                                {isAttOpen ? 'Tutup Detail' : 'Nilai Esai / Detail'}
                              </Button>
                            </div>

                            {isAttOpen && (
                              <div className="space-y-2 border-t border-slate-200 pt-2">
                                {attemptAnswers.map((ans) => {
                                  const qItem = questionMap.get(ans.question_id)
                                  return (
                                    <div
                                      key={ans.question_id}
                                      className="rounded bg-white p-2.5 text-xs"
                                    >
                                      <p className="font-medium text-slate-900">
                                        {qItem?.teks} ({qItem?.tipe.toUpperCase()} · maks{' '}
                                        {qItem?.poin} poin)
                                      </p>
                                      <p className="mt-1 text-slate-700">
                                        Jawaban: <strong>{ans.jawaban || '-'}</strong>
                                      </p>
                                      {qItem?.tipe === 'esai' ? (
                                        <div className="mt-1.5 flex items-center gap-2">
                                          <span>Skor esai:</span>
                                          <input
                                            type="number"
                                            min={0}
                                            max={qItem.poin}
                                            className="w-20 rounded border border-slate-300 px-2 py-1"
                                            value={
                                              essayScores[ans.question_id] ??
                                              ans.skor ??
                                              ''
                                            }
                                            onChange={(e) =>
                                              setEssayScores((prev) => ({
                                                ...prev,
                                                [ans.question_id]: e.target.value,
                                              }))
                                            }
                                          />
                                        </div>
                                      ) : (
                                        <p className="mt-1 text-slate-500">
                                          Skor PG: {ans.skor ?? 0}
                                        </p>
                                      )}
                                    </div>
                                  )
                                })}
                                <Button
                                  size="sm"
                                  onClick={() => saveEssayGrades.mutate(att.id)}
                                  disabled={saveEssayGrades.isPending}
                                >
                                  Simpan Nilai Esai &amp; Hitung Ulang
                                </Button>
                              </div>
                            )}
                          </div>
                        )
                      })
                    )}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      </div>
    </Layout>
  )
}
