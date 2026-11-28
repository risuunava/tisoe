import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  Filter,
  Upload,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { compressSubmissionFile } from '@/lib/drive'
import { useAuth } from '@/contexts/AuthContext'
import { StudentEduLayout } from '@/components/StudentEduLayout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FileUploader } from '@/components/ui/file-upload-1'
import type { Assignment, Subject, Submission } from '@/types/database'

export function MuridAssignmentsPage() {
  const { profile } = useAuth()
  const qc = useQueryClient()
  const [activeUploadId, setActiveUploadId] = useState<string | null>(null)
  const [uploadError, setUploadError] = useState('')
  const [filterSubject, setFilterSubject] = useState('')
  const [search, setSearch] = useState('')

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
      const { data, error } = await supabase.from('subjects').select('*').order('nama')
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
          // ignore non-json
        }
        throw new Error(detail)
      }
      if (data?.error) throw new Error(data.error)
      return data
    },
    onSuccess: () => {
      setActiveUploadId(null)
      qc.invalidateQueries({ queryKey: ['murid_submissions', profile?.id] })
    },
    onError: (err) => {
      setUploadError((err as Error).message)
    },
  })

  const subjectMap = new Map(subjects.map((s) => [s.id, s.nama]))
  const subMap = new Map(submissions.map((s) => [s.assignment_id, s]))

  const filtered = assignments.filter((a) => {
    const matchesSubject = filterSubject ? a.subject_id === filterSubject : true
    const matchesSearch = search
      ? a.judul.toLowerCase().includes(search.toLowerCase()) ||
        (a.instruksi && a.instruksi.toLowerCase().includes(search.toLowerCase()))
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
              Tugas Siswa
            </h1>
            <p className="text-xs text-slate-500">
              Kumpulkan tugas tepat waktu. Foto otomatis dikompresi agar hemat kuota.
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

        {uploadError && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-600">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>Gagal mengunggah tugas: {uploadError}</span>
          </div>
        )}

        {/* Assignments List */}
        {isLoading ? (
          <div className="flex items-center justify-center rounded-2xl border border-[#EBF1EF] bg-white p-12 text-xs text-slate-400">
            Memuat daftar tugas...
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#EBF1EF] bg-white p-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E7F6F4] text-[#1A9E8F]">
              <FileCheck2 className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-slate-800">
              Belum ada tugas
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Tugas yang diberikan oleh guru akan terdaftar di sini.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((a) => {
              const sub = subMap.get(a.id)
              const isUploaderOpen = activeUploadId === a.id
              const subjectName = subjectMap.get(a.subject_id) || 'Mata Pelajaran'
              const deadlineDate = new Date(a.deadline)
              const isLate = !sub && new Date() > deadlineDate

              return (
                <div
                  key={a.id}
                  className="rounded-2xl border border-[#EBF1EF] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)] transition-all hover:border-[#1A9E8F]/40"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="space-y-2 max-w-2xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className="bg-[#E7F6F4] text-[11px] font-semibold text-[#1A9E8F] hover:bg-[#E7F6F4]">
                          {subjectName}
                        </Badge>
                        {sub ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600">
                            <CheckCircle2 className="h-3 w-3" />
                            {sub.score !== null ? `Dinilai (${sub.score}/${a.max_score})` : 'Sudah Dikumpulkan'}
                          </span>
                        ) : isLate ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-red-600">
                            <Clock className="h-3 w-3" />
                            Lewat Tenggat
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                            <Clock className="h-3 w-3" />
                            Belum Dikumpulkan
                          </span>
                        )}
                      </div>

                      <h2 className="text-base font-bold text-slate-900">
                        {a.judul}
                      </h2>

                      {a.instruksi && (
                        <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed">
                          {a.instruksi}
                        </p>
                      )}

                      <div className="flex items-center gap-2 text-[11px] text-slate-400">
                        <Calendar className="h-3.5 w-3.5" />
                        <span>
                          Tenggat:{' '}
                          {deadlineDate.toLocaleDateString('id-ID', {
                            weekday: 'long',
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant={isUploaderOpen ? 'outline' : 'default'}
                        className={
                          isUploaderOpen
                            ? 'rounded-xl border-[#E2ECEA] text-xs font-semibold'
                            : 'rounded-xl bg-[#1A9E8F] text-xs font-semibold hover:bg-[#158477]'
                        }
                        onClick={() => setActiveUploadId(isUploaderOpen ? null : a.id)}
                      >
                        <Upload className="h-3.5 w-3.5" />
                        {isUploaderOpen ? 'Tutup Form' : sub ? 'Kirim Ulang' : 'Kumpulkan'}
                      </Button>
                    </div>
                  </div>

                  {/* Submission Info */}
                  {sub && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EBF1EF] bg-[#F8FAFA] p-3 text-xs">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        <span className="text-slate-600">
                          Terkumpul:{' '}
                          <span className="font-semibold text-slate-800">
                            {new Date(sub.submitted_at).toLocaleString('id-ID')}
                          </span>
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        {sub.web_view_link && (
                          <a
                            href={sub.web_view_link}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[#1A9E8F] hover:underline"
                          >
                            <ExternalLink className="h-3.5 w-3.5" /> Lihat File di Drive
                          </a>
                        )}
                      </div>

                      {sub.feedback && (
                        <div className="w-full pt-1 text-slate-500 border-t border-[#EBF1EF] mt-1">
                          <span className="font-semibold text-slate-700">Catatan Guru:</span>{' '}
                          {sub.feedback}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Uploader section */}
                  {isUploaderOpen && (
                    <div className="mt-4 pt-4 border-t border-[#F1F5F4]">
                      <FileUploader
                        title={`Kirim Pengumpulan: ${a.judul}`}
                        description="Pilih foto tugas atau file PDF dari perangkat Anda."
                        maxFiles={1}
                        maxSizeMB={10}
                        acceptedLabel="Foto (JPG, PNG) atau PDF · Maksimal 10 MB"
                        submitLabel={
                          uploadMutation.isPending
                            ? 'Mengunggah ke Drive...'
                            : 'Kirim Sekarang'
                        }
                        cancelLabel="Batal"
                        onCancel={() => setActiveUploadId(null)}
                        onSubmit={(files) => {
                          if (files[0]) {
                            uploadMutation.mutate({
                              assignmentId: a.id,
                              file: files[0],
                            })
                          }
                        }}
                      />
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
