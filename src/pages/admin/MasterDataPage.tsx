import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Plus, Trash2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Layout } from '@/components/Layout'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import type { AcademicYear, ClassItem, Subject } from '@/types/database'

export function MasterDataPage() {
  const qc = useQueryClient()
  const [yearName, setYearName] = useState('')
  const [semester, setSemester] = useState<1 | 2>(1)
  const [className, setClassName] = useState('')
  const [selectedYearId, setSelectedYearId] = useState('')
  const [subjectName, setSubjectName] = useState('')

  const { data: years = [] } = useQuery({
    queryKey: ['academic_years'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('academic_years')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as AcademicYear[]
    },
  })

  const { data: classes = [] } = useQuery({
    queryKey: ['classes'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('classes')
        .select('*')
        .order('nama')
      if (error) throw error
      return data as ClassItem[]
    },
  })

  const { data: subjects = [] } = useQuery({
    queryKey: ['subjects'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('subjects')
        .select('*')
        .order('nama')
      if (error) throw error
      return data as Subject[]
    },
  })

  const addYear = useMutation({
    mutationFn: async (e: FormEvent) => {
      e.preventDefault()
      const { error } = await supabase
        .from('academic_years')
        .insert({ nama: yearName.trim(), semester, aktif: years.length === 0 })
      if (error) throw error
    },
    onSuccess: () => {
      setYearName('')
      qc.invalidateQueries({ queryKey: ['academic_years'] })
    },
  })

  const setActiveYear = useMutation({
    mutationFn: async (id: string) => {
      await supabase.from('academic_years').update({ aktif: false }).neq('id', id)
      const { error } = await supabase
        .from('academic_years')
        .update({ aktif: true })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['academic_years'] }),
  })

  const addClass = useMutation({
    mutationFn: async (e: FormEvent) => {
      e.preventDefault()
      const targetYear = selectedYearId || years.find((y) => y.aktif)?.id || years[0]?.id
      if (!targetYear) throw new Error('Buat tahun ajaran terlebih dahulu.')
      const { error } = await supabase
        .from('classes')
        .insert({ nama: className.trim(), tahun_ajaran_id: targetYear })
      if (error) throw error
    },
    onSuccess: () => {
      setClassName('')
      qc.invalidateQueries({ queryKey: ['classes'] })
    },
  })

  const deleteClass = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('classes').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['classes'] }),
  })

  const addSubject = useMutation({
    mutationFn: async (e: FormEvent) => {
      e.preventDefault()
      const { error } = await supabase
        .from('subjects')
        .insert({ nama: subjectName.trim() })
      if (error) throw error
    },
    onSuccess: () => {
      setSubjectName('')
      qc.invalidateQueries({ queryKey: ['subjects'] })
    },
  })

  const deleteSubject = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('subjects').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['subjects'] }),
  })

  return (
    <Layout>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Master Data Sekolah</h1>
          <p className="text-sm text-slate-500">
            Kelola tahun ajaran, kelas/rombel, dan mata pelajaran.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {/* Tahun Ajaran */}
          <Card className="space-y-4">
            <h2 className="font-semibold text-slate-900">Tahun Ajaran</h2>
            <form onSubmit={addYear.mutate} className="space-y-2">
              <Input
                placeholder="Contoh: 2026/2027"
                value={yearName}
                onChange={(e) => setYearName(e.target.value)}
                required
              />
              <div className="flex gap-2">
                <select
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={semester}
                  onChange={(e) => setSemester(Number(e.target.value) as 1 | 2)}
                >
                  <option value={1}>Semester 1 (Ganjil)</option>
                  <option value={2}>Semester 2 (Genap)</option>
                </select>
                <Button type="submit" size="sm" disabled={addYear.isPending}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </form>
            <ul className="space-y-2 text-sm">
              {years.map((y) => (
                <li
                  key={y.id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
                >
                  <span>
                    {y.nama} · Smt {y.semester}
                  </span>
                  {y.aktif ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Aktif
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveYear.mutate(y.id)}
                      className="text-xs text-slate-500 hover:text-brand-700"
                    >
                      Aktifkan
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </Card>

          {/* Kelas / Rombel */}
          <Card className="space-y-4">
            <h2 className="font-semibold text-slate-900">Kelas / Rombel</h2>
            <form onSubmit={addClass.mutate} className="space-y-2">
              <select
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                value={selectedYearId || years.find((y) => y.aktif)?.id || ''}
                onChange={(e) => setSelectedYearId(e.target.value)}
              >
                {years.length === 0 && <option value="">Belum ada tahun ajaran</option>}
                {years.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.nama} (Smt {y.semester})
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                <Input
                  placeholder="Contoh: VII-A"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  required
                />
                <Button type="submit" size="sm" disabled={addClass.isPending}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </form>
            <ul className="max-h-64 space-y-1.5 overflow-y-auto text-sm">
              {classes.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
                >
                  <span>{c.nama}</span>
                  <button
                    type="button"
                    onClick={() => deleteClass.mutate(c.id)}
                    className="text-slate-400 hover:text-red-600"
                    title="Hapus kelas"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          </Card>

          {/* Mata Pelajaran */}
          <Card className="space-y-4">
            <h2 className="font-semibold text-slate-900">Mata Pelajaran</h2>
            <form onSubmit={addSubject.mutate} className="flex gap-2">
              <Input
                placeholder="Contoh: Matematika"
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                required
              />
              <Button type="submit" size="sm" disabled={addSubject.isPending}>
                <Plus className="h-4 w-4" />
              </Button>
            </form>
            <ul className="max-h-64 space-y-1.5 overflow-y-auto text-sm">
              {subjects.map((s) => (
                <li
                  key={s.id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
                >
                  <span>{s.nama}</span>
                  <button
                    type="button"
                    onClick={() => deleteSubject.mutate(s.id)}
                    className="text-slate-400 hover:text-red-600"
                    title="Hapus mapel"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </Layout>
  )
}
