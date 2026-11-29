import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  HelpCircle,
  UserCheck,
  type LucideIcon,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { StudentEduLayout } from '@/components/StudentEduLayout'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DecorativeWave } from '@/components/DecorativeWave'
import { cn } from '@/lib/utils'
import { useStudentClassSubjects } from '@/hooks/useStudentClassSubjects'
import type {
  Assignment,
  Attendance,
  ClassItem,
  Material,
  Quiz,
  Subject,
} from '@/types/database'

type ActivityType = 'materi' | 'tugas' | 'kuis' | 'absen'

interface ActivityItem {
  key: string
  type: ActivityType
  title: string
  date: Date
  meta: string
  href: string
}

const ACTIVITY_META: Record<
  ActivityType,
  { label: string; icon: LucideIcon; boxClass: string }
> = {
  materi: { label: 'Materi', icon: BookOpen, boxClass: 'border-blue-200 bg-blue-50 text-blue-600' },
  tugas: {
    label: 'Tugas',
    icon: ClipboardList,
    boxClass: 'border-amber-200 bg-amber-50 text-amber-600',
  },
  kuis: {
    label: 'Kuis',
    icon: HelpCircle,
    boxClass: 'border-purple-200 bg-purple-50 text-purple-600',
  },
  absen: {
    label: 'Absensi',
    icon: UserCheck,
    boxClass: 'border-emerald-200 bg-emerald-50 text-emerald-600',
  },
}

const DATE_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})
const TIME_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
})
const DATE_TIME_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

function toDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatDateLabel(date: Date): string {
  return DATE_FORMATTER.format(date)
}

function formatTime(value?: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : TIME_FORMATTER.format(date)
}

function formatDateTime(value?: string | null): string {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '-' : DATE_TIME_FORMATTER.format(date)
}

function summarize(items: ActivityItem[]): string {
  const counts: Partial<Record<ActivityType, number>> = {}
  for (const item of items) {
    counts[item.type] = (counts[item.type] ?? 0) + 1
  }
  return Object.entries(counts)
    .map(([type, count]) => `${ACTIVITY_META[type as ActivityType].label} ${count}`)
    .join(' · ')
}

function ActivityRow({ item }: { item: ActivityItem }) {
  const { label, icon: Icon, boxClass } = ACTIVITY_META[item.type]
  return (
    <Link
      to={item.href}
      className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40"
    >
      <div
        className={cn(
          'flex size-9 shrink-0 items-center justify-center rounded-[3px] border',
          boxClass
        )}
      >
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-foreground">{item.title}</p>
        <p className="truncate text-[11px] text-muted-foreground">{item.meta}</p>
      </div>
      <Badge
        variant="secondary"
        className="shrink-0 rounded-[2px] py-0 px-1.5 text-[10px] font-normal"
      >
        {label}
      </Badge>
      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
    </Link>
  )
}

