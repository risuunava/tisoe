import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, FolderPlus, Plus, X } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { Layout } from '@/components/Layout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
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
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [filterSubjectId, setFilterSubjectId] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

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
      setIsFormOpen(false)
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

  const filteredAssignments = assignments.filter((a) => {
    const matchSubject = !filterSubjectId || a.subject_id === filterSubjectId
    const matchSearch =
      !searchQuery.trim() ||
      a.judul.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (a.instruksi && a.instruksi.toLowerCase().includes(searchQuery.toLowerCase()))
    return matchSubject && matchSearch
  })

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header Halaman dengan Tombol Aksi Utama */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-base font-bold text-foreground">Tugas &amp; Penilaian</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              File tugas murid otomatis tersimpan di Google Drive Anda.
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
                <span>Buat Tugas Baru</span>
              </>
            )}
          </Button>
        </div>

        {/* Card Form: Buat Tugas Baru (Hanya Muncul Jika isFormOpen Aktif) */}
        {isFormOpen && (
          <Card>
            <CardHeader className="py-3 px-4 border-b border-border">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xs font-semibold">Buat Tugas Baru</CardTitle>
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
            <form onSubmit={createAssignment.mutate} className="space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-foreground">Judul Tugas</label>
                  <Input
                    placeholder="Contoh: Latihan Bab 1"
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

              <div className="space-y-1">
                <label className="block text-xs font-medium text-foreground">Instruksi Tugas</label>
                <Textarea
                  rows={2}
                  placeholder="Foto halaman buku tulis atau unggah PDF..."
                  value={instruksi}
                  onChange={(e) => setInstruksi(e.target.value)}
                  className="rounded-[3px] text-xs"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-foreground">Tenggat Pengumpulan</label>
                  <Input
                    type="datetime-local"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="h-8 rounded-[3px] text-xs"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-foreground">Skor Maksimal</label>
                  <Input
                    type="number"
                    min={1}
                    max={1000}
                    value={maxScore}
                    onChange={(e) => setMaxScore(Number(e.target.value))}
                    className="h-8 rounded-[3px] text-xs"
                    required
                  />
                </div>
              </div>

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

              {createAssignment.error && (
                <p className="text-xs text-destructive">
                  {(createAssignment.error as Error).message}
                </p>
              )}

              <div className="pt-2 flex items-center gap-2">
                <Button type="submit" size="sm" disabled={createAssignment.isPending} className="h-8 rounded-[3px] text-xs font-semibold bg-black text-white hover:bg-gray-800">
                  <Plus className="h-3.5 w-3.5 mr-1" />
                  {createAssignment.isPending ? 'Membuat Tugas...' : 'Publikasikan Tugas'}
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

        {/* Daftar Tugas Guru */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Daftar Tugas ({filteredAssignments.length})
            </h2>

            {/* Quick Filter & Search Bar */}
            {assignments.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  placeholder="Cari tugas..."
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

          {assignments.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-xs text-muted-foreground space-y-3">
                <p>Belum ada tugas yang dibuat.</p>
                <Button
                  type="button"
                  onClick={() => setIsFormOpen(true)}
                  className="h-8 rounded-[3px] text-xs font-semibold bg-black text-white hover:bg-gray-800"
                >
                  <Plus className="h-3.5 w-3.5 mr-1" />
                  Buat Tugas Pertama Anda
                </Button>
              </CardContent>
            </Card>
          ) : filteredAssignments.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-xs text-muted-foreground">
                Tidak ada tugas yang sesuai dengan pencarian atau filter Anda.
              </CardContent>
            </Card>
          ) : (
            filteredAssignments.map((a) => {
            const isOpen = activeAssignmentId === a.id
            return (
              <Card key={a.id}>
                <CardContent className="space-y-3 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="rounded-[2px] font-normal text-[10px] py-0 px-1.5">
                          {subjectMap.get(a.subject_id) ?? 'Mapel'}
                        </Badge>
                        {a.drive_folder_id ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                            <FolderPlus className="h-3 w-3" /> Folder Drive siap
                          </span>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">
                            Folder Drive dibuat otomatis saat upload
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1 text-xs sm:text-sm font-bold text-foreground">{a.judul}</h3>
                      <p className="text-[11px] text-muted-foreground">
                        Tenggat: {new Date(a.deadline).toLocaleString('id-ID')} · Skor maks{' '}
                        {a.max_score}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setActiveAssignmentId(isOpen ? null : a.id)}
                      className="h-7 rounded-[3px] text-xs"
                    >
                      {isOpen ? 'Tutup Pengumpulan' : 'Lihat Pengumpulan'}
                    </Button>
                  </div>

                  {isOpen && (
                    <div className="border-t border-border pt-3">
                      {submissions.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          Belum ada murid yang mengumpulkan tugas ini.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {submissions.map((sub) => {
                            const st = studentMap.get(sub.student_id)
                            return (
                              <div
                                key={sub.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-[3px] border border-border bg-muted/30 p-2.5 text-xs"
                              >
                                <div>
                                  <p className="font-semibold text-foreground">
                                    {st?.no_absen ? `${st.no_absen}. ` : ''}
                                    {st?.nama ?? sub.student_id}
                                  </p>
                                  <p className="text-[11px] text-muted-foreground">
                                    Status:{' '}
                                    <span className="uppercase font-mono">{sub.status}</span> ·{' '}
                                    {new Date(sub.submitted_at).toLocaleString('id-ID')}
                                  </p>
                                  {sub.web_view_link && (
                                    <a
                                      href={sub.web_view_link}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-black hover:underline"
                                    >
                                      <ExternalLink className="h-3 w-3" /> Buka File di Drive
                                    </a>
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  <Input
                                    type="number"
                                    min={0}
                                    max={a.max_score}
                                    placeholder="Nilai"
                                    className="h-7 w-16 rounded-[3px] text-xs"
                                    value={scores[sub.id] ?? sub.score ?? ''}
                                    onChange={(e) =>
                                      setScores((prev) => ({
                                        ...prev,
                                        [sub.id]: e.target.value,
                                      }))
                                    }
                                  />
                                  <Input
                                    type="text"
                                    placeholder="Umpan balik..."
                                    className="h-7 w-36 rounded-[3px] text-xs"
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
                                    className="h-7 rounded-[3px] text-xs"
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
                </CardContent>
              </Card>
            )
          }))}
        </div>
      </div>
    </Layout>
  )
}
