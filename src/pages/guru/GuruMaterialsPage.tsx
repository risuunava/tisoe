import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, Plus, Trash2 } from 'lucide-react'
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
  Material,
  Subject,
  TeachingAssignment,
} from '@/types/database'

export function GuruMaterialsPage() {
  const { profile } = useAuth()
  const qc = useQueryClient()
  const [judul, setJudul] = useState('')
  const [isi, setIsi] = useState('')
  const [youtubeUrl, setYoutubeUrl] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [selectedClasses, setSelectedClasses] = useState<string[]>([])
  const [status, setStatus] = useState<'published' | 'draft'>('published')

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

  const { data: materials = [] } = useQuery({
    queryKey: ['guru_materials', profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('materials')
        .select('*')
        .eq('teacher_id', profile!.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as Material[]
    },
    enabled: Boolean(profile),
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

  const createMaterial = useMutation({
    mutationFn: async (e: FormEvent) => {
      e.preventDefault()
      if (selectedClasses.length === 0) {
        throw new Error('Pilih minimal 1 kelas tujuan.')
      }

      const { data: mat, error } = await supabase
        .from('materials')
        .insert({
          judul: judul.trim(),
          isi: isi.trim() || null,
          youtube_url: youtubeUrl.trim() || null,
          subject_id: subjectId,
          teacher_id: profile!.id,
          status,
        })
        .select()
        .single()

      if (error) throw error

      const targets = selectedClasses.map((cid) => ({
        material_id: mat.id,
        class_id: cid,
      }))
      const { error: targetErr } = await supabase
        .from('material_targets')
        .insert(targets)
      if (targetErr) throw targetErr
    },
    onSuccess: () => {
      setJudul('')
      setIsi('')
      setYoutubeUrl('')
      setSelectedClasses([])
      qc.invalidateQueries({ queryKey: ['guru_materials'] })
    },
  })

  const deleteMaterial = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('materials').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['guru_materials'] }),
  })

  const subjectMap = new Map(subjects.map((s) => [s.id, s.nama]))

  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Materi Pembelajaran</h1>
          <p className="text-sm text-muted-foreground">
            Buat materi sekali lalu publikasikan ke satu atau banyak kelas.
          </p>
        </div>

        <Card className="rounded-2xl border-0 shadow-primary dark:bg-muted">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Buat Materi Baru</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={createMaterial.mutate} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-sm font-medium">Judul Materi</label>
                  <Input
                    placeholder="Contoh: Persamaan Linear Satu Variabel"
                    value={judul}
                    onChange={(e) => setJudul(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-sm font-medium">Mata Pelajaran</label>
                  <select
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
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
                <label className="block text-sm font-medium">Ringkasan / Isi Materi</label>
                <Textarea
                  rows={3}
                  placeholder="Tulis penjelasan singkat atau instruksi belajar..."
                  value={isi}
                  onChange={(e) => setIsi(e.target.value)}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-sm font-medium">
                    Tautan YouTube (opsional)
                  </label>
                  <Input
                    placeholder="https://youtube.com/watch?v=..."
                    value={youtubeUrl}
                    onChange={(e) => setYoutubeUrl(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-sm font-medium">Status</label>
                  <select
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as 'published' | 'draft')
                    }
                  >
                    <option value="published">Langsung Terbitkan</option>
                    <option value="draft">Simpan sebagai Draft</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block text-sm font-medium">
                  Publikasikan ke Kelas:
                </span>
                <div className="flex flex-wrap gap-2">
                  {availableClasses.map((c) => {
                    const checked = selectedClasses.includes(c.id)
                    return (
                      <Button
                        type="button"
                        key={c.id}
                        size="sm"
                        variant={checked ? 'default' : 'outline'}
                        onClick={() => toggleClass(c.id)}
                      >
                        {c.nama}
                      </Button>
                    )
                  })}
                </div>
              </div>

              {createMaterial.error && (
                <p className="text-xs text-destructive">
                  {(createMaterial.error as Error).message}
                </p>
              )}

              <Button type="submit" disabled={createMaterial.isPending}>
                <Plus className="h-4 w-4" />
                {createMaterial.isPending ? 'Menyimpan...' : 'Simpan Materi'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-3">
          <h2 className="font-semibold">Daftar Materi Anda ({materials.length})</h2>
          {materials.map((m) => (
            <Card key={m.id} className="rounded-2xl border-0 shadow-primary dark:bg-muted">
              <CardContent className="flex items-start justify-between gap-3 p-5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">
                      {subjectMap.get(m.subject_id) ?? 'Mapel'}
                    </Badge>
                    <span className="text-xs uppercase text-muted-foreground">
                      {m.status}
                    </span>
                  </div>
                  <h3 className="font-semibold">{m.judul}</h3>
                  {m.isi && <p className="text-sm text-muted-foreground">{m.isi}</p>}
                  {m.youtube_url && (
                    <a
                      href={m.youtube_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-sidebar-primary hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Tonton Video YouTube
                    </a>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => deleteMaterial.mutate(m.id)}
                  className="text-muted-foreground hover:text-destructive"
                  title="Hapus materi"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </Layout>
  )
}
