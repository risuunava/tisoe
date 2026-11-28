import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BookOpen, ExternalLink, Filter, Video } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { StudentEduLayout } from '@/components/StudentEduLayout'
import { Badge } from '@/components/ui/badge'
import type { Material, Subject } from '@/types/database'

export function MuridMaterialsPage() {
  const [filterSubject, setFilterSubject] = useState('')
  const [search, setSearch] = useState('')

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

  const filtered = materials.filter((m) => {
    const matchesSubject = filterSubject ? m.subject_id === filterSubject : true
    const matchesSearch = search
      ? m.judul.toLowerCase().includes(search.toLowerCase()) ||
        (m.isi && m.isi.toLowerCase().includes(search.toLowerCase()))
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
              Materi Pembelajaran
            </h1>
            <p className="text-xs text-slate-500">
              Akses materi dan bahan ajar yang diberikan oleh bapak/ibu guru.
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

        {/* Content list */}
        {isLoading ? (
          <div className="flex items-center justify-center rounded-2xl border border-[#EBF1EF] bg-white p-12 text-xs text-slate-400">
            Memuat daftar materi...
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#EBF1EF] bg-white p-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E7F6F4] text-[#1A9E8F]">
              <BookOpen className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-slate-800">
              Belum ada materi pelajaran
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Materi yang dibagikan guru kelas Anda akan muncul di halaman ini.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((m) => {
              const subjectName = subjectMap.get(m.subject_id) || 'Mata Pelajaran'
              return (
                <div
                  key={m.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#EBF1EF] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)] transition-all hover:border-[#1A9E8F]/40"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Badge className="bg-[#E7F6F4] text-[11px] font-semibold text-[#1A9E8F] hover:bg-[#E7F6F4]">
                        {subjectName}
                      </Badge>
                      <span className="text-[11px] text-slate-400">
                        {new Date(m.created_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>

                    <h2 className="text-sm font-bold text-slate-900 line-clamp-2">
                      {m.judul}
                    </h2>

                    {m.isi && (
                      <p className="text-xs text-slate-600 line-clamp-4 whitespace-pre-line leading-relaxed">
                        {m.isi}
                      </p>
                    )}
                  </div>

                  {m.youtube_url && (
                    <div className="mt-4 pt-3 border-t border-[#F1F5F4]">
                      <a
                        href={m.youtube_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#F8FAFA] py-2 text-xs font-semibold text-[#1A9E8F] transition-colors hover:bg-[#E7F6F4]"
                      >
                        <Video className="h-4 w-4" />
                        Tonton Video Materi
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </StudentEduLayout>
  )
}
