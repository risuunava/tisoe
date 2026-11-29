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
  classId: string
  className: string
  teacherName: string
  academicYear: string
}

export function useStudentClassSubjects() {
  const { profile } = useAuth()
  const selection = useStudentSelectedSubjects()

  // 1. Dapatkan seluruh keanggotaan kelas murid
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

  const myClassIds = useMemo(
    () => myMemberships.map((m) => m.class_id),
    [myMemberships]
  )
  const currentClassId = myClassIds[0]

  // 2. Info seluruh kelas
  const { data: classes = [], isLoading: loadingClasses } = useQuery({
    queryKey: ['classes'],
    queryFn: async () => {
      const { data, error } = await supabase.from('classes').select('*')
      if (error) throw error
      return data as ClassItem[]
    },
  })

  // 3. Seluruh plotting mengajar (dipakai untuk opsi kelas per mapel)
  const { data: allTeachings = [], isLoading: loadingTeachings } = useQuery({
    queryKey: ['teaching_assignments'],
    queryFn: async () => {
      const { data, error } = await supabase.from('teaching_assignments').select('*')
      if (error) throw error
      return data as TeachingAssignment[]
    },
  })

  // 4. Daftar seluruh mata pelajaran
  const { data: allSubjects = [], isLoading: loadingSubjects } = useQuery({
    queryKey: ['subjects'],
    queryFn: async () => {
      const { data, error } = await supabase.from('subjects').select('*').order('nama')
      if (error) throw error
      return data as Subject[]
    },
  })

  // 5. Guru pengampu untuk seluruh plotting
  const teacherIds = useMemo(
    () => Array.from(new Set(allTeachings.map((t) => t.teacher_id))),
    [allTeachings]
  )
  const { data: teachers = [] } = useQuery({
    queryKey: ['teachers_for_subjects', teacherIds],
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
  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c.nama])), [classes])
  const subjectMap = useMemo(() => new Map(allSubjects.map((s) => [s.id, s])), [allSubjects])
  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t.nama])), [teachers])
  const myClassIdSet = useMemo(() => new Set(myClassIds), [myClassIds])

  // Mata pelajaran RESMI yang ada di kelas murid (untuk menu Materi)
  const classSubjectRows: ClassSubjectRow[] = useMemo(() => {
    if (myClassIds.length === 0) {
      // Fallback bila belum terdaftar kelas: tampilkan mapel sekolah
      return allSubjects.map((s) => ({
        id: s.id,
        subjectId: s.id,
        subjectName: s.nama,
        classId: '',
        className: 'Semua Kelas',
        teacherName: 'Guru Pengampu',
        academicYear: 'Aktif',
      }))
    }

    return allTeachings
      .filter((t) => myClassIdSet.has(t.class_id))
      .map((t) => {
        const s = subjectMap.get(t.subject_id)
        return {
          id: t.id,
          subjectId: t.subject_id,
          subjectName: s?.nama || 'Mata Pelajaran',
          classId: t.class_id,
          className: classMap.get(t.class_id) || 'Kelas Anda',
          teacherName: teacherMap.get(t.teacher_id) || 'Guru Pengampu',
          academicYear: 'Aktif',
        }
      })
  }, [allTeachings, myClassIds.length, myClassIdSet, subjectMap, classMap, teacherMap, allSubjects])

  // Mata pelajaran unik yang diplot di kelas murid (untuk halaman Mapel)
  const classSubjects = useMemo(() => {
    const seen = new Set<string>()
    const result: ClassSubjectRow[] = []
    for (const row of classSubjectRows) {
      if (seen.has(row.subjectId)) continue
      seen.add(row.subjectId)
      result.push(row)
    }
    return result.sort((a, b) => a.subjectName.localeCompare(b.subjectName))
  }, [classSubjectRows])

  // Semua mapel kelas dianggap valid
  const validSubjectIds = useMemo(
    () => classSubjects.map((row) => row.subjectId),
    [classSubjects]
  )

  // Otomatis bersihkan localStorage dari ID mata pelajaran yang tidak ada lagi
  useEffect(() => {
    if (!loadingClass && !loadingTeachings && !loadingSubjects && validSubjectIds.length > 0) {
      selection.sanitizeWithValidIds(validSubjectIds)
    }
  }, [loadingClass, loadingTeachings, loadingSubjects, validSubjectIds, selection])

  // ID mata pelajaran yang AKTIF (ada di daftar DAN dipilih oleh murid)
  const activeSelectedSubjectIds = useMemo(
    () => selection.selectedSubjectIds.filter((id) => validSubjectIds.includes(id)),
    [selection.selectedSubjectIds, validSubjectIds]
  )

  // Objek mata pelajaran yang muncul di menu Materi:
  // HANYA mapel yang ada di kelas murid DAN dipilih oleh murid
  const visibleSubjectsForMaterials = useMemo(() => {
    const seen = new Set<string>()
    const result: Array<{
      id: string
      nama: string
      className: string
      teacherName: string
    }> = []

    for (const row of classSubjectRows) {
      if (!activeSelectedSubjectIds.includes(row.subjectId)) continue
      if (seen.has(row.subjectId)) continue
      seen.add(row.subjectId)
      result.push({
        id: row.subjectId,
        nama: row.subjectName,
        className: row.className,
        teacherName: row.teacherName,
      })
    }

    return result
  }, [classSubjectRows, activeSelectedSubjectIds])

  const isLoading = loadingClass || loadingTeachings || loadingSubjects || loadingClasses

  return {
    currentClass,
    currentClassId,
    classSubjectRows,
    classSubjects,
    validSubjectIds,
    activeSelectedSubjectIds,
    visibleSubjectsForMaterials,
    selectedCount: activeSelectedSubjectIds.length,
    totalClassSubjectsCount: classSubjects.length,
    isLoading,
    isSelected: (subjectId: string) =>
      validSubjectIds.includes(subjectId) && selection.isSelected(subjectId),
    toggleSubject: selection.toggleSubject,
    selectSubject: selection.selectSubject,
    deselectSubject: selection.deselectSubject,
    selectAll: () => selection.selectAll(validSubjectIds),
    deselectAll: selection.deselectAll,
  }
}
