import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ExternalLink } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Layout } from '@/components/Layout'
import { Card } from '@/components/ui/Card'
import type { Material, Subject } from '@/types/database'

export function MuridMaterialsPage() {
  const [filterSubject, setFilterSubject] = useState('')

  const { data: materials = [], isLoading } = useQuery({
    queryKey: ['murid_materials'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('materials')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as Material[]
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

  const subjectMap = new Map(subjects.map((s) => [s.id, s.nama]))
  const filtered = filterSubject
    ? materials.filter((m) => m.subject_id === filterSubject)
    : materials

  return (
    <Layout>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Materi Pelajaran</h1>
            <p className="text-sm text-slate-500">
              Materi dari guru untuk kelas Anda.
            </p>
          </div>
          <select
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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

        {isLoading ? (
          <p className="text-sm text-slate-500">Memuat materi...</p>
        ) : filtered.length === 0 ? (
          <Card>
            <p className="text-sm text-slate-500">Belum ada materi tersedia.</p>
          </Card>
        ) : (
          <div className="space-y-3">
            {filtered.map((m) => (
              <Card key={m.id} className="space-y-2">
                <span className="inline-block rounded bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
                  {subjectMap.get(m.subject_id) ?? 'Mapel'}
                </span>
                <h2 className="font-semibold text-slate-900">{m.judul}</h2>
                {m.isi && (
                  <p className="whitespace-pre-line text-sm text-slate-600">
                    {m.isi}
                  </p>
                )}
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
              </Card>
            ))}
          </div>
        )}
      </div>
    </Layout>
  )
}
