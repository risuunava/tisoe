import { useState, type ChangeEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, ExternalLink, Upload } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { compressSubmissionFile } from '@/lib/drive'
import { useAuth } from '@/contexts/AuthContext'
import { Layout } from '@/components/Layout'
import { Card } from '@/components/ui/Card'
import type { Assignment, Subject, Submission } from '@/types/database'

export function MuridAssignmentsPage() {
  const { profile } = useAuth()
  const qc = useQueryClient()
  const [uploadingId, setUploadingId] = useState<string | null>(null)
  const [uploadError, setUploadError] = useState('')

  const { data: assignments = [], isLoading } = useQuery({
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

  const { data: subjects = [] } = useQuery({
    queryKey: ['subjects'],
    queryFn: async () => {
      const { data, error } = await supabase.from('subjects').select('*')
      if (error) throw error
      return data as Subject[]
    },
  })

  const uploadMutation = useMutation({
    mutationFn: async ({
      assignmentId,
      file,
    }: {
      assignmentId: string
      file: File
    }) => {
      setUploadError('')
      setUploadingId(assignmentId)
      const readyFile = await compressSubmissionFile(file)
      const formData = new FormData()
      formData.append('assignmentId', assignmentId)
      formData.append('file', readyFile)

      const { data, error } = await supabase.functions.invoke('upload-submission', {
        body: formData,
      })
      if (error) {
        let detail = error.message
        try {
          const ctx = (error as { context?: Response }).context
          if (ctx) {
            const json = await ctx.json()
            if (json?.error) detail = json.error
          }
        } catch {
          // abaikan jika body bukan JSON
        }
        throw new Error(detail)
      }
      if (data?.error) throw new Error(data.error)
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['murid_submissions', profile?.id] })
    },
    onError: (err) => {
      setUploadError((err as Error).message)
    },
    onSettled: () => setUploadingId(null),
  })

  function handleFileChange(
    assignmentId: string,
    e: ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0]
    if (!file) return
    uploadMutation.mutate({ assignmentId, file })
    e.target.value = ''
  }

  const subjectMap = new Map(subjects.map((s) => [s.id, s.nama]))
  const subMap = new Map(submissions.map((s) => [s.assignment_id, s]))

  return (
    <Layout>
      <div className="space-y-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Daftar Tugas</h1>
          <p className="text-sm text-slate-500">
            Foto tugas otomatis dikompres sebelum dikirim agar hemat kuota.
          </p>
        </div>

        {uploadError && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            Gagal mengunggah: {uploadError}
          </div>
        )}

        {isLoading ? (
          <p className="text-sm text-slate-500">Memuat tugas...</p>
        ) : assignments.length === 0 ? (
          <Card>
            <p className="text-sm text-slate-500">Belum ada tugas untuk kelas Anda.</p>
          </Card>
        ) : (
          <div className="space-y-3">
            {assignments.map((a) => {
              const sub = subMap.get(a.id)
              const isUploading = uploadingId === a.id
              return (
                <Card key={a.id} className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <span className="inline-block rounded bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
                        {subjectMap.get(a.subject_id) ?? 'Mapel'}
                      </span>
                      <h2 className="font-semibold text-slate-900">{a.judul}</h2>
                      {a.instruksi && (
                        <p className="text-sm text-slate-600">{a.instruksi}</p>
                      )}
                      <p className="text-xs text-slate-500">
                        Tenggat: {new Date(a.deadline).toLocaleString('id-ID')}
                      </p>
                    </div>

                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-brand-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-brand-800">
                      <Upload className="h-4 w-4" />
                      {isUploading
                        ? 'Mengompres & Mengunggah...'
                        : sub
                          ? 'Unggah Ulang'
                          : 'Kumpulkan Tugas'}
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        className="hidden"
                        disabled={isUploading}
                        onChange={(e) => handleFileChange(a.id, e)}
                      />
                    </label>
                  </div>

                  {sub && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-brand-700" />
                        <span className="font-medium text-slate-700">
                          Status: <span className="uppercase">{sub.status}</span>
                        </span>
                        {sub.score !== null && (
                          <span className="rounded bg-brand-100 px-2 py-0.5 font-semibold text-brand-800">
                            Nilai: {sub.score}/{a.max_score}
                          </span>
                        )}
                      </div>
                      {sub.web_view_link && (
                        <a
                          href={sub.web_view_link}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> Lihat File
                        </a>
                      )}
                      {sub.feedback && (
                        <p className="w-full text-slate-600">
                          Catatan guru: {sub.feedback}
                        </p>
                      )}
                    </div>
                  )}
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </Layout>
  )
}
