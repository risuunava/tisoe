import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Layout } from '@/components/Layout'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { ClassItem, Profile, Subject, TeachingAssignment } from '@/types/database'

export function PlottingPage() {
  const qc = useQueryClient()
  const [teacherId, setTeacherId] = useState('')
  const [classId, setClassId] = useState('')
  const [subjectId, setSubjectId] = useState('')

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
      const { error } = await supabase.from('teaching_assignments').insert({
        teacher_id: teacherId,
        class_id: classId,
        subject_id: subjectId,
      })
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['teaching_assignments'] }),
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

  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Plotting Guru</h1>
          <p className="text-sm text-muted-foreground">
            Hubungkan guru dengan kelas dan mata pelajaran yang diampu.
          </p>
        </div>

        <Card className="rounded-2xl border-0 shadow-primary dark:bg-muted">
          <CardContent className="p-5">
            <form onSubmit={addPlotting.mutate} className="grid gap-3 sm:grid-cols-4">
              <select
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
                required
              >
                <option value="">Pilih Guru</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nama}
                  </option>
                ))}
              </select>

              <select
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                required
              >
                <option value="">Pilih Kelas</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama}
                  </option>
                ))}
              </select>

              <select
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                required
              >
                <option value="">Pilih Mapel</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama}
                  </option>
                ))}
              </select>

              <Button type="submit" disabled={addPlotting.isPending}>
                <Plus className="h-4 w-4" /> Tambah Plotting
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-0 shadow-primary dark:bg-muted">
          <CardContent className="p-5">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Guru</TableHead>
                  <TableHead>Kelas</TableHead>
                  <TableHead>Mata Pelajaran</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {plottings.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{teacherMap.get(p.teacher_id) ?? '-'}</TableCell>
                    <TableCell>{classMap.get(p.class_id) ?? '-'}</TableCell>
                    <TableCell>{subjectMap.get(p.subject_id) ?? '-'}</TableCell>
                    <TableCell className="text-right">
                      <button
                        type="button"
                        onClick={() => deletePlotting.mutate(p.id)}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </Layout>
  )
}