export function MuridSubjectClassPage() {
  const { subjectId = '' } = useParams()
  const {
    currentClassId,
    classSubjects,
    isLoading: loadingContext,
    selectSubject,
  } = useStudentClassSubjects()
  const classId = currentClassId
  const isSubjectAvailable = classSubjects.some((row) => row.subjectId === subjectId)

  const [openKeys, setOpenKeys] = useState<string[]>([])

  useEffect(() => {
    if (classId && isSubjectAvailable) selectSubject(subjectId)
  }, [classId, isSubjectAvailable, subjectId, selectSubject])

  const { data: subjects = [] } = useQuery({
    queryKey: ['subjects'],
    queryFn: async () => {
      const { data, error } = await supabase.from('subjects').select('*').order('nama')
      if (error) throw error
      return data as Subject[]
    },
  })

  const { data: classes = [] } = useQuery({
    queryKey: ['classes'],
    queryFn: async () => {
      const { data, error } = await supabase.from('classes').select('*')
      if (error) throw error
      return data as ClassItem[]
    },
  })

  const { data: materials = [], isLoading: loadingMaterials } = useQuery({
    queryKey: ['murid_class_materials', subjectId, classId],
    queryFn: async () => {
      const { data: targets, error: targetErr } = await supabase
        .from('material_targets')
        .select('material_id')
        .eq('class_id', classId!)
      if (targetErr) throw targetErr
      const ids = (targets ?? []).map((t) => t.material_id)
      if (ids.length === 0) return []
      const { data, error } = await supabase
        .from('materials')
        .select('*')
        .eq('subject_id', subjectId)
        .eq('status', 'published')
        .in('id', ids)
      if (error) throw error
      return data as Material[]
    },
    enabled: Boolean(subjectId && classId),
  })

  const { data: assignments = [], isLoading: loadingAssignments } = useQuery({
    queryKey: ['murid_class_assignments', subjectId, classId],
    queryFn: async () => {
      const { data: targets, error: targetErr } = await supabase
        .from('assignment_targets')
        .select('assignment_id')
        .eq('class_id', classId!)
      if (targetErr) throw targetErr
      const ids = (targets ?? []).map((t) => t.assignment_id)
      if (ids.length === 0) return []
      const { data, error } = await supabase
        .from('assignments')
        .select('*')
        .eq('subject_id', subjectId)
        .in('id', ids)
      if (error) throw error
      return data as Assignment[]
    },
    enabled: Boolean(subjectId && classId),
  })

  const { data: quizzes = [], isLoading: loadingQuizzes } = useQuery({
    queryKey: ['murid_class_quizzes', subjectId, classId],
    queryFn: async () => {
      const { data: targets, error: targetErr } = await supabase
        .from('quiz_targets')
        .select('quiz_id')
        .eq('class_id', classId!)
      if (targetErr) throw targetErr
      const ids = (targets ?? []).map((t) => t.quiz_id)
      if (ids.length === 0) return []
      const { data, error } = await supabase
        .from('quizzes')
        .select('*')
        .eq('subject_id', subjectId)
        .in('id', ids)
      if (error) throw error
      return data as Quiz[]
    },
    enabled: Boolean(subjectId && classId),
  })

  const { data: attendances = [], isLoading: loadingAttendances } = useQuery({
    queryKey: ['murid_class_attendances', subjectId, classId],
    queryFn: async () => {
      const { data: targets, error: targetErr } = await supabase
        .from('attendance_targets')
        .select('attendance_id')
        .eq('class_id', classId!)
      if (targetErr) throw targetErr
      const ids = (targets ?? []).map((t) => t.attendance_id)
      if (ids.length === 0) return []
      const { data, error } = await supabase
        .from('attendances')
        .select('*')
        .eq('subject_id', subjectId)
        .in('id', ids)
      if (error) throw error
      return data as Attendance[]
    },
    enabled: Boolean(subjectId && classId),
  })

  const subject = subjects.find((s) => s.id === subjectId)
  const classInfo = classes.find((c) => c.id === classId)

  const activities = useMemo<ActivityItem[]>(() => {
    const list: ActivityItem[] = []

    for (const material of materials) {
      list.push({
        key: `materi-${material.id}`,
        type: 'materi',
        title: material.judul,
        date: new Date(material.publish_at ?? material.created_at),
        meta: material.isi ? 'Materi pembelajaran' : 'Materi',
        href: `/materi?subject=${subjectId}`,
      })
    }

    for (const assignment of assignments) {
      list.push({
        key: `tugas-${assignment.id}`,
        type: 'tugas',
        title: assignment.judul,
        date: new Date(assignment.created_at),
        meta: `Tenggat ${formatDateTime(assignment.deadline)}`,
        href: `/tugas?subject=${subjectId}`,
      })
    }

    for (const quiz of quizzes) {
      list.push({
        key: `kuis-${quiz.id}`,
        type: 'kuis',
        title: quiz.judul,
        date: new Date(quiz.created_at),
        meta: `${formatDateTime(quiz.open_at)} – ${formatDateTime(quiz.close_at)}`,
        href: `/tugas?subject=${subjectId}&tab=kuis`,
      })
    }

    for (const attendance of attendances) {
      list.push({
        key: `absen-${attendance.id}`,
        type: 'absen',
        title: attendance.judul,
        date: new Date(`${attendance.tanggal}T00:00:00`),
        meta: `${formatTime(attendance.jam_buka)} – ${formatTime(attendance.jam_tutup)}`,
        href: `/absen?subject=${subjectId}`,
      })
    }

    return list
  }, [materials, assignments, quizzes, attendances, subjectId])

  const groups = useMemo(() => {
    const map = new Map<string, { key: string; date: Date; items: ActivityItem[] }>()

    for (const activity of activities) {
      const key = toDateKey(activity.date)
      const existing = map.get(key)
      if (existing) {
        existing.items.push(activity)
      } else {
        map.set(key, { key, date: activity.date, items: [activity] })
      }
    }

    const result = Array.from(map.values())
    for (const group of result) {
      group.items.sort((a, b) => a.date.getTime() - b.date.getTime())
    }
    result.sort((a, b) => b.date.getTime() - a.date.getTime())
    return result
  }, [activities])

  useEffect(() => {
    if (groups.length === 0) return
    setOpenKeys((prev) => (prev.length > 0 ? prev : [groups[0].key]))
  }, [groups])

  function toggleGroup(key: string) {
    setOpenKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    )
  }

  const isLoading =
    loadingMaterials || loadingAssignments || loadingQuizzes || loadingAttendances

  if (loadingContext) {
    return (
      <StudentEduLayout>
        <Card>
          <CardContent className="py-12 text-center text-xs text-muted-foreground">
            Memuat data kelas...
          </CardContent>
        </Card>
      </StudentEduLayout>
    )
  }

  if (!classId || !isSubjectAvailable) {
    return (
      <StudentEduLayout>
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-full border border-border bg-muted/60">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-foreground">
                {!classId ? 'Anda belum terdaftar di kelas' : 'Mata pelajaran belum tersedia'}
              </p>
              <p className="max-w-md text-xs text-muted-foreground">
                {!classId
                  ? 'Pilih kelas terlebih dahulu di halaman Home agar materi, tugas, kuis, dan absensi dapat ditampilkan.'
                  : 'Mata pelajaran ini belum diplot untuk kelas Anda. Hubungi admin atau guru.'}
              </p>
            </div>
            <Link to={!classId ? '/' : '/mapel'}>
              <Button className="h-8 rounded-[3px] text-xs font-semibold bg-black text-white hover:bg-gray-800">
                {!classId ? 'Ke Home' : 'Kembali ke Mapel'}
              </Button>
            </Link>
          </CardContent>
        </Card>
      </StudentEduLayout>
    )
  }

  return (
    <StudentEduLayout>
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Link
            to="/mapel"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Mapel</span>
          </Link>
        </div>

        <Card>
          <CardHeader className="relative overflow-hidden border-b border-border px-5 py-4">
            <DecorativeWave
              variant="blue"
              className="pointer-events-none absolute -right-2 -bottom-2 w-36 h-20 opacity-40"
            />
            <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>{subject?.nama ?? 'Mata Pelajaran'}</CardTitle>
                <CardDescription className="mt-1">
                  {classInfo ? `Kelas ${classInfo.nama}` : 'Kelas terpilih'}
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="secondary" className="rounded-[2px] text-[10px] font-normal">
                  {materials.length} Materi
                </Badge>
                <Badge variant="secondary" className="rounded-[2px] text-[10px] font-normal">
                  {assignments.length} Tugas
                </Badge>
                <Badge variant="secondary" className="rounded-[2px] text-[10px] font-normal">
                  {quizzes.length} Kuis
                </Badge>
                <Badge variant="secondary" className="rounded-[2px] text-[10px] font-normal">
                  {attendances.length} Absensi
                </Badge>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-5">
            {isLoading ? (
              <div className="py-12 text-center text-xs text-muted-foreground">
                Memuat aktivitas kelas...
              </div>
            ) : groups.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted-foreground">
                Belum ada materi, tugas, kuis, atau absensi untuk kelas ini.
              </div>
            ) : (
              <div className="space-y-3">
                {groups.map((group) => {
                  const open = openKeys.includes(group.key)
                  return (
                    <div
                      key={group.key}
                      className="overflow-hidden rounded-[3px] border border-border bg-white"
                    >
                      <button
                        type="button"
                        onClick={() => toggleGroup(group.key)}
                        aria-expanded={open}
                        className="flex w-full items-center justify-between gap-3 bg-muted/40 px-4 py-3 text-left transition-colors hover:bg-muted"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex size-9 shrink-0 items-center justify-center rounded-[3px] border border-border bg-white text-foreground">
                            <CalendarDays className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-foreground sm:text-sm">
                              {formatDateLabel(group.date)}
                            </p>
                            <p className="truncate text-[11px] text-muted-foreground">
                              {group.items.length} aktivitas · {summarize(group.items)}
                            </p>
                          </div>
                        </div>
                        <ChevronDown
                          className={cn(
                            'h-4 w-4 shrink-0 text-muted-foreground transition-transform',
                            open && 'rotate-180'
                          )}
                        />
                      </button>

                      {open && (
                        <div className="divide-y divide-border">
                          {group.items.map((item) => (
                            <ActivityRow key={item.key} item={item} />
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </StudentEduLayout>
  )
}
