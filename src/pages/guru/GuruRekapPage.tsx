import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import Papa from 'papaparse'
import { Download } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { Layout } from '@/components/Layout'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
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
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Rekap Nilai</h1>
            <p className="text-sm text-slate-500">
              Gabungan nilai tugas dan kuis per kelas/mata pelajaran.
            </p>
          </div>
          <Button size="sm" onClick={exportCsv}>
            <Download className="h-4 w-4" /> Ekspor CSV
          </Button>
        </div>

        <Card className="flex flex-wrap gap-3">
          <select
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
        </Card>

        <Card className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="p-2">Absen</th>
                <th className="p-2">Nama Murid</th>
                {filteredAssignments.map((a) => (
                  <th key={a.id} className="p-2">
                    Tugas: {a.judul}
                  </th>
                ))}
                {filteredQuizzes.map((q) => (
                  <th key={q.id} className="p-2">
                    Kuis: {q.judul}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleStudents.map((st) => (
                <tr key={st.id} className="border-t border-slate-100">
                  <td className="p-2">{st.no_absen ?? '-'}</td>
                  <td className="p-2 font-medium text-slate-900">{st.nama}</td>
                  {filteredAssignments.map((a) => (
                    <td key={a.id} className="p-2">
                      {getSubmissionScore(a.id, st.id)}
                    </td>
                  ))}
                  {filteredQuizzes.map((q) => (
                    <td key={q.id} className="p-2">
                      {getBestQuizScore(q.id, st.id)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </Layout>
  )
}
