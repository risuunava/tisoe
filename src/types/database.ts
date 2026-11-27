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
