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
            <h1 className="text-base font-bold text-foreground">Rekap Nilai</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Gabungan nilai tugas dan kuis per kelas/mata pelajaran.
            </p>
          </div>
          <Button size="sm" onClick={exportCsv} className="h-8 rounded-[3px] text-xs">
            <Download className="h-3.5 w-3.5 mr-1" /> Ekspor CSV
          </Button>
        </div>

        <Card>
          <CardContent className="flex flex-wrap gap-2.5 p-3">
            <select
              className="h-8 rounded-[3px] border border-input bg-white px-2.5 text-xs text-foreground focus:outline-none focus:border-black"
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
              className="h-8 rounded-[3px] border border-input bg-white px-2.5 text-xs text-foreground focus:outline-none focus:border-black"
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

        <Card className="overflow-x-auto">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-border bg-muted/40">
                  <TableHead className="w-16 text-xs font-semibold">Absen</TableHead>
                  <TableHead className="text-xs font-semibold">Nama Murid</TableHead>
                  {filteredAssignments.map((a) => (
                    <TableHead key={a.id} className="text-xs font-semibold">Tugas: {a.judul}</TableHead>
                  ))}
                  {filteredQuizzes.map((q) => (
                    <TableHead key={q.id} className="text-xs font-semibold">Kuis: {q.judul}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleStudents.map((st) => (
                  <TableRow key={st.id} className="border-b border-border text-xs hover:bg-muted/30">
                    <TableCell className="py-2.5">{st.no_absen ?? '-'}</TableCell>
                    <TableCell className="font-semibold text-foreground py-2.5">{st.nama}</TableCell>
                    {filteredAssignments.map((a) => (
                      <TableCell key={a.id} className="py-2.5 font-mono text-[11px]">
                        {getSubmissionScore(a.id, st.id)}
                      </TableCell>
                    ))}
                    {filteredQuizzes.map((q) => (
                      <TableCell key={q.id} className="py-2.5 font-mono text-[11px]">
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
