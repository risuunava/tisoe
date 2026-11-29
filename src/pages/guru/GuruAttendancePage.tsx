import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
  AlertCircle,
} from 'lucide-react'
import { FaGoogleDrive } from 'react-icons/fa'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { createAttendanceDriveFolder } from '@/lib/attendance'
import { Layout } from '@/components/Layout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type {
  Attendance,
  AttendanceRecord,
  ClassItem,
  Profile,
  Subject,
  TeachingAssignment,
} from '@/types/database'

export function GuruAttendancePage() {
  const { profile } = useAuth()
  const qc = useQueryClient()

  // State Form Buat Sesi Absen Baru
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [judul, setJudul] = useState('')
  const [deskripsi, setDeskripsi] = useState('')
  // Key composite: "{subject_id}__{class_id}" dari teaching_assignment yang dipilih
  const [teachingKey, setTeachingKey] = useState('')
  const [tanggal, setTanggal] = useState(() => new Date().toISOString().split('T')[0])
  const [jamBuka, setJamBuka] = useState(() => {
    const d = new Date()
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  })
  const [jamTutup, setJamTutup] = useState(() => {
    const d = new Date()
    d.setHours(d.getHours() + 2)
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  })

  // State Filter & Pencarian
  const [searchQuery, setSearchQuery] = useState('')
  const [filterSubjectId, setFilterSubjectId] = useState('')

  // State Modal Detail Rekap
  const [activeAttendance, setActiveAttendance] = useState<Attendance | null>(null)
  const [activePreviewRecord, setActivePreviewRecord] = useState<AttendanceRecord | null>(null)

  // Query Plotting Guru (Mapel & Kelas)
  const { data: teachings = [] } = useQuery({
    queryKey: ['my_teachings', profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('teaching_assignments')
        .select('*')
        .eq('teacher_id', profile!.id)
      if (error) throw error
      return data as TeachingAssignment[]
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

  // Query Daftar Kelas
  const { data: classes = [] } = useQuery({
    queryKey: ['classes'],
    queryFn: async () => {
      const { data, error } = await supabase.from('classes').select('*').order('nama')
      if (error) throw error
      return data as ClassItem[]
    },
  })

  // Derived: subject_id dan class_id dari teaching assignment yang dipilih
  // Harus setelah query teachings & classes
  const selectedTeaching = teachings.find(
    (t) => `${t.subject_id}__${t.class_id}` === teachingKey
  )

  // Query Daftar Sesi Absen Guru
  const { data: attendances = [], isLoading } = useQuery({
    queryKey: ['guru_attendances', profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('attendances')
        .select('*')
        .eq('teacher_id', profile!.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as Attendance[]
    },
    enabled: Boolean(profile),
  })

  // Query Targets Kelas untuk semua sesi
  const { data: allTargets = [] } = useQuery({
    queryKey: ['attendance_targets'],
    queryFn: async () => {
      const { data, error } = await supabase.from('attendance_targets').select('*')
      if (error) throw error
      return data as Array<{ attendance_id: string; class_id: string }>
    },
  })

  // Query Rekap Record Absensi untuk sesi aktif
  const { data: activeRecords = [], isLoading: loadingRecords } = useQuery({
    queryKey: ['attendance_records', activeAttendance?.id],
    queryFn: async () => {
      if (!activeAttendance) return []
      const { data, error } = await supabase
        .from('attendance_records')
        .select('*')
        .eq('attendance_id', activeAttendance.id)
        .order('created_at', { ascending: true })
      if (error) throw error
      return data as AttendanceRecord[]
    },
    enabled: Boolean(activeAttendance),
  })

  // Query Murid di Kelas Target untuk sesi aktif
  const { data: targetStudents = [] } = useQuery({
    queryKey: ['attendance_target_students', activeAttendance?.id],
    queryFn: async () => {
      if (!activeAttendance) return []
      const targetClassIds = allTargets
        .filter((t) => t.attendance_id === activeAttendance.id)
        .map((t) => t.class_id)

      if (targetClassIds.length === 0) return []

      const { data: members, error: memErr } = await supabase
        .from('class_members')
        .select('student_id, class_id')
        .in('class_id', targetClassIds)

      if (memErr) throw memErr
      const studentIds = (members || []).map((m) => m.student_id)
      if (studentIds.length === 0) return []

      const { data: stProfiles, error: profErr } = await supabase
        .from('profiles')
        .select('*')
        .in('id', studentIds)
        .order('no_absen', { ascending: true })

      if (profErr) throw profErr

      const memberMap = new Map(members.map((m) => [m.student_id, m.class_id]))
      return (stProfiles as Profile[]).map((p) => ({
        ...p,
        class_id: memberMap.get(p.id) || '',
      }))
    },
    enabled: Boolean(activeAttendance),
  })

  // Mutation: Buat Sesi Absen Baru + Buat Folder Drive Langsung
  const createAttendance = useMutation({
    mutationFn: async (e: FormEvent) => {
      e.preventDefault()
      if (!selectedTeaching) {
        throw new Error('Pilih mata pelajaran dan kelas terlebih dahulu.')
      }

      // Hitung timestamp buka & tutup
      const openIso = new Date(`${tanggal}T${jamBuka}:00`).toISOString()
      const closeIso = new Date(`${tanggal}T${jamTutup}:00`).toISOString()

      // 1. Simpan sesi absen ke database
      const { data: newAtt, error: attErr } = await supabase
        .from('attendances')
        .insert({
          judul: judul.trim(),
          deskripsi: deskripsi.trim() || null,
          subject_id: selectedTeaching.subject_id,
          teacher_id: profile!.id,
          tanggal,
          jam_buka: openIso,
          jam_tutup: closeIso,
          status: 'open',
        })
        .select()
        .single()

      if (attErr) throw attErr

      // 2. Simpan kelas target — otomatis dari teaching assignment yang dipilih
      const { error: targetErr } = await supabase
        .from('attendance_targets')
        .insert({ attendance_id: newAtt.id, class_id: selectedTeaching.class_id })

      if (targetErr) throw targetErr

      // 3. Buat folder di Google Drive guru sekarang juga
      //    Tisoe > Absensi > {judul sesi} | {mapel} ({kelas})
      //    Error Drive tidak menghentikan proses — sesi tetap tersimpan
      try {
        const subName = subjectMap.get(selectedTeaching.subject_id) || ''
        const clsName = classMap.get(selectedTeaching.class_id) || ''
        const classLabel = clsName ? `(${clsName})` : ''
        const mapelKelasLabel = [subName, classLabel].filter(Boolean).join(' ')
        const desiredFolderName = mapelKelasLabel
          ? `${judul.trim()} | ${mapelKelasLabel}`
          : judul.trim()

        await createAttendanceDriveFolder(newAtt.id, desiredFolderName)
      } catch (driveErr) {
        // Jika Drive belum terhubung, lempar error agar terlihat di UI
        const msg = (driveErr as Error).message || ''
        if (msg.includes('DRIVE_NOT_CONNECTED') || msg.includes('Hubungkan')) {
          throw new Error('Sesi absen disimpan, tetapi folder Drive gagal dibuat. Hubungkan Google Drive terlebih dahulu.')
        }
        // Error lain diabaikan — foto tetap bisa dikirim nanti
      }

      return newAtt
    },
    onSuccess: () => {
      setJudul('')
      setDeskripsi('')
      setTeachingKey('')
      setIsFormOpen(false)
      qc.invalidateQueries({ queryKey: ['guru_attendances'] })
      qc.invalidateQueries({ queryKey: ['attendance_targets'] })
    },
  })

  // Mutation: Tutup / Buka Sesi Absen
  const toggleAttendanceStatus = useMutation({
    mutationFn: async ({ id, newStatus }: { id: string; newStatus: 'open' | 'closed' }) => {
      const { error } = await supabase
        .from('attendances')
        .update({ status: newStatus })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['guru_attendances'] })
      if (activeAttendance) {
        setActiveAttendance((prev) => (prev ? { ...prev, status: prev.status === 'open' ? 'closed' : 'open' } : null))
      }
    },
  })

  // Mutation: Hapus Sesi Absen
  const deleteAttendance = useMutation({
    mutationFn: async (id: string) => {
      const conf = window.confirm('Apakah Anda yakin ingin menghapus sesi absensi ini?')
      if (!conf) return
      const { error } = await supabase.from('attendances').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      if (activeAttendance) setActiveAttendance(null)
      qc.invalidateQueries({ queryKey: ['guru_attendances'] })
    },
  })

  // Helper Maps
  const subjectMap = new Map(subjects.map((s) => [s.id, s.nama]))
  const classMap = new Map(classes.map((c) => [c.id, c.nama]))
  const recordMap = new Map(activeRecords.map((r) => [r.student_id, r]))

  // Filter Sesi Absen
  const filteredAttendances = attendances.filter((att) => {
    const matchSubject = !filterSubjectId || att.subject_id === filterSubjectId
    const matchSearch =
      !searchQuery.trim() ||
      att.judul.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (att.deskripsi && att.deskripsi.toLowerCase().includes(searchQuery.toLowerCase()))
    return matchSubject && matchSearch
  })

  function formatDisplayTime(dateIso: string) {
    try {
      const d = new Date(dateIso)
      return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
    } catch {
      return dateIso
    }
  }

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

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header Halaman */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-base font-bold text-foreground">Absensi &amp; Kehadiran Murid</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Buat form absen kelas, pantau foto selfie kehadiran siswa yang otomatis tersimpan di Google Drive.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => setIsFormOpen(!isFormOpen)}
            className="h-8 rounded-[3px] text-xs font-semibold bg-black text-white hover:bg-gray-800 shrink-0 self-start sm:self-auto"
          >
            {isFormOpen ? (
              <>
                <X className="h-3.5 w-3.5 mr-1.5" />
                <span>Tutup Formulir</span>
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                <span>Buat Sesi Absen</span>
              </>
            )}
          </Button>
        </div>

        {/* Form Collapsible: Buat Sesi Absen Baru */}
        {isFormOpen && (
          <Card>
            <CardHeader className="py-3 px-4 border-b border-border">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xs font-semibold">Buat Form Sesi Absensi Baru</CardTitle>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsFormOpen(false)}
                  className="h-6 text-xs px-2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3 w-3 mr-1" />
                  <span>Tutup</span>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-4">
              <form onSubmit={createAttendance.mutate} className="space-y-3.5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">
                      Judul / Nama Sesi Absen
                    </label>
                    <Input
                      placeholder="Contoh: Absensi Pertemuan 1 - Aljabar"
                      value={judul}
                      onChange={(e) => setJudul(e.target.value)}
                      required
                      className="rounded-[3px] text-xs h-8"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">
                      Mata Pelajaran &amp; Kelas
                    </label>
                    <select
                      className="w-full rounded-[3px] border border-input bg-white px-2.5 py-1 text-xs text-foreground focus:outline-none focus:border-black h-8"
                      value={teachingKey}
                      onChange={(e) => setTeachingKey(e.target.value)}
                      required
                    >
                      <option value="">Pilih Mata Pelajaran</option>
                      {teachings.map((t) => (
                        <option key={`${t.subject_id}-${t.class_id}`} value={`${t.subject_id}__${t.class_id}`}>
                          {subjectMap.get(t.subject_id)} ({classMap.get(t.class_id)})
                        </option>
                      ))}
                    </select>
                    {selectedTeaching && (
                      <p className="text-[11px] text-muted-foreground">
                        Absensi akan ditujukan ke murid kelas <strong>{classMap.get(selectedTeaching.class_id)}</strong> pada mapel ini.
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Instruksi / Catatan Absensi (Opsional)
                  </label>
                  <Textarea
                    placeholder="Contoh: Silakan ambil foto selfie di ruang belajar dengan mengenakan seragam rapi..."
                    value={deskripsi}
                    onChange={(e) => setDeskripsi(e.target.value)}
                    rows={2}
                    className="rounded-[3px] text-xs"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">
                      Tanggal Absensi
                    </label>
                    <Input
                      type="date"
                      value={tanggal}
                      onChange={(e) => setTanggal(e.target.value)}
                      required
                      className="rounded-[3px] text-xs h-8"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">
                      Jam Dibuka
                    </label>
                    <Input
                      type="time"
                      value={jamBuka}
                      onChange={(e) => setJamBuka(e.target.value)}
                      required
                      className="rounded-[3px] text-xs h-8"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">
                      Batas Waktu Selesai (Tutup)
                    </label>
                    <Input
                      type="time"
                      value={jamTutup}
                      onChange={(e) => setJamTutup(e.target.value)}
                      required
                      className="rounded-[3px] text-xs h-8"
                    />
                  </div>
                </div>

                {/* Banner Info Drive */}
                <div className="flex items-center gap-2 rounded-[3px] border border-emerald-200 bg-emerald-50/60 p-2.5 text-xs text-emerald-800">
                  <FaGoogleDrive className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>
                    Foto selfie murid akan otomatis tersimpan rapi ke folder Google Drive Anda
                    dengan format penamaan nomor absen dan nama siswa.
                  </span>
                </div>

                {createAttendance.isError && (
                  <p className="text-xs text-red-600 font-medium">
                    {(createAttendance.error as Error).message}
                  </p>
                )}

                <div className="pt-2 flex items-center gap-2">
                  <Button
                    type="submit"
                    size="sm"
                    disabled={createAttendance.isPending}
                    className="h-8 rounded-[3px] text-xs font-semibold bg-black text-white hover:bg-gray-800"
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    {createAttendance.isPending ? 'Mempublikasikan...' : 'Publikasikan Sesi Absen'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsFormOpen(false)}
                    className="h-8 rounded-[3px] text-xs"
                  >
                    Batal
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Daftar Sesi Absen Guru */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Daftar Sesi Absensi ({filteredAttendances.length})
            </h2>

            {/* Quick Filter & Search Bar */}
            {attendances.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    placeholder="Cari sesi absensi..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="h-7 w-40 sm:w-52 pl-7 text-xs rounded-[3px]"
                  />
                </div>
                <select
                  className="h-7 rounded-[3px] border border-input bg-white px-2 text-xs text-foreground focus:outline-none focus:border-black"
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

          {isLoading ? (
            <Card>
              <CardContent className="p-8 text-center text-xs text-muted-foreground">
                Memuat data sesi absensi...
              </CardContent>
            </Card>
          ) : attendances.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-xs text-muted-foreground space-y-3">
                <p>Belum ada sesi absensi yang dibuat.</p>
                <Button
                  type="button"
                  onClick={() => setIsFormOpen(true)}
                  className="h-8 rounded-[3px] text-xs font-semibold bg-black text-white hover:bg-gray-800"
                >
                  <Plus className="h-3.5 w-3.5 mr-1" />
                  Buat Sesi Absen Pertama
                </Button>
              </CardContent>
            </Card>
          ) : filteredAttendances.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-xs text-muted-foreground">
                Tidak ada sesi absensi yang sesuai dengan pencarian Anda.
              </CardContent>
            </Card>
          ) : (
            filteredAttendances.map((att) => {
              const targetClassNames = allTargets
                .filter((t) => t.attendance_id === att.id)
                .map((t) => classMap.get(t.class_id))
                .filter(Boolean)

              const isClosed = att.status === 'closed'
              const isOpenNow =
                att.status === 'open' &&
                new Date() >= new Date(att.jam_buka) &&
                new Date() <= new Date(att.jam_tutup)

              return (
                <Card key={att.id} className="transition-all hover:border-gray-400">
                  <CardContent className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className="rounded-[2px] text-[10px] font-semibold border-border">
                          {subjectMap.get(att.subject_id) || 'Mapel'}
                        </Badge>
                        <Badge
                          variant="outline"
                          className={`rounded-[2px] text-[10px] font-semibold ${
                            isClosed
                              ? 'border-gray-300 bg-gray-100 text-gray-700'
                              : isOpenNow
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-amber-200 bg-amber-50 text-amber-800'
                          }`}
                        >
                          {isClosed ? 'Ditutup' : isOpenNow ? 'Sedang Dibuka' : 'Belum / Lewat Waktu'}
                        </Badge>
                      </div>

                      <h3 className="text-sm font-bold text-foreground leading-snug">
                        {att.judul}
                      </h3>

                      {att.deskripsi && (
                        <p className="text-xs text-muted-foreground line-clamp-2">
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
                        {targetClassNames.length > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5" />
                            Kelas: {targetClassNames.join(', ')}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setActiveAttendance(att)}
                        className="h-8 rounded-[3px] text-xs font-semibold bg-black text-white hover:bg-gray-800 flex items-center gap-1.5"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Lihat Rekap &amp; Foto</span>
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          toggleAttendanceStatus.mutate({
                            id: att.id,
                            newStatus: att.status === 'open' ? 'closed' : 'open',
                          })
                        }
                        className="h-8 rounded-[3px] text-xs"
                      >
                        {att.status === 'open' ? 'Tutup Sesi' : 'Buka Kembali'}
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteAttendance.mutate(att.id)}
                        className="h-8 px-2 text-muted-foreground hover:text-red-600 rounded-[3px]"
                        title="Hapus Sesi Absensi"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )
            })
          )}
        </div>

        {/* Modal / Dialog Rekap Kehadiran Murid */}
        {activeAttendance && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-2xs">
            <div className="relative flex max-h-[90vh] w-full max-w-4xl flex-col rounded-lg bg-white shadow-2xl border border-gray-200">
              {/* Header Modal */}
              <div className="flex items-center justify-between border-b border-gray-200 px-5 py-3.5">
                <div>
                  <div className="flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-emerald-600" />
                    <h2 className="text-sm font-bold text-gray-900">
                      Rekap Kehadiran: {activeAttendance.judul}
                    </h2>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {formatDisplayDate(activeAttendance.tanggal)} | Batas: {formatDisplayTime(activeAttendance.jam_tutup)} WIB
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveAttendance(null)}
                  className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-900"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Status Bar Rekap */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-gray-50 px-5 py-2.5 border-b border-gray-200 text-xs">
                <div className="flex items-center gap-4">
                  <span className="font-semibold text-gray-700">
                    Total Murid: {targetStudents.length}
                  </span>
                  <span className="text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Hadir: {activeRecords.filter((r) => r.status === 'hadir').length}
                  </span>
                  <span className="text-amber-700 font-semibold flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    Terlambat: {activeRecords.filter((r) => r.status === 'terlambat').length}
                  </span>
                  <span className="text-red-700 font-semibold flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5" />
                    Belum Absen: {targetStudents.length - activeRecords.length}
                  </span>
                </div>

                {/* Info Foto Drive */}
                <span className="text-[11px] text-gray-500 flex items-center gap-1">
                  <FaGoogleDrive className="h-3.5 w-3.5 text-emerald-600" />
                  Foto selfie otomatis tersimpan di Google Drive
                </span>
              </div>

              {/* Tabel Daftar Siswa & Foto Selfie */}
              <div className="flex-1 overflow-y-auto p-5">
                {loadingRecords ? (
                  <div className="py-12 text-center text-xs text-muted-foreground">
                    Memuat daftar kehadiran siswa...
                  </div>
                ) : targetStudents.length === 0 ? (
                  <div className="py-12 text-center text-xs text-muted-foreground">
                    Tidak ada siswa terdaftar pada kelas tujuan sesi absensi ini.
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                    {targetStudents.map((st) => {
                      const rec = recordMap.get(st.id)
                      const status = rec?.status || 'belum'

                      return (
                        <div
                          key={st.id}
                          className={`rounded-md border p-3 flex flex-col justify-between transition-all ${
                            status === 'hadir'
                              ? 'border-emerald-200 bg-emerald-50/20'
                              : status === 'terlambat'
                                ? 'border-amber-200 bg-amber-50/20'
                                : 'border-gray-200 bg-white'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-mono font-bold text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">
                                No. {String(st.no_absen ?? '-').padStart(2, '0')}
                              </span>
                              <Badge
                                variant="outline"
                                className={`text-[10px] py-0 px-1.5 font-semibold ${
                                  status === 'hadir'
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                    : status === 'terlambat'
                                      ? 'border-amber-200 bg-amber-50 text-amber-700'
                                      : 'border-gray-200 bg-gray-100 text-gray-500'
                                }`}
                              >
                                {status === 'hadir'
                                  ? 'Hadir'
                                  : status === 'terlambat'
                                    ? 'Terlambat'
                                    : 'Belum Absen'}
                              </Badge>
                            </div>

                            <p className="mt-1.5 text-xs font-bold text-gray-900 truncate">
                              {st.nama}
                            </p>
                            <p className="text-[10px] text-gray-500 truncate">
                              Kelas {classMap.get(st.class_id) || '-'} &bull; NISN: {st.identifier}
                            </p>
                          </div>

                          {/* Foto Selfie & Waktu */}
                          <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between">
                            {rec?.foto_url || rec?.drive_file_id ? (
                              (() => {
                                const urls = getDriveImageUrls(rec)
                                return (
                                  <div className="flex items-center gap-2">
                                    <div
                                      onClick={() => setActivePreviewRecord(rec)}
                                      className="size-10 rounded border border-gray-200 overflow-hidden bg-gray-100 flex items-center justify-center shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
                                      title="Klik untuk perbesar selfie"
                                    >
                                      <img
                                        src={urls.thumbnail}
                                        alt={`Selfie ${st.nama}`}
                                        referrerPolicy="no-referrer"
                                        className="size-full object-cover"
                                        onError={(e) => {
                                          if (!e.currentTarget.dataset.retried && urls.fileId) {
                                            e.currentTarget.dataset.retried = 'true'
                                            e.currentTarget.src = `https://drive.google.com/thumbnail?id=${urls.fileId}&sz=w220`
                                          } else {
                                            e.currentTarget.onerror = null
                                            e.currentTarget.src =
                                              "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 24 24' fill='none' stroke='%23059669' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z'/%3E%3Ccircle cx='12' cy='13' r='3'/%3E%3C/svg%3E"
                                            e.currentTarget.className = "size-full p-2 bg-emerald-50 object-contain"
                                          }
                                        }}
                                      />
                                    </div>
                                    <div>
                                      <button
                                        type="button"
                                        onClick={() => setActivePreviewRecord(rec)}
                                        className="text-[11px] font-semibold text-emerald-700 hover:underline block text-left"
                                      >
                                        Lihat Selfie
                                      </button>
                                      <span className="text-[9px] text-gray-400 block">
                                        {formatDisplayTime(rec.created_at)} WIB
                                      </span>
                                    </div>
                                  </div>
                                )
                              })()
                            ) : (
                              <span className="text-[10px] text-gray-400 italic">
                                Belum ada foto selfie
                              </span>
                            )}

                            {(rec?.foto_url || rec?.drive_file_id) && (
                              <a
                                href={getDriveImageUrls(rec).driveLink}
                                target="_blank"
                                rel="noreferrer"
                                className="text-gray-400 hover:text-black p-1"
                                title="Buka foto di Google Drive"
                              >
                                <ExternalLink className="size-3.5" />
                              </a>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Footer Modal */}
              <div className="flex items-center justify-end border-t border-gray-200 px-5 py-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveAttendance(null)}
                  className="rounded-[3px] text-xs"
                >
                  Tutup Rekap
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Zoom Preview Foto Selfie */}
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
                <span className="text-xs font-semibold text-white">Foto Selfie Kehadiran Murid</span>
                <button
                  type="button"
                  onClick={() => setActivePreviewRecord(null)}
                  className="text-neutral-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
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
                        title="Foto Selfie Murid"
                        allow="autoplay"
                      />
                    )
                  }
                  return (
                    <img
                      src={urls.thumbnail}
                      alt="Selfie Murid"
                      className="max-h-[70vh] w-auto rounded object-contain shadow-md"
                    />
                  )
                })()}
              </div>
              <div className="pt-2 px-1 flex items-center justify-between border-t border-neutral-800">
                <span className="text-[11px] text-neutral-400">Tersimpan di Google Drive Guru</span>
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
    </Layout>
  )
}
