import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import Papa from 'papaparse'
import { Download } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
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
import type {
  Assignment,
  ClassItem,
  Profile,
  Quiz,
  QuizAttempt,
  Subject,
  Submission,
} from '@/types/database'

export function GuruRekapPage() {
  const { profile } = useAuth()
  const [selectedClassId, setSelectedClassId] = useState('')
  const [selectedSubjectId, setSelectedSubjectId] = useState('')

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

  const { data: classMembers = [] } = useQuery({
    queryKey: ['class_members_rekap', selectedClassId],
    queryFn: async () => {
      let q = supabase.from('class_members').select('class_id, student_id')
      if (selectedClassId) q = q.eq('class_id', selectedClassId)
      const { data, error } = await q
      if (error) throw error
      return data as Array<{ class_id: string; student_id: string }>
    },
  })

  const { data: students = [] } = useQuery({
    queryKey: ['students_list'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'murid')
        .order('no_absen')
      if (error) throw error
      return data as Profile[]
    },
  })

  const { data: assignments = [] } = useQuery({
    queryKey: ['guru_assignments', profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('assignments')
        .select('*')
        .eq('teacher_id', profile!.id)
      if (error) throw error
      return data as Assignment[]
    },
    enabled: Boolean(profile),
  })

  const { data: submissions = [] } = useQuery({
    queryKey: ['all_submissions_rekap'],
    queryFn: async () => {
      const { data, error } = await supabase.from('submissions').select('*')
      if (error) throw error
      return data as Submission[]
    },
  })

  const { data: quizzes = [] } = useQuery({
    queryKey: ['guru_quizzes', profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('quizzes')
        .select('*')
        .eq('teacher_id', profile!.id)
      if (error) throw error
      return data as Quiz[]
    },
    enabled: Boolean(profile),
  })

  const { data: attempts = [] } = useQuery({
    queryKey: ['all_attempts_rekap'],
    queryFn: async () => {
      const { data, error } = await supabase.from('quiz_attempts').select('*')
      if (error) throw error
      return data as QuizAttempt[]
    },
  })

  const filteredAssignments = selectedSubjectId
    ? assignments.filter((a) => a.subject_id === selectedSubjectId)
    : assignments
  const filteredQuizzes = selectedSubjectId
    ? quizzes.filter((q) => q.subject_id === selectedSubjectId)
    : quizzes

  const memberIds = new Set(classMembers.map((m) => m.student_id))
  const visibleStudents = selectedClassId
    ? students.filter((s) => memberIds.has(s.id))
    : students

  function getSubmissionScore(assignmentId: string, studentId: string) {
    const s = submissions.find(
      (x) => x.assignment_id === assignmentId && x.student_id === studentId
    )
    return s?.score ?? '-'
  }

  function getBestQuizScore(quizId: string, studentId: string) {
    const list = attempts.filter(
      (a) => a.quiz_id === quizId && a.student_id === studentId && a.submitted_at
    )
    if (list.length === 0) return '-'
    return Math.max(...list.map((a) => Number(a.score ?? 0)))
  }

  function exportCsv() {
    const rows = visibleStudents.map((st) => {
      const row: Record<string, string | number> = {
        Absen: st.no_absen ?? '-',
        NISN: st.identifier,
        Nama: st.nama,
      }
      for (const a of filteredAssignments) {
        row[`Tugas: ${a.judul}`] = getSubmissionScore(a.id, st.id)
      }
      for (const q of filteredQuizzes) {
        row[`Kuis: ${q.judul}`] = getBestQuizScore(q.id, st.id)
      }
      return row
    })

    const csv = Papa.unparse(rows)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'rekap-nilai-tisoe.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Rekap Nilai</h1>
            <p className="text-sm text-muted-foreground">
              Gabungan nilai tugas dan kuis per kelas/mata pelajaran.
            </p>
          </div>
          <Button size="sm" onClick={exportCsv}>
            <Download className="h-4 w-4" /> Ekspor CSV
          </Button>
        </div>

        <Card className="rounded-2xl border-0 shadow-primary dark:bg-muted">
          <CardContent className="flex flex-wrap gap-3 p-4">
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
            >
              <option value="">Semua Kelas</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nama}
                </option>
              ))}
            </select>
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
            >
              <option value="">Semua Mapel</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama}
                </option>
              ))}
            </select>
          </CardContent>
        </Card>

        <Card className="overflow-x-auto rounded-2xl border-0 shadow-primary dark:bg-muted">
          <CardContent className="p-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Absen</TableHead>
                  <TableHead>Nama Murid</TableHead>
                  {filteredAssignments.map((a) => (
                    <TableHead key={a.id}>Tugas: {a.judul}</TableHead>
                  ))}
                  {filteredQuizzes.map((q) => (
                    <TableHead key={q.id}>Kuis: {q.judul}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleStudents.map((st) => (
                  <TableRow key={st.id}>
                    <TableCell>{st.no_absen ?? '-'}</TableCell>
                    <TableCell className="font-medium">{st.nama}</TableCell>
                    {filteredAssignments.map((a) => (
                      <TableCell key={a.id}>
                        {getSubmissionScore(a.id, st.id)}
                      </TableCell>
                    ))}
                    {filteredQuizzes.map((q) => (
                      <TableCell key={q.id}>
                        {getBestQuizScore(q.id, st.id)}
                      </TableCell>
                    ))}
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
