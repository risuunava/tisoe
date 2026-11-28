import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, FolderPlus, Plus } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { Layout } from '@/components/Layout'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import type {
  Assignment,
  ClassItem,
  Profile,
  Subject,
  Submission,
  TeachingAssignment,
} from '@/types/database'

export function GuruAssignmentsPage() {
  const { profile } = useAuth()
  const qc = useQueryClient()
  const [judul, setJudul] = useState('')
  const [instruksi, setInstruksi] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [deadline, setDeadline] = useState('')
  const [maxScore, setMaxScore] = useState(100)
  const [selectedClasses, setSelectedClasses] = useState<string[]>([])
  const [activeAssignmentId, setActiveAssignmentId] = useState<string | null>(null)
  const [scores, setScores] = useState<Record<string, string>>({})
  const [feedbacks, setFeedbacks] = useState<Record<string, string>>({})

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

  const { data: assignments = [] } = useQuery({
    queryKey: ['guru_assignments', profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('assignments')
        .select('*')
        .eq('teacher_id', profile!.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as Assignment[]
    },
    enabled: Boolean(profile),
  })

  const { data: submissions = [] } = useQuery({
    queryKey: ['assignment_submissions', activeAssignmentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('submissions')
        .select('*')
        .eq('assignment_id', activeAssignmentId!)
      if (error) throw error
      return data as Submission[]
    },
    enabled: Boolean(activeAssignmentId),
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
    enabled: Boolean(activeAssignmentId),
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

  const createAssignment = useMutation({
    mutationFn: async (e: FormEvent) => {
      e.preventDefault()
      if (selectedClasses.length === 0) {
        throw new Error('Pilih minimal 1 kelas tujuan.')
      }

      const { data: created, error } = await supabase
        .from('assignments')
        .insert({
          judul: judul.trim(),
          instruksi: instruksi.trim() || null,
          subject_id: subjectId,
          teacher_id: profile!.id,
          deadline: new Date(deadline).toISOString(),
          max_score: maxScore,
        })
        .select()
        .single()

      if (error) throw error

      const targets = selectedClasses.map((cid) => ({
        assignment_id: created.id,
        class_id: cid,
      }))
      const { error: targetErr } = await supabase
        .from('assignment_targets')
        .insert(targets)
      if (targetErr) throw targetErr

      const firstClass = classes.find((c) => c.id === selectedClasses[0])?.nama
      // Buat folder di Drive guru (tidak menggagalkan pembuatan tugas jika Drive belum terhubung)
      await supabase.functions
        .invoke('create-assignment-folder', {
          body: { assignmentId: created.id, folderLabel: firstClass },
        })
        .catch(() => {})
    },
    onSuccess: () => {
      setJudul('')
      setInstruksi('')
      setDeadline('')
      setSelectedClasses([])
      qc.invalidateQueries({ queryKey: ['guru_assignments'] })
    },
  })

  const gradeSubmission = useMutation({
    mutationFn: async (sub: Submission) => {
      const scoreVal = Number(scores[sub.id] ?? sub.score ?? 0)
      const fbVal = feedbacks[sub.id] ?? sub.feedback ?? ''
      const { error } = await supabase
        .from('submissions')
        .update({
          score: scoreVal,
          feedback: fbVal,
          status: 'graded',
        })
        .eq('id', sub.id)
      if (error) throw error
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ['assignment_submissions', activeAssignmentId] }),
  })

  const subjectMap = new Map(subjects.map((s) => [s.id, s.nama]))
  const studentMap = new Map(students.map((s) => [s.id, s]))

  return (
    <Layout>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Tugas &amp; Penilaian</h1>
          <p className="text-sm text-slate-500">
            File tugas murid otomatis tersimpan di Google Drive Anda.
          </p>
        </div>

        <Card>
          <form onSubmit={createAssignment.mutate} className="space-y-4">
            <h2 className="font-semibold text-slate-900">Buat Tugas Baru</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Judul Tugas"
                placeholder="Contoh: Latihan Bab 1"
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

            <div className="space-y-1">
              <label className="block text-sm font-medium text-slate-700">
                Instruksi Tugas
              </label>
              <textarea
                rows={2}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-600 focus:outline-none"
                placeholder="Foto halaman buku tulis atau unggah PDF..."
                value={instruksi}
                onChange={(e) => setInstruksi(e.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Tenggat Pengumpulan"
                type="datetime-local"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                required
              />
              <Input
                label="Skor Maksimal"
                type="number"
                min={1}
                max={1000}
                value={maxScore}
                onChange={(e) => setMaxScore(Number(e.target.value))}
                required
              />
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
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                        checked
                          ? 'border-brand-700 bg-brand-700 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {c.nama}
                    </button>
                  )
                })}
              </div>
            </div>

            {createAssignment.error && (
              <p className="text-xs text-red-600">
                {(createAssignment.error as Error).message}
              </p>
            )}

            <Button type="submit" disabled={createAssignment.isPending}>
              <Plus className="h-4 w-4" />
              {createAssignment.isPending ? 'Membuat Tugas...' : 'Publikasikan Tugas'}
            </Button>
          </form>
        </Card>

        <div className="space-y-3">
          <h2 className="font-semibold text-slate-900">
            Daftar Tugas ({assignments.length})
          </h2>
          {assignments.map((a) => {
            const isOpen = activeAssignmentId === a.id
            return (
              <Card key={a.id} className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
                        {subjectMap.get(a.subject_id) ?? 'Mapel'}
                      </span>
                      {a.drive_folder_id ? (
                        <span className="inline-flex items-center gap-1 text-xs text-brand-700">
                          <FolderPlus className="h-3.5 w-3.5" /> Folder Drive siap
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">
                          Folder Drive dibuat otomatis saat upload
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 font-semibold text-slate-900">{a.judul}</h3>
                    <p className="text-xs text-slate-500">
                      Tenggat: {new Date(a.deadline).toLocaleString('id-ID')} · Skor maks{' '}
                      {a.max_score}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setActiveAssignmentId(isOpen ? null : a.id)
                    }
                  >
                    {isOpen ? 'Tutup Pengumpulan' : 'Lihat Pengumpulan'}
                  </Button>
                </div>

                {isOpen && (
                  <div className="border-t border-slate-100 pt-3">
                    {submissions.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Belum ada murid yang mengumpulkan tugas ini.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {submissions.map((sub) => {
                          const st = studentMap.get(sub.student_id)
                          return (
                            <div
                              key={sub.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm"
                            >
                              <div>
                                <p className="font-medium text-slate-900">
                                  {st?.no_absen ? `${st.no_absen}. ` : ''}
                                  {st?.nama ?? sub.student_id}
                                </p>
                                <p className="text-xs text-slate-500">
                                  Status:{' '}
                                  <span className="uppercase">{sub.status}</span> ·{' '}
                                  {new Date(sub.submitted_at).toLocaleString('id-ID')}
                                </p>
                                {sub.web_view_link && (
                                  <a
                                    href={sub.web_view_link}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" /> Buka File
                                    di Drive
                                  </a>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  type="number"
                                  min={0}
                                  max={a.max_score}
                                  placeholder="Nilai"
                                  className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm"
                                  value={scores[sub.id] ?? sub.score ?? ''}
                                  onChange={(e) =>
                                    setScores((prev) => ({
                                      ...prev,
                                      [sub.id]: e.target.value,
                                    }))
                                  }
                                />
                                <input
                                  type="text"
                                  placeholder="Umpan balik..."
                                  className="w-40 rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm"
                                  value={feedbacks[sub.id] ?? sub.feedback ?? ''}
                                  onChange={(e) =>
                                    setFeedbacks((prev) => ({
                                      ...prev,
                                      [sub.id]: e.target.value,
                                    }))
                                  }
                                />
                                <Button
                                  size="sm"
                                  onClick={() => gradeSubmission.mutate(sub)}
                                  disabled={gradeSubmission.isPending}
                                >
                                  Simpan Nilai
                                </Button>
                              </div>
                            </div>
                          )
                        })}
                      </div>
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
