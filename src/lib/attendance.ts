import { supabase } from '@/lib/supabase'
import { compressSubmissionFile } from '@/lib/drive'
import type { AttendanceRecord } from '@/types/database'

// ─── Buat Folder Drive untuk Sesi Absensi (dipanggil guru saat publish) ───────

export async function createAttendanceDriveFolder(attendanceId: string, folderName?: string): Promise<string | null> {
  const { data, error } = await supabase.functions.invoke('create-attendance-folder', {
    body: { attendanceId, folderName },
  })
  if (error) throw new Error(error.message || 'Gagal membuat folder absensi di Google Drive')
  if (data?.error) throw new Error(data.error === 'DRIVE_NOT_CONNECTED'
    ? 'Hubungkan Google Drive terlebih dahulu sebelum membuat sesi absensi.'
    : data.message || data.error)
  return data?.drive_folder_id ?? null
}

// ─── Submit Absen Selfie Murid ke Drive Guru ──────────────────────────────────

export interface SubmitAttendanceParams {
  attendanceId: string
  photoFile: File
  status?: 'hadir' | 'terlambat' | 'izin' | 'sakit'
  catatan?: string
  studentId: string
  jamTutup?: string
}

export async function submitStudentAttendance({
  attendanceId,
  photoFile,
  status,
  catatan,
}: SubmitAttendanceParams): Promise<AttendanceRecord> {
  // Kompresi foto selfie agar hemat bandwidth dan cepat diunggah
  const readyPhoto = await compressSubmissionFile(photoFile)

  const formData = new FormData()
  formData.append('attendanceId', attendanceId)
  formData.append('file', readyPhoto)
  if (status) formData.append('status', status)
  if (catatan) formData.append('catatan', catatan)

  // Upload via Edge Function → foto langsung ke Google Drive guru
  const { data, error } = await supabase.functions.invoke('upload-attendance', {
    body: formData,
  })

  if (error) {
    let detail = error.message
    try {
      if ('context' in error && error.context) {
        const res = error.context as Response
        const text = await res.text()
        try {
          const json = JSON.parse(text)
          if (json?.error) detail = json.error
          else if (json?.message) detail = json.message
        } catch {
          if (text) detail = text
        }
      }
    } catch {
      // Abaikan parsing error
    }
    throw new Error(detail || 'Gagal mengirim foto absensi ke Google Drive.')
  }

  if (!data?.success || !data?.record) {
    throw new Error(data?.error || 'Gagal menyimpan data absensi.')
  }

  return data.record as AttendanceRecord
}
