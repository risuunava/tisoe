import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import {
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  FolderCheck,
  Search,
  AlertCircle,
} from 'lucide-react'
import { FaGoogleDrive } from 'react-icons/fa'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { StudentEduLayout } from '@/components/StudentEduLayout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { SelfieCamera } from '@/components/SelfieCamera'
import { submitStudentAttendance } from '@/lib/attendance'
import type { Attendance, AttendanceRecord, Subject } from '@/types/database'

export function MuridAttendancePage() {
  const { profile } = useAuth()
  const qc = useQueryClient()

  const [activeCameraAttendanceId, setActiveCameraAttendanceId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchParams] = useSearchParams()
  const [filterSubjectId, setFilterSubjectId] = useState(searchParams.get('subject') ?? '')
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [activePreviewRecord, setActivePreviewRecord] = useState<AttendanceRecord | null>(null)

  // Query Kelas Murid saat ini
  const { data: myClass } = useQuery({
    queryKey: ['my_class', profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('class_members')
        .select('class_id')
        .eq('student_id', profile!.id)
        .maybeSingle()
      if (error) throw error
      return data
    },
    enabled: Boolean(profile),
  })

  // Query Daftar Mapel
  const { data: subjects = [] } = useQuery({
    queryKey: ['subjects'],
    queryFn: async () => {
      const { data, error } = await supabase.from('subjects').select('*').order('nama')
      if (error) throw error
      return data as Subject[]
    },
  })

  // Query Sesi Absensi yang ditujukan untuk kelas murid
  const { data: attendances = [], isLoading: loadingAttendances } = useQuery({
    queryKey: ['murid_attendances', myClass?.class_id],
    queryFn: async () => {
      if (!myClass?.class_id) return []

      const { data: targets, error: targetErr } = await supabase
        .from('attendance_targets')
        .select('attendance_id')
        .eq('class_id', myClass.class_id)

      if (targetErr) throw targetErr
      const attendanceIds = (targets || []).map((t) => t.attendance_id)
      if (attendanceIds.length === 0) return []

      const { data, error } = await supabase
        .from('attendances')
        .select('*')
        .in('id', attendanceIds)
        .order('tanggal', { ascending: false })

      if (error) throw error
      return data as Attendance[]
    },
    enabled: Boolean(myClass?.class_id),
  })

  // Query Rekap Kehadiran Murid Sendiri
  const { data: myRecords = [] } = useQuery({
    queryKey: ['my_attendance_records', profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('attendance_records')
        .select('*')
        .eq('student_id', profile!.id)

      if (error) throw error
      return data as AttendanceRecord[]
    },
    enabled: Boolean(profile),
  })

  // Mutation: Submit Absen Foto Selfie
  const submitAttendanceMutation = useMutation({
    mutationFn: async ({
      attendanceId,
      photoFile,
      jamTutup,
    }: {
      attendanceId: string
      photoFile: File
      jamTutup?: string
    }) => {
      setUploadError(null)
      return await submitStudentAttendance({
        attendanceId,
        photoFile,
        studentId: profile!.id,
        jamTutup,
      })
    },
    onSuccess: () => {
      setActiveCameraAttendanceId(null)
      qc.invalidateQueries({ queryKey: ['my_attendance_records', profile?.id] })
    },
    onError: (err) => {
      setActiveCameraAttendanceId(null)
      setUploadError((err as Error).message || 'Gagal mengirim absensi foto selfie.')
    },
  })

  const subjectMap = new Map(subjects.map((s) => [s.id, s.nama]))
  const recordMap = new Map(myRecords.map((r) => [r.attendance_id, r]))

  const filteredAttendances = attendances.filter((att) => {
    const matchSubject = !filterSubjectId || att.subject_id === filterSubjectId
    const matchSearch =
      !searchQuery.trim() ||
      att.judul.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (att.deskripsi && att.deskripsi.toLowerCase().includes(searchQuery.toLowerCase()))
    return matchSubject && matchSearch
  })

  function formatDisplayDate(dateStr: string) {
    try {
      const d = new Date(dateStr)
      return d.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    } catch {
      return dateStr
    }
  }

  function formatDisplayTime(dateIso: string) {
    try {
      const d = new Date(dateIso)
      return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
    } catch {
      return dateIso
    }
  }

  function getDriveImageUrls(rec?: AttendanceRecord | null) {
    if (!rec) return { thumbnail: '', previewUrl: '', driveLink: '', fileId: '' }
    let fileId = rec.drive_file_id || ''
    if (!fileId && rec.foto_url) {
      const match = rec.foto_url.match(/\/d\/([a-zA-Z0-9_-]+)/)
      if (match) fileId = match[1]
    }

    if (fileId) {
      return {
        thumbnail: `https://lh3.googleusercontent.com/d/${fileId}=s220`,
        previewUrl: `https://drive.google.com/file/d/${fileId}/preview`,
        driveLink: `https://drive.google.com/file/d/${fileId}/view`,
        fileId,
      }
    }

    return {
      thumbnail: rec.foto_url || '',
      previewUrl: rec.foto_url || '',
      driveLink: rec.foto_url || '',
      fileId: '',
    }
  }

  const activeSessionForCamera = attendances.find((a) => a.id === activeCameraAttendanceId)

  return (
    <StudentEduLayout>
      <div className="space-y-6">
        {/* Header Halaman */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-base font-bold text-foreground">Absensi &amp; Kehadiran</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Lakukan absensi mandiri dengan foto selfie langsung. Foto akan tersimpan di Google Drive guru.
            </p>
          </div>

          {/* Filter & Pencarian */}
          {attendances.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Cari absensi..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-8 w-44 sm:w-52 pl-8 text-xs rounded-[3px]"
                />
              </div>
              <select
                className="h-8 rounded-[3px] border border-input bg-white px-2.5 text-xs text-foreground focus:outline-none focus:border-black"
                value={filterSubjectId}
                onChange={(e) => setFilterSubjectId(e.target.value)}
              >
                <option value="">Semua Mapel</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {uploadError && (
          <div className="rounded-[3px] border border-red-200 bg-red-50 p-3 text-xs text-red-700 flex items-center justify-between">
            <span className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {uploadError}
            </span>
            <button
              type="button"
              onClick={() => setUploadError(null)}
              className="text-red-500 hover:text-red-800 text-xs font-semibold"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Daftar Sesi Absensi Murid */}
        {loadingAttendances ? (
          <Card>
            <CardContent className="p-8 text-center text-xs text-muted-foreground">
              Memuat sesi absensi...
            </CardContent>
          </Card>
        ) : attendances.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center text-xs text-muted-foreground space-y-2">
              <FolderCheck className="h-8 w-8 mx-auto text-muted-foreground/60" />
              <p className="font-semibold text-gray-700">Belum Ada Sesi Absensi</p>
              <p>Guru belum membuka sesi absensi untuk kelas Anda.</p>
            </CardContent>
          </Card>
        ) : filteredAttendances.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-xs text-muted-foreground">
              Tidak ada sesi absensi yang cocok dengan filter pencarian Anda.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredAttendances.map((att) => {
              const rec = recordMap.get(att.id)
              const hasAttended = Boolean(rec)
              const isClosed = att.status === 'closed'
              const now = new Date()
              const isTimeOver = now > new Date(att.jam_tutup)
              const isNotOpenYet = now < new Date(att.jam_buka)

              return (
                <Card
                  key={att.id}
                  className={`overflow-hidden transition-all border ${
                    hasAttended
                      ? 'border-emerald-200 bg-emerald-50/10'
                      : isClosed || isTimeOver
                        ? 'border-gray-200 opacity-90'
                        : 'border-gray-200 hover:border-black'
                  }`}
                >
                  <CardContent className="p-5 flex flex-col justify-between h-full space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <Badge
                          variant="outline"
                          className="rounded-[2px] text-[10px] font-semibold border-border"
                        >
                          {subjectMap.get(att.subject_id) || 'Mapel'}
                        </Badge>

                        {hasAttended ? (
                          <Badge
                            variant="outline"
                            className={`rounded-[2px] text-[10px] font-semibold flex items-center gap-1 ${
                              rec!.status === 'hadir'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-amber-200 bg-amber-50 text-amber-700'
                            }`}
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            {rec!.status === 'hadir' ? 'Sudah Hadir' : 'Hadir Terlambat'}
                          </Badge>
                        ) : isClosed ? (
                          <Badge
                            variant="outline"
                            className="rounded-[2px] text-[10px] font-semibold border-gray-200 bg-gray-100 text-gray-600"
                          >
                            Ditutup Guru
                          </Badge>
                        ) : isTimeOver ? (
                          <Badge
                            variant="outline"
                            className="rounded-[2px] text-[10px] font-semibold border-red-200 bg-red-50 text-red-700"
                          >
                            Waktu Habis
                          </Badge>
                        ) : isNotOpenYet ? (
                          <Badge
                            variant="outline"
                            className="rounded-[2px] text-[10px] font-semibold border-blue-200 bg-blue-50 text-blue-700"
                          >
                            Segera Dibuka
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="rounded-[2px] text-[10px] font-semibold border-emerald-200 bg-emerald-50 text-emerald-800 animate-pulse"
                          >
                            Absen Dibuka
                          </Badge>
                        )}
                      </div>

                      <h3 className="text-sm font-bold text-foreground leading-snug">
                        {att.judul}
                      </h3>

                      {att.deskripsi && (
                        <p className="text-xs text-muted-foreground whitespace-pre-line leading-relaxed">
                          {att.deskripsi}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {formatDisplayDate(att.tanggal)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {formatDisplayTime(att.jam_buka)} - {formatDisplayTime(att.jam_tutup)} WIB
                        </span>
                      </div>
                    </div>

                    {/* Bottom Status / Action */}
                    <div className="pt-3 border-t border-gray-100">
                      {hasAttended ? (
                        (() => {
                          const urls = getDriveImageUrls(rec)
                          return (
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <div
                                  onClick={() => setActivePreviewRecord(rec || null)}
                                  className="size-11 rounded border border-emerald-300 overflow-hidden bg-gray-100 flex items-center justify-center shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
                                  title="Klik untuk melihat foto selfie"
                                >
                                  <img
                                    src={urls.thumbnail}
                                    alt="Selfie Anda"
                                    referrerPolicy="no-referrer"
                                    className="size-full object-cover"
                                    onError={(e) => {
                                      if (!e.currentTarget.dataset.retried && urls.fileId) {
                                        e.currentTarget.dataset.retried = 'true'
                                        e.currentTarget.src = `https://drive.google.com/thumbnail?id=${urls.fileId}&sz=w220`
                                      } else {
                                        e.currentTarget.onerror = null
                                        e.currentTarget.src =
                                          "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='44' height='44' viewBox='0 0 24 24' fill='none' stroke='%23059669' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z'/%3E%3Ccircle cx='12' cy='13' r='3'/%3E%3C/svg%3E"
                                        e.currentTarget.className = "size-full p-2 bg-emerald-50 object-contain"
                                      }
                                    }}
                                  />
                                </div>
                                <div>
                                  <button
                                    type="button"
                                    onClick={() => setActivePreviewRecord(rec || null)}
                                    className="text-xs font-semibold text-emerald-800 hover:underline flex items-center gap-1 block text-left"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Absensi Berhasil
                                  </button>
                                  <span className="text-[10px] text-gray-500 block">
                                    {formatDisplayTime(rec!.created_at)} WIB
                                  </span>
                                </div>
                              </div>

                              <a
                                href={urls.driveLink}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-[3px] border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-black hover:bg-black hover:text-white transition-all shadow-2xs group"
                              >
                                <FaGoogleDrive className="h-3.5 w-3.5 text-emerald-600 group-hover:text-white transition-colors" />
                                <span className="hidden sm:inline">Foto di Drive</span>
                                <ExternalLink className="h-3 w-3 opacity-70 group-hover:opacity-100" />
                              </a>
                            </div>
                          )
                        })()
                      ) : isClosed || isTimeOver ? (
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span className="text-[11px] italic">
                            {isClosed ? 'Sesi telah ditutup oleh guru.' : 'Batas waktu absensi telah terlewati.'}
                          </span>
                        </div>
                      ) : isNotOpenYet ? (
                        <div className="text-xs text-blue-700 text-center py-1 font-medium bg-blue-50/50 rounded">
                          Absensi akan dibuka pukul {formatDisplayTime(att.jam_buka)} WIB
                        </div>
                      ) : (
                        <Button
                          type="button"
                          onClick={() => setActiveCameraAttendanceId(att.id)}
                          disabled={submitAttendanceMutation.isPending}
                          className="w-full h-9 rounded-[3px] text-xs font-semibold bg-black text-white hover:bg-gray-800 flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                        >
                          <Camera className="h-4 w-4 text-emerald-400" />
                          <span>Ambil Foto Selfie &amp; Absen</span>
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}

        {/* Modal Kamera Selfie Langsung */}
        {activeCameraAttendanceId && activeSessionForCamera && (
          <SelfieCamera
            isSubmitting={submitAttendanceMutation.isPending}
            onCapture={(file) => {
              submitAttendanceMutation.mutate({
                attendanceId: activeCameraAttendanceId,
                photoFile: file,
                jamTutup: activeSessionForCamera.jam_tutup,
              })
            }}
            onCancel={() => {
              if (!submitAttendanceMutation.isPending) {
                setActiveCameraAttendanceId(null)
              }
            }}
          />
        )}

        {/* Modal Zoom Preview Foto */}
        {activePreviewRecord && (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
            onClick={() => setActivePreviewRecord(null)}
          >
            <div
              className="relative max-w-lg w-full bg-neutral-900 rounded-lg p-3 overflow-hidden shadow-2xl border border-neutral-800"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-2.5 px-1 border-b border-neutral-800">
                <span className="text-xs font-semibold text-white">Foto Selfie Kehadiran Anda</span>
                <button
                  type="button"
                  onClick={() => setActivePreviewRecord(null)}
                  className="text-neutral-400 hover:text-white"
                >
                  &times;
                </button>
              </div>
              <div className="py-3 flex items-center justify-center">
                {(() => {
                  const urls = getDriveImageUrls(activePreviewRecord)
                  if (urls.fileId) {
                    return (
                      <iframe
                        src={urls.previewUrl}
                        className="w-full h-80 sm:h-96 rounded bg-black border-0"
                        title="Foto Selfie Anda"
                        allow="autoplay"
                      />
                    )
                  }
                  return (
                    <img
                      src={urls.thumbnail}
                      alt="Selfie Anda"
                      className="max-h-[70vh] w-auto rounded object-contain shadow-md"
                    />
                  )
                })()}
              </div>
              <div className="pt-2 px-1 flex items-center justify-between border-t border-neutral-800">
                <span className="text-[11px] text-neutral-400">Tersimpan di Google Drive</span>
                <a
                  href={getDriveImageUrls(activePreviewRecord).driveLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-[3px] bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors shadow-2xs"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Buka di Google Drive</span>
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </StudentEduLayout>
  )
}
