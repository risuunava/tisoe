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
