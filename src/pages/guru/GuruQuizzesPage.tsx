import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, Plus, Trash2, X } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { Layout } from '@/components/Layout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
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

  const [judul, setJudul] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [durationMin, setDurationMin] = useState(30)
  const [openAt, setOpenAt] = useState('')
  const [closeAt, setCloseAt] = useState('')
  const [shuffle, setShuffle] = useState(true)
  const [maxAttempts, setMaxAttempts] = useState(1)
  const [selectedClasses, setSelectedClasses] = useState<string[]>([])
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [filterSubjectId, setFilterSubjectId] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

  const [activeQuizId, setActiveQuizId] = useState<string | null>(null)
  const [panelTab, setPanelTab] = useState<'soal' | 'hasil'>('soal')

  const [qType, setQType] = useState<'pg' | 'esai'>('pg')
  const [qText, setQText] = useState('')
  const [qPoints, setQPoints] = useState(10)
  const [optA, setOptA] = useState('')
  const [optB, setOptB] = useState('')
  const [optC, setOptC] = useState('')
  const [optD, setOptD] = useState('')
  const [correctKey, setCorrectKey] = useState('A')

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
      setIsFormOpen(false)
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
        if (
          essayScores[ans.question_id] !== undefined &&
          essayScores[ans.question_id] !== ''
        ) {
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

  const filteredQuizzes = quizzes.filter((q) => {
    const matchSubject = !filterSubjectId || q.subject_id === filterSubjectId
    const matchSearch =
      !searchQuery.trim() ||
      q.judul.toLowerCase().includes(searchQuery.toLowerCase())
    return matchSubject && matchSearch
  })

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header Halaman dengan Tombol Aksi Utama */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-base font-bold text-foreground">Kuis &amp; Ujian</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Pilihan ganda dinilai otomatis di server; esai dinilai manual.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => setIsFormOpen(!isFormOpen)}
            className="h-8 rounded-[3px] text-xs font-semibold bg-black text-white hover:bg-gray-800 shrink-0 self-start sm:self-auto"
          >
            {isFormOpen ? (
              <>
                <X className="h-3.5 w-3.5 mr-1.5" />
                <span>Tutup Formulir</span>
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                <span>Buat Kuis Baru</span>
              </>
            )}
          </Button>
        </div>

        {/* Card Form: Buat Kuis Baru (Hanya Muncul Jika isFormOpen Aktif) */}
        {isFormOpen && (
          <Card>
            <CardHeader className="py-3 px-4 border-b border-border">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xs font-semibold">Buat Kuis Baru</CardTitle>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsFormOpen(false)}
                  className="h-6 text-xs px-2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3 w-3 mr-1" />
                  <span>Tutup</span>
                </Button>
              </div>
            </CardHeader>
          <CardContent className="p-4">
            <form onSubmit={createQuiz.mutate} className="space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-foreground">Judul Kuis</label>
                  <Input
                    placeholder="Contoh: Kuis Bab 1"
                    value={judul}
                    onChange={(e) => setJudul(e.target.value)}
                    className="h-8 rounded-[3px] text-xs"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-foreground">Mata Pelajaran</label>
                  <select
                    className="h-8 w-full rounded-[3px] border border-input bg-white px-2.5 text-xs text-foreground focus:outline-none focus:border-black"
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
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-foreground">Durasi (menit)</label>
                  <Input
                    type="number"
                    min={1}
                    value={durationMin}
                    onChange={(e) => setDurationMin(Number(e.target.value))}
                    className="h-8 rounded-[3px] text-xs"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-foreground">Maks. Percobaan</label>
                  <Input
                    type="number"
                    min={1}
                    max={10}
                    value={maxAttempts}
                    onChange={(e) => setMaxAttempts(Number(e.target.value))}
                    className="h-8 rounded-[3px] text-xs"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-foreground">Waktu Buka</label>
                  <Input
                    type="datetime-local"
                    value={openAt}
                    onChange={(e) => setOpenAt(e.target.value)}
                    className="h-8 rounded-[3px] text-xs"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-foreground">Waktu Tutup</label>
                  <Input
                    type="datetime-local"
                    value={closeAt}
                    onChange={(e) => setCloseAt(e.target.value)}
                    className="h-8 rounded-[3px] text-xs"
                    required
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={shuffle}
                  onChange={(e) => setShuffle(e.target.checked)}
                  className="rounded-[2px]"
                />
                Acak urutan soal &amp; opsi
              </label>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-foreground">Kelas Tujuan:</span>
                <div className="flex flex-wrap gap-1.5">
                  {availableClasses.map((c) => {
                    const checked = selectedClasses.includes(c.id)
                    return (
                      <Button
                        type="button"
                        key={c.id}
                        size="sm"
                        variant={checked ? 'default' : 'outline'}
                        onClick={() => toggleClass(c.id)}
                        className="h-7 rounded-[2px] text-xs px-2.5"
                      >
                        {c.nama}
                      </Button>
                    )
                  })}
                </div>
              </div>

              {createQuiz.error && (
                <p className="text-xs text-destructive">
                  {(createQuiz.error as Error).message}
                </p>
              )}
              <div className="pt-2 flex items-center gap-2">
                <Button type="submit" size="sm" disabled={createQuiz.isPending} className="h-8 rounded-[3px] text-xs font-semibold bg-black text-white hover:bg-gray-800">
                  <Plus className="h-3.5 w-3.5 mr-1" />
                  {createQuiz.isPending ? 'Membuat...' : 'Buat Kuis & Tambah Soal'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsFormOpen(false)}
                  className="h-8 rounded-[3px] text-xs"
                >
                  Batal
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
        )}

        {/* Daftar Kuis Guru */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Daftar Kuis Anda ({filteredQuizzes.length})
            </h2>

            {/* Quick Filter & Search Bar */}
            {quizzes.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  placeholder="Cari kuis..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-7 w-40 sm:w-48 text-xs rounded-[3px]"
                />
                <select
                  className="h-7 rounded-[3px] border border-input bg-white px-2 text-xs text-foreground focus:outline-none focus:border-black"
                  value={filterSubjectId}
                  onChange={(e) => setFilterSubjectId(e.target.value)}
                >
                  <option value="">Semua Mapel</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {quizzes.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-xs text-muted-foreground space-y-3">
                <p>Belum ada kuis yang dibuat.</p>
                <Button
                  type="button"
                  onClick={() => setIsFormOpen(true)}
                  className="h-8 rounded-[3px] text-xs font-semibold bg-black text-white hover:bg-gray-800"
                >
                  <Plus className="h-3.5 w-3.5 mr-1" />
                  Buat Kuis Pertama Anda
                </Button>
              </CardContent>
            </Card>
          ) : filteredQuizzes.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-xs text-muted-foreground">
                Tidak ada kuis yang sesuai dengan pencarian atau filter Anda.
              </CardContent>
            </Card>
          ) : (
            filteredQuizzes.map((q) => {
            const isSelected = activeQuizId === q.id
            return (
              <Card key={q.id}>
                <CardContent className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <Badge variant="secondary" className="rounded-[2px] font-normal text-[10px] py-0 px-1.5">
                        {subjectMap.get(q.subject_id) ?? 'Mapel'}
                      </Badge>
                      <h3 className="mt-1 text-xs sm:text-sm font-bold text-foreground">{q.judul}</h3>
                      <p className="text-[11px] text-muted-foreground">
                        {q.duration_min} menit · Buka:{' '}
                        {new Date(q.open_at).toLocaleString('id-ID')} s/d{' '}
                        {new Date(q.close_at).toLocaleString('id-ID')}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant={isSelected && panelTab === 'soal' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => {
                          setActiveQuizId(q.id)
                          setPanelTab('soal')
                        }}
                        className="h-7 rounded-[3px] text-xs"
                      >
                        Kelola Soal
                      </Button>
                      <Button
                        variant={isSelected && panelTab === 'hasil' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => {
                          setActiveQuizId(q.id)
                          setPanelTab('hasil')
                          setActiveAttemptId(null)
                        }}
                        className="h-7 rounded-[3px] text-xs"
                      >
                        Hasil &amp; Esai
                      </Button>
                    </div>
                  </div>

                  {isSelected && panelTab === 'soal' && (
                    <div className="space-y-3 border-t border-border pt-3">
                      <form
                        onSubmit={addQuestion.mutate}
                        className="space-y-2.5 rounded-[3px] border border-border bg-muted/30 p-3"
                      >
                        <div className="flex flex-wrap gap-2">
                          <select
                            className="h-8 rounded-[3px] border border-input bg-white px-2 text-xs text-foreground focus:outline-none"
                            value={qType}
                            onChange={(e) => setQType(e.target.value as 'pg' | 'esai')}
                          >
                            <option value="pg">Pilihan Ganda</option>
                            <option value="esai">Esai</option>
                          </select>
                          <Input
                            type="number"
                            min={1}
                            className="h-8 w-24 rounded-[3px] text-xs"
                            value={qPoints}
                            onChange={(e) => setQPoints(Number(e.target.value))}
                            placeholder="Poin"
                          />
                        </div>

                        <Textarea
                          rows={2}
                          placeholder="Tulis pertanyaan..."
                          value={qText}
                          onChange={(e) => setQText(e.target.value)}
                          className="rounded-[3px] text-xs"
                          required
                        />

                        {qType === 'pg' && (
                          <div className="grid gap-2 sm:grid-cols-2">
                            <Input placeholder="Opsi A" value={optA} onChange={(e) => setOptA(e.target.value)} className="h-7 rounded-[3px] text-xs" required />
                            <Input placeholder="Opsi B" value={optB} onChange={(e) => setOptB(e.target.value)} className="h-7 rounded-[3px] text-xs" required />
                            <Input placeholder="Opsi C" value={optC} onChange={(e) => setOptC(e.target.value)} className="h-7 rounded-[3px] text-xs" required />
                            <Input placeholder="Opsi D" value={optD} onChange={(e) => setOptD(e.target.value)} className="h-7 rounded-[3px] text-xs" required />
                            <div className="sm:col-span-2 flex items-center gap-2">
                              <label className="text-xs font-medium text-foreground">
                                Kunci Jawaban:
                              </label>
                              <select
                                className="h-7 rounded-[3px] border border-input bg-white px-2 text-xs text-foreground focus:outline-none"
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

                        <Button type="submit" size="sm" disabled={addQuestion.isPending} className="h-7 rounded-[3px] text-xs">
                          <Plus className="h-3.5 w-3.5 mr-1" /> Tambah Soal
                        </Button>
                      </form>

                      <div className="space-y-1.5">
                        {questions.map((item, idx) => (
                          <div
                            key={item.id}
                            className="flex items-start justify-between gap-2 rounded-[3px] border border-border bg-white p-2.5 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-foreground">
                                {idx + 1}. [{item.tipe.toUpperCase()} · {item.poin} poin]{' '}
                                {item.teks}
                              </p>
                              {item.opsi && (
                                <ul className="mt-1 grid gap-1 text-[11px] text-muted-foreground sm:grid-cols-2">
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
                              className="text-muted-foreground hover:text-destructive"
                              title="Hapus soal"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {isSelected && panelTab === 'hasil' && (
                    <div className="space-y-3 border-t border-border pt-3">
                      {attempts.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          Belum ada murid yang mengerjakan kuis ini.
                        </p>
                      ) : (
                        attempts.map((att) => {
                          const st = studentMap.get(att.student_id)
                          const isAttOpen = activeAttemptId === att.id
                          return (
                            <div
                              key={att.id}
                              className="space-y-2 rounded-[3px] border border-border bg-white p-3 text-xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <p className="font-semibold text-foreground">
                                    {st?.no_absen ? `${st.no_absen}. ` : ''}
                                    {st?.nama ?? att.student_id}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-muted-foreground">
                                    <span className="inline-flex items-center gap-1 font-medium text-emerald-600">
                                      <CheckCircle2 className="h-3 w-3" /> Skor:{' '}
                                      {att.score ?? 0}
                                    </span>
                                    {att.violation_count > 0 && (
                                      <span className="inline-flex items-center gap-1 text-amber-600">
                                        <AlertTriangle className="h-3 w-3" /> Keluar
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
                                  className="h-7 rounded-[3px] text-xs"
                                >
                                  {isAttOpen ? 'Tutup Detail' : 'Nilai Esai / Detail'}
                                </Button>
                              </div>

                              {isAttOpen && (
                                <div className="space-y-2 border-t border-border pt-2">
                                  {attemptAnswers.map((ans) => {
                                    const qItem = questionMap.get(ans.question_id)
                                    return (
                                      <div
                                        key={ans.question_id}
                                        className="rounded-[3px] border border-border bg-muted/30 p-2 text-xs"
                                      >
                                        <p className="font-medium text-foreground">
                                          {qItem?.teks} ({qItem?.tipe.toUpperCase()} · maks{' '}
                                          {qItem?.poin} poin)
                                        </p>
                                        <p className="mt-0.5 text-muted-foreground">
                                          Jawaban:{' '}
                                          <strong className="text-foreground">
                                            {ans.jawaban || '-'}
                                          </strong>
                                        </p>
                                        {qItem?.tipe === 'esai' ? (
                                          <div className="mt-1.5 flex items-center gap-2">
                                            <span>Skor esai:</span>
                                            <Input
                                              type="number"
                                              min={0}
                                              max={qItem.poin}
                                              className="h-7 w-16 rounded-[3px] text-xs"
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
                                          <p className="mt-0.5 text-muted-foreground">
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
                                    className="h-7 rounded-[3px] text-xs"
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
                </CardContent>
              </Card>
            )
          }))}
        </div>
      </div>
    </Layout>
  )
}
