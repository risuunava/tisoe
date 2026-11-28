import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { BookOpen, Clock, FileCheck2, Users } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { Layout } from '@/components/Layout'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import type {
  Assignment,
  ClassItem,
  Material,
  Subject,
  Submission,
} from '@/types/database'

export function MuridDashboardPage() {
  const { profile } = useAuth()
  const qc = useQueryClient()
  const [selectedClassId, setSelectedClassId] = useState('')

  const { data: allClasses = [] } = useQuery({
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

  const { data: myMemberships = [] } = useQuery({
    queryKey: ['my_class_members', profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('class_members')
        .select('class_id')
        .eq('student_id', profile!.id)
      if (error) throw error
      return data as Array<{ class_id: string }>
    },
    enabled: Boolean(profile),
  })

  const joinClass = useMutation({
    mutationFn: async (e: FormEvent) => {
      e.preventDefault()
      if (!selectedClassId || !profile) return
      // Ganti kelas jika sudah ada sebelumnya agar tetap 1 kelas aktif
      await supabase.from('class_members').delete().eq('student_id', profile.id)
      const { error } = await supabase.from('class_members').insert({
        class_id: selectedClassId,
        student_id: profile.id,
      })
      if (error) throw error
    },
    onSuccess: () => {
      setSelectedClassId('')
      qc.invalidateQueries({ queryKey: ['my_class_members'] })
      qc.invalidateQueries({ queryKey: ['murid_assignments'] })
      qc.invalidateQueries({ queryKey: ['murid_materials'] })
    },
  })

  const { data: assignments = [] } = useQuery({
    queryKey: ['murid_assignments'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('assignments')
        .select('*')
        .order('deadline', { ascending: true })
      if (error) throw error
      return data as Assignment[]
    },
  })

  const { data: submissions = [] } = useQuery({
    queryKey: ['murid_submissions', profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('submissions')
        .select('*')
        .eq('student_id', profile!.id)
      if (error) throw error
      return data as Submission[]
    },
    enabled: Boolean(profile),
  })

  const { data: materials = [] } = useQuery({
    queryKey: ['murid_materials'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('materials')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5)
      if (error) throw error
      return data as Material[]
    },
  })

  const { data: subjects = [] } = useQuery({
    queryKey: ['subjects'],
    queryFn: async () => {
      const { data, error } = await supabase.from('subjects').select('*')
      if (error) throw error
      return data as Subject[]
    },
  })

  const currentClass = allClasses.find((c) =>
    myMemberships.some((m) => m.class_id === c.id)
  )
  const submittedIds = new Set(submissions.map((s) => s.assignment_id))
  const pendingAssignments = assignments.filter((a) => !submittedIds.has(a.id))
  const subjectMap = new Map(subjects.map((s) => [s.id, s.nama]))

  return (
    <Layout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Halo, {profile?.nama}
            </h1>
            <p className="text-sm text-slate-500">
              {currentClass
                ? `Kelas saat ini: ${currentClass.nama}`
                : 'Pilih kelas Anda terlebih dahulu untuk melihat materi dan tugas.'}
            </p>
          </div>
        </div>

        {/* Pilih / Pindah Kelas */}
        <Card className={currentClass ? 'bg-slate-50' : 'border-brand-600/40 bg-brand-50/40'}>
          <form
            onSubmit={joinClass.mutate}
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2 text-sm font-medium text-slate-800">
              <Users className="h-4 w-4 text-brand-700" />
              {currentClass ? 'Ganti Kelas:' : 'Pilih Kelas Anda:'}
            </div>
            <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
              <select
                className="min-w-[180px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                required
              >
                <option value="">-- Pilih Kelas --</option>
                {allClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama}
                  </option>
                ))}
              </select>
              <Button type="submit" size="sm" disabled={joinClass.isPending}>
                {joinClass.isPending ? 'Menyimpan...' : 'Masuk Kelas'}
              </Button>
            </div>
          </form>
          {joinClass.error && (
            <p className="mt-2 text-xs text-red-600">
              {(joinClass.error as Error).message}
            </p>
          )}
        </Card>

        <div className="grid gap-3 sm:grid-cols-2">
          <Link to="/tugas">
            <Card className="flex items-center gap-3 transition-colors hover:border-brand-600">
              <FileCheck2 className="h-6 w-6 text-brand-700" />
              <div>
                <h2 className="font-semibold text-slate-900">
                  Tugas Belum Dikumpulkan ({pendingAssignments.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Klik untuk unggah foto/dokumen tugas.
                </p>
              </div>
            </Card>
          </Link>
          <Link to="/materi">
            <Card className="flex items-center gap-3 transition-colors hover:border-brand-600">
              <BookOpen className="h-6 w-6 text-brand-700" />
              <div>
                <h2 className="font-semibold text-slate-900">
                  Materi Terbaru ({materials.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Lihat semua materi pelajaran kelas Anda.
                </p>
              </div>
            </Card>
          </Link>
        </div>

        {pendingAssignments.length > 0 && (
          <Card className="space-y-3">
            <h2 className="font-semibold text-slate-900">
              Tugas Mendekati Tenggat
            </h2>
            <div className="space-y-2">
              {pendingAssignments.slice(0, 4).map((a) => (
                <Link
                  key={a.id}
                  to="/tugas"
                  className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-sm hover:border-brand-600"
                >
                  <div>
                    <p className="font-medium text-slate-900">{a.judul}</p>
                    <p className="text-xs text-slate-500">
                      {subjectMap.get(a.subject_id) ?? 'Mapel'}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs text-amber-700">
                    <Clock className="h-3.5 w-3.5" />
                    {new Date(a.deadline).toLocaleDateString('id-ID')}
                  </span>
                </Link>
              ))}
            </div>
          </Card>
        )}
      </div>
    </Layout>
  )
}
