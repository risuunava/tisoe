import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, Plus, Trash2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { Layout } from '@/components/Layout'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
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
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Materi Pembelajaran</h1>
          <p className="text-sm text-slate-500">
            Buat materi sekali lalu publikasikan ke satu atau banyak kelas.
          </p>
        </div>

        <Card>
          <form onSubmit={createMaterial.mutate} className="space-y-4">
            <h2 className="font-semibold text-slate-900">Buat Materi Baru</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Judul Materi"
                placeholder="Contoh: Persamaan Linear Satu Variabel"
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
                Ringkasan / Isi Materi
              </label>
              <textarea
                rows={3}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-600 focus:outline-none"
                placeholder="Tulis penjelasan singkat atau instruksi belajar..."
                value={isi}
                onChange={(e) => setIsi(e.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Tautan YouTube (opsional)"
                placeholder="https://youtube.com/watch?v=..."
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
              />
              <div className="space-y-1">
                <label className="block text-sm font-medium text-slate-700">
                  Status
                </label>
                <select
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
              <span className="block text-sm font-medium text-slate-700">
                Publikasikan ke Kelas:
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

            {createMaterial.error && (
              <p className="text-xs text-red-600">
                {(createMaterial.error as Error).message}
              </p>
            )}

            <Button type="submit" disabled={createMaterial.isPending}>
              <Plus className="h-4 w-4" />
              {createMaterial.isPending ? 'Menyimpan...' : 'Simpan Materi'}
            </Button>
          </form>
        </Card>

        <div className="space-y-3">
          <h2 className="font-semibold text-slate-900">
            Daftar Materi Anda ({materials.length})
          </h2>
          {materials.map((m) => (
            <Card key={m.id} className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
                    {subjectMap.get(m.subject_id) ?? 'Mapel'}
                  </span>
                  <span className="text-xs uppercase text-slate-400">
                    {m.status}
                  </span>
                </div>
                <h3 className="font-semibold text-slate-900">{m.judul}</h3>
                {m.isi && <p className="text-sm text-slate-600">{m.isi}</p>}
                {m.youtube_url && (
                  <a
                    href={m.youtube_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Tonton Video YouTube
                  </a>
                )}
              </div>
              <button
                type="button"
                onClick={() => deleteMaterial.mutate(m.id)}
                className="text-slate-400 hover:text-red-600"
                title="Hapus materi"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </Card>
          ))}
        </div>
      </div>
    </Layout>
  )
}
