import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Layout } from '@/components/Layout'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { ClassItem, Profile, Subject, TeachingAssignment } from '@/types/database'
import { cn } from '@/lib/utils'

export function PlottingPage() {
  const qc = useQueryClient()
  const [teacherId, setTeacherId] = useState('')
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([])
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([])

  const { data: teachers = [] } = useQuery({
    queryKey: ['teachers'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'guru')
        .order('nama')
      if (error) throw error
      return data as Profile[]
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

  const { data: plottings = [] } = useQuery({
    queryKey: ['teaching_assignments'],
    queryFn: async () => {
      const { data, error } = await supabase.from('teaching_assignments').select('*')
      if (error) throw error
      return data as TeachingAssignment[]
    },
  })

  const addPlotting = useMutation({
    mutationFn: async (e: FormEvent) => {
      e.preventDefault()
      if (!teacherId || selectedClassIds.length === 0 || selectedSubjectIds.length === 0) return

      const inserts = selectedClassIds.flatMap(classId =>
        selectedSubjectIds.map(subjectId => ({
          teacher_id: teacherId,
          class_id: classId,
          subject_id: subjectId,
        }))
      )

      const { error } = await supabase.from('teaching_assignments').insert(inserts)
      if (error) throw error
    },
    onSuccess: () => {
      setSelectedClassIds([])
      setSelectedSubjectIds([])
      qc.invalidateQueries({ queryKey: ['teaching_assignments'] })
    },
  })

  const deletePlotting = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('teaching_assignments').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['teaching_assignments'] }),
  })

  const teacherMap = new Map(teachers.map((t) => [t.id, t.nama]))
  const classMap = new Map(classes.map((c) => [c.id, c.nama]))
  const subjectMap = new Map(subjects.map((s) => [s.id, s.nama]))

  const selectedTeacher = teachers.find(t => t.id === teacherId)

  const toggleClass = (classId: string) => {
    setSelectedClassIds(prev =>
      prev.includes(classId) ? prev.filter(id => id !== classId) : [...prev, classId]
    )
  }

  const toggleSubject = (subjectId: string) => {
    setSelectedSubjectIds(prev =>
      prev.includes(subjectId) ? prev.filter(id => id !== subjectId) : [...prev, subjectId]
    )
  }

  const selectAllClasses = () => {
    setSelectedClassIds(prev => prev.length === classes.length ? [] : classes.map(c => c.id))
  }

  const selectAllSubjects = () => {
    setSelectedSubjectIds(prev => prev.length === subjects.length ? [] : subjects.map(s => s.id))
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h1 className="text-base font-bold text-foreground">Plotting Guru</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Pilih guru, lalu centang kelas dan mata pelajaran yang diampu. Semua kombinasi akan dibuat sekaligus.
          </p>
        </div>

        {/* Step 1: Pilih Guru */}
        <Card>
          <CardHeader className="py-3 px-4 border-b border-border">
            <CardTitle className="text-xs">1. Pilih Guru</CardTitle>
          </CardHeader>
          <CardContent className="p-4">
            <select
              className="h-8 rounded-[3px] border border-input bg-white px-2.5 text-xs text-foreground focus:outline-none focus:border-black"
              value={teacherId}
              onChange={(e) => {
                setTeacherId(e.target.value)
                setSelectedClassIds([])
                setSelectedSubjectIds([])
              }}
            >
              <option value="">-- Pilih Guru --</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nama}
                </option>
              ))}
            </select>
            {selectedTeacher && (
              <p className="mt-2 text-xs text-muted-foreground">
                Guru terpilih: <span className="font-medium text-foreground">{selectedTeacher.nama}</span>
              </p>
            )}
          </CardContent>
        </Card>

        {teacherId && (
          <>
            {/* Step 2: Pilih Kelas (Multi-select) */}
            <Card>
              <CardHeader className="py-3 px-4 flex flex-row items-center justify-between border-b border-border">
                <CardTitle className="text-xs">2. Pilih Kelas</CardTitle>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="rounded-[2px] text-[10px] py-0 px-1.5">
                    {selectedClassIds.length} dari {classes.length} dipilih
                  </Badge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={selectAllClasses}
                    className="h-7 text-xs rounded-[3px] px-2 text-muted-foreground hover:text-foreground"
                  >
                    {selectedClassIds.length === classes.length ? 'Batal Semua' : 'Pilih Semua'}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 max-h-60 overflow-y-auto">
                  {classes.map((c) => {
                    const checked = selectedClassIds.includes(c.id)
                    return (
                      <label
                        key={c.id}
                        className={cn(
                          'flex items-center gap-2 rounded-[3px] border p-2 text-xs transition-colors cursor-pointer',
                          checked
                            ? 'border-black bg-black text-white'
                            : 'border-border bg-white hover:border-black'
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleClass(c.id)}
                          className="h-3.5 w-3.5 shrink-0"
                        />
                        <span className="truncate">{c.nama}</span>
                      </label>
                    )
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Step 3: Pilih Mata Pelajaran (Multi-select) */}
            <Card>
              <CardHeader className="py-3 px-4 flex flex-row items-center justify-between border-b border-border">
                <CardTitle className="text-xs">3. Pilih Mata Pelajaran</CardTitle>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="rounded-[2px] text-[10px] py-0 px-1.5">
                    {selectedSubjectIds.length} dari {subjects.length} dipilih
                  </Badge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={selectAllSubjects}
                    className="h-7 text-xs rounded-[3px] px-2 text-muted-foreground hover:text-foreground"
                  >
                    {selectedSubjectIds.length === subjects.length ? 'Batal Semua' : 'Pilih Semua'}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 max-h-60 overflow-y-auto">
                  {subjects.map((s) => {
                    const checked = selectedSubjectIds.includes(s.id)
                    return (
                      <label
                        key={s.id}
                        className={cn(
                          'flex items-center gap-2 rounded-[3px] border p-2 text-xs transition-colors cursor-pointer',
                          checked
                            ? 'border-black bg-black text-white'
                            : 'border-border bg-white hover:border-black'
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSubject(s.id)}
                          className="h-3.5 w-3.5 shrink-0"
                        />
                        <span className="truncate">{s.nama}</span>
                      </label>
                    )
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Submit */}
            <Card>
              <CardContent className="p-4">
                <form onSubmit={addPlotting.mutate} className="flex gap-3">
                  <Button
                    type="submit"
                    size="sm"
                    disabled={addPlotting.isPending || selectedClassIds.length === 0 || selectedSubjectIds.length === 0}
                    className="h-8 rounded-[3px] bg-black text-white hover:bg-gray-800"
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    Buat {selectedClassIds.length * selectedSubjectIds.length} Plotting
                  </Button>
                  {selectedClassIds.length > 0 && selectedSubjectIds.length > 0 && (
                    <p className="mt-1 text-xs text-muted-foreground flex items-center">
                      Akan membuat plotting untuk <span className="font-medium">{selectedTeacher?.nama}</span>:
                      {selectedClassIds.length} kelas × {selectedSubjectIds.length} mapel ={' '}
                      <span className="font-semibold text-foreground">{selectedClassIds.length * selectedSubjectIds.length}</span> kombinasi
                    </p>
                  )}
                </form>
              </CardContent>
            </Card>
          </>
        )}

        {/* Daftar Plotting Existing */}
        <Card>
          <CardHeader className="py-3 px-4 border-b border-border">
            <CardTitle className="text-xs">Daftar Plotting</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-border hover:bg-transparent">
                  <TableHead className="text-xs">Guru</TableHead>
                  <TableHead className="text-xs">Kelas</TableHead>
                  <TableHead className="text-xs">Mata Pelajaran</TableHead>
                  <TableHead className="text-right text-xs">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {plottings.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="p-8 text-center text-xs text-muted-foreground">
                      Belum ada plotting guru dan kelas.
                    </TableCell>
                  </TableRow>
                ) : (
                  plottings.map((p) => (
                    <TableRow key={p.id} className="border-b border-border hover:bg-muted/30">
                      <TableCell className="text-xs font-semibold">{teacherMap.get(p.teacher_id) ?? '-'}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{classMap.get(p.class_id) ?? '-'}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{subjectMap.get(p.subject_id) ?? '-'}</TableCell>
                      <TableCell className="text-right text-xs">
                        <button
                          type="button"
                          onClick={() => deletePlotting.mutate(p.id)}
                          className="text-muted-foreground hover:text-destructive transition-colors"
                          title="Hapus plotting"
                        >
                          <Trash2 className="h-3.5 w-3.5 inline" />
                        </button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </Layout>
  )
}