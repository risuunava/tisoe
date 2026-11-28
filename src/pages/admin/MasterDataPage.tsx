import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BookOpen, Calendar, CheckCircle2, GraduationCap, Plus, Trash2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Layout } from '@/components/Layout'
import { StatCard } from '@/components/StatCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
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
      const targetYear =
        selectedYearId || years.find((y) => y.aktif)?.id || years[0]?.id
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

  const activeYear = years.find((y) => y.aktif)

  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h1 className="text-base font-bold text-foreground">Master Data Sekolah</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Kelola tahun ajaran, kelas/rombel, dan mata pelajaran sekolah.
          </p>
        </div>

        <section className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Tahun Ajaran Aktif"
            value={activeYear ? activeYear.nama : '-'}
            detail={activeYear ? `Semester ${activeYear.semester}` : 'Belum diset'}
            icon={Calendar}
            variant="blue"
          />
          <StatCard
            label="Total Kelas"
            value={classes.length}
            detail="Rombongan belajar"
            icon={GraduationCap}
            variant="amber"
          />
          <StatCard
            label="Mata Pelajaran"
            value={subjects.length}
            detail="Mapel terdaftar"
            icon={BookOpen}
            variant="green"
          />
        </section>

        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="py-3 px-4 border-b border-border">
              <CardTitle className="text-xs">Tahun Ajaran</CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              <form onSubmit={addYear.mutate} className="space-y-2">
                <Input
                  placeholder="Contoh: 2026/2027"
                  value={yearName}
                  onChange={(e) => setYearName(e.target.value)}
                  className="h-8 rounded-[3px] text-xs"
                  required
                />
                <div className="flex gap-2">
                  <select
                    className="h-8 flex-1 rounded-[3px] border border-input bg-white px-2.5 text-xs text-foreground focus:outline-none focus:border-black"
                    value={semester}
                    onChange={(e) => setSemester(Number(e.target.value) as 1 | 2)}
                  >
                    <option value={1}>Semester 1 (Ganjil)</option>
                    <option value={2}>Semester 2 (Genap)</option>
                  </select>
                  <Button type="submit" size="sm" disabled={addYear.isPending} className="h-8 rounded-[3px]">
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </form>
              <ul className="space-y-1.5 text-xs">
                {years.map((y) => (
                  <li
                    key={y.id}
                    className="flex items-center justify-between rounded-[3px] border border-border bg-white px-3 py-2"
                  >
                    <span className="font-medium text-foreground">
                      {y.nama} · Smt {y.semester}
                    </span>
                    {y.aktif ? (
                      <Badge variant="outline" className="gap-1 text-[10px] py-0 px-1.5 rounded-[2px] font-normal text-emerald-700 bg-emerald-50 border-emerald-200">
                        <CheckCircle2 className="h-3 w-3 text-emerald-500" /> Aktif
                      </Badge>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActiveYear.mutate(y.id)}
                        className="text-[11px] text-muted-foreground hover:text-foreground"
                      >
                        Aktifkan
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="py-3 px-4 border-b border-border">
              <CardTitle className="text-xs">Kelas / Rombel</CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              <form onSubmit={addClass.mutate} className="space-y-2">
                <select
                  className="h-8 w-full rounded-[3px] border border-input bg-white px-2.5 text-xs text-foreground focus:outline-none focus:border-black"
                  value={selectedYearId || years.find((y) => y.aktif)?.id || ''}
                  onChange={(e) => setSelectedYearId(e.target.value)}
                >
                  {years.length === 0 && (
                    <option value="">Belum ada tahun ajaran</option>
                  )}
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
                    className="h-8 rounded-[3px] text-xs"
                    required
                  />
                  <Button type="submit" size="sm" disabled={addClass.isPending} className="h-8 rounded-[3px]">
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </form>
              <ul className="max-h-64 space-y-1.5 overflow-y-auto text-xs">
                {classes.map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center justify-between rounded-[3px] border border-border bg-white px-3 py-2"
                  >
                    <span className="font-medium text-foreground">{c.nama}</span>
                    <button
                      type="button"
                      onClick={() => deleteClass.mutate(c.id)}
                      className="text-muted-foreground hover:text-destructive transition-colors"
                      title="Hapus kelas"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="py-3 px-4 border-b border-border">
              <CardTitle className="text-xs">Mata Pelajaran</CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              <form onSubmit={addSubject.mutate} className="flex gap-2">
                <Input
                  placeholder="Contoh: Matematika"
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  className="h-8 rounded-[3px] text-xs"
                  required
                />
                <Button type="submit" size="sm" disabled={addSubject.isPending} className="h-8 rounded-[3px]">
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </form>
              <ul className="max-h-64 space-y-1.5 overflow-y-auto text-xs">
                {subjects.map((s) => (
                  <li
                    key={s.id}
                    className="flex items-center justify-between rounded-[3px] border border-border bg-white px-3 py-2"
                  >
                    <span className="font-medium text-foreground">{s.nama}</span>
                    <button
                      type="button"
                      onClick={() => deleteSubject.mutate(s.id)}
                      className="text-muted-foreground hover:text-destructive transition-colors"
                      title="Hapus mapel"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  )
}
