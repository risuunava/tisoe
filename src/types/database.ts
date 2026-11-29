export type UserRole = 'admin' | 'guru' | 'murid'

export interface Profile {
  id: string
  role: UserRole
  nama: string
  identifier: string
  no_absen: number | null
  must_change_password: boolean
  aktif: boolean
  created_at: string
}

export interface AcademicYear {
  id: string
  nama: string
  semester: 1 | 2
  aktif: boolean
  created_at: string
}

export interface ClassItem {
  id: string
  nama: string
  tahun_ajaran_id: string
  created_at: string
}

export interface Subject {
  id: string
  nama: string
  created_at: string
}

export interface TeachingAssignment {
  id: string
  teacher_id: string
  class_id: string
  subject_id: string
}

export interface Material {
  id: string
  judul: string
  isi: string | null
  youtube_url: string | null
  file_url?: string | null
  file_name?: string | null
  subject_id: string
  teacher_id: string
  status: 'draft' | 'published'
  publish_at: string | null
  created_at: string
}

export interface Assignment {
  id: string
  judul: string
  instruksi: string | null
  subject_id: string
  teacher_id: string
  deadline: string
  max_score: number
  allowed_types: string[]
  drive_folder_id: string | null
  created_at: string
}

export interface Submission {
  id: string
  assignment_id: string
  student_id: string
  drive_file_id: string | null
  web_view_link: string | null
  submitted_at: string
  score: number | null
  feedback: string | null
  status: 'submitted' | 'late' | 'graded'
}

export interface Quiz {
  id: string
  judul: string
  subject_id: string
  teacher_id: string
  duration_min: number
  open_at: string
  close_at: string
  shuffle: boolean
  max_attempts: number
  created_at: string
}

export interface Question {
  id: string
  quiz_id: string
  tipe: 'pg' | 'esai'
  teks: string
  opsi: Array<{ key: string; label: string }> | null
  poin: number
  urutan: number
}

export interface QuizAttempt {
  id: string
  quiz_id: string
  student_id: string
  started_at: string
  deadline_at: string
  submitted_at: string | null
  score: number | null
  violation_count: number
}

export interface QuizAnswer {
  attempt_id: string
  question_id: string
  jawaban: string | null
  skor: number | null
}

export interface Attendance {
  id: string
  judul: string
  deskripsi: string | null
  subject_id: string
  teacher_id: string
  tanggal: string
  jam_buka: string
  jam_tutup: string
  drive_folder_id: string | null
  status: 'open' | 'closed'
  created_at: string
}

export interface AttendanceTarget {
  attendance_id: string
  class_id: string
}

export interface AttendanceRecord {
  id: string
  attendance_id: string
  student_id: string
  status: 'hadir' | 'terlambat' | 'izin' | 'sakit'
  foto_url: string | null
  drive_file_id: string | null
  catatan: string | null
  created_at: string
}
