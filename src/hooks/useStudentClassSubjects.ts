import { useEffect, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { useStudentSelectedSubjects } from '@/hooks/useStudentSelectedSubjects'
import type { ClassItem, Profile, Subject, TeachingAssignment } from '@/types/database'

export interface ClassSubjectRow {
  id: string
  subjectId: string
  subjectName: string
  className: string
  teacherName: string
  academicYear: string
}

export function useStudentClassSubjects() {
  const { profile } = useAuth()
  const selection = useStudentSelectedSubjects()

  // 1. Dapatkan keanggotaan kelas murid
  const { data: myMemberships = [], isLoading: loadingClass } = useQuery({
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

  const currentClassId = myMemberships[0]?.class_id

  // 2. Info kelas
  const { data: classes = [], isLoading: loadingClasses } = useQuery({
    queryKey: ['classes'],
    queryFn: async () => {
      const { data, error } = await supabase.from('classes').select('*')
      if (error) throw error
      return data as ClassItem[]
    },
  })

  // 3. Teaching assignments yang terdaftar untuk kelas murid ini
  const { data: teachings = [], isLoading: loadingTeachings } = useQuery({
    queryKey: ['class_teachings', currentClassId],
    queryFn: async () => {
      if (!currentClassId) return []
      const { data, error } = await supabase
        .from('teaching_assignments')
        .select('*')
        .eq('class_id', currentClassId)
      if (error) throw error
      return data as TeachingAssignment[]
    },
    enabled: Boolean(currentClassId),
  })

  // 4. Daftar seluruh mata pelajaran untuk mapping nama
  const { data: allSubjects = [], isLoading: loadingSubjects } = useQuery({
    queryKey: ['subjects'],
    queryFn: async () => {
      const { data, error } = await supabase.from('subjects').select('*').order('nama')
      if (error) throw error
      return data as Subject[]
    },
  })

  // 5. Guru pengampu yang mengajar di kelas murid ini
  const teacherIds = teachings.map((t) => t.teacher_id)
  const { data: teachers = [] } = useQuery({
    queryKey: ['teachers_for_class', teacherIds],
    queryFn: async () => {
      if (teacherIds.length === 0) return []
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .in('id', teacherIds)
      if (error) throw error
      return data as Profile[]
    },
    enabled: teacherIds.length > 0,
  })

  const currentClass = classes.find((c) => c.id === currentClassId)
  const subjectMap = useMemo(() => new Map(allSubjects.map((s) => [s.id, s])), [allSubjects])
  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t.nama])), [teachers])

  // Mata pelajaran RESMI yang ada di halaman Mata Pelajaran:
  // Jika murid sudah punya kelas & ada plotting guru, HANYA mata pelajaran kelas tersebut.
  // Jika murid belum punya kelas atau belum ada plotting, tampilkan mapel sekolah.
  const classSubjectRows: ClassSubjectRow[] = useMemo(() => {
    if (teachings.length > 0) {
      return teachings.map((t) => {
        const s = subjectMap.get(t.subject_id)
        return {
          id: t.id,
          subjectId: t.subject_id,
          subjectName: s?.nama || 'Mata Pelajaran',
          className: currentClass?.nama || 'Kelas Anda',
          teacherName: teacherMap.get(t.teacher_id) || 'Guru Pengampu',
          academicYear: 'Aktif',
        }
      })
    }

    if (currentClassId) {
      // Jika murid sudah masuk kelas tetapi admin belum membuat plotting untuk kelas ini
      return []
    }

    // Fallback bila belum terdaftar kelas
    return allSubjects.map((s) => ({
      id: s.id,
      subjectId: s.id,
      subjectName: s.nama,
      className: 'Semua Kelas',
      teacherName: 'Guru Pengampu',
      academicYear: 'Aktif',
    }))
  }, [teachings, currentClassId, currentClass, subjectMap, teacherMap, allSubjects])

  // Kumpulan ID mata pelajaran yang valid dan benar-benar ADA di halaman Mata Pelajaran
  const validSubjectIds = useMemo(
    () => classSubjectRows.map((r) => r.subjectId),
    [classSubjectRows]
  )

  // Otomatis bersihkan localStorage dari ID mata pelajaran yang tidak ada di kelas murid
  useEffect(() => {
    if (!loadingClass && !loadingTeachings && !loadingSubjects && validSubjectIds.length > 0) {
      selection.sanitizeWithValidIds(validSubjectIds)
    }
  }, [loadingClass, loadingTeachings, loadingSubjects, validSubjectIds, selection])

  // ID mata pelajaran yang AKTIF (ada di kelas DAN dicentang/dipilih oleh murid)
  const activeSelectedSubjectIds = useMemo(
    () => selection.selectedSubjectIds.filter((id) => validSubjectIds.includes(id)),
    [selection.selectedSubjectIds, validSubjectIds]
  )

  // Objek mata pelajaran yang muncul di menu Materi:
  // HANYA mapel yang ada di page Mata Pelajaran DAN dipilih oleh murid
  const visibleSubjectsForMaterials = useMemo(
    () =>
      classSubjectRows
        .filter((row) => activeSelectedSubjectIds.includes(row.subjectId))
        .map((row) => ({
          id: row.subjectId,
          nama: row.subjectName,
          className: row.className,
          teacherName: row.teacherName,
        })),
    [classSubjectRows, activeSelectedSubjectIds]
  )

  const isLoading = loadingClass || loadingTeachings || loadingSubjects || loadingClasses

  return {
    currentClass,
    currentClassId,
    classSubjectRows,
    validSubjectIds,
    activeSelectedSubjectIds,
    visibleSubjectsForMaterials,
    selectedCount: activeSelectedSubjectIds.length,
    totalClassSubjectsCount: classSubjectRows.length,
    isLoading,
    isSelected: (subjectId: string) =>
      validSubjectIds.includes(subjectId) && selection.isSelected(subjectId),
    toggleSubject: selection.toggleSubject,
    selectAll: () => selection.selectAll(validSubjectIds),
    deselectAll: selection.deselectAll,
  }
}
