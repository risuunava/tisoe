import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Info, School, UserCheck } from 'lucide-react'
import { StudentEduLayout } from '@/components/StudentEduLayout'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DecorativeWave, type WaveVariant } from '@/components/DecorativeWave'
import { useStudentClassSubjects } from '@/hooks/useStudentClassSubjects'

const subjectWaveVariants: WaveVariant[] = [
  'blue',
  'earth',
  'green',
  'amber',
  'purple',
  'red',
  'cyan',
]

export function MuridSubjectsPage() {
  const { currentClass, classSubjects, isLoading, selectSubject } = useStudentClassSubjects()
  const navigate = useNavigate()

  function handleCardClick(subjectId: string) {
    selectSubject(subjectId)
    navigate(`/mapel/${subjectId}`)
  }

  return (
    <StudentEduLayout>
      <div className="space-y-6">
        <Card>
          <CardHeader className="py-4 px-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border">
            <div>
              <div className="flex items-center gap-2">
                <CardTitle>Mata Pelajaran</CardTitle>
                <Badge
                  variant="secondary"
                  className="rounded-[2px] font-normal text-[10px] py-0 px-2"
                >
                  {currentClass ? `${classSubjects.length} mapel` : 'Belum ada kelas'}
                </Badge>
              </div>
              <CardDescription className="mt-1">
                Mata pelajaran yang diplot untuk kelas Anda. Klik kartu untuk membuka materi,
                tugas, kuis, dan absensi.
              </CardDescription>
            </div>

            {currentClass && (
              <Badge variant="outline" className="rounded-[2px] font-normal gap-1.5 py-1">
                <School className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Kelas: {currentClass.nama}</span>
              </Badge>
            )}
          </CardHeader>

          <CardContent className="p-5">
            {isLoading ? (
              <div className="py-10 text-center text-xs text-muted-foreground">
                Memuat data mata pelajaran...
              </div>
            ) : !currentClass ? (
              <div className="flex flex-col items-center gap-3 py-12 text-center">
                <div className="flex size-12 items-center justify-center rounded-full border border-border bg-muted/60">
                  <School className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-bold text-foreground">Anda belum terdaftar di kelas</p>
                  <p className="max-w-md text-xs text-muted-foreground">
                    Pilih kelas terlebih dahulu di halaman Home agar mata pelajaran Anda muncul di
                    sini.
                  </p>
                </div>
                <Link to="/">
                  <Button className="h-8 rounded-[3px] text-xs font-semibold bg-black text-white hover:bg-gray-800">
                    Ke Home
                  </Button>
                </Link>
              </div>
            ) : classSubjects.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted-foreground">
                Belum ada mata pelajaran yang diplot untuk kelas {currentClass.nama}. Hubungi admin
                atau guru.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {classSubjects.map((subject, idx) => {
                  const waveVariant = subjectWaveVariants[idx % subjectWaveVariants.length]
                  return (
                    <button
                      type="button"
                      key={subject.subjectId}
                      onClick={() => handleCardClick(subject.subjectId)}
                      className="relative overflow-hidden flex flex-col justify-between text-left rounded-[3px] border border-border bg-white p-4 transition-colors group hover:border-black"
                    >
                      <div className="relative z-10 w-full">
                        <div className="flex items-center justify-between gap-2">
                          <Badge
                            variant="secondary"
                            className="rounded-[2px] text-[10px] py-0 px-1.5 font-normal"
                          >
                            {subject.className}
                          </Badge>
                          <span className="flex min-w-0 items-center gap-1 text-[10px] text-muted-foreground">
                            <UserCheck className="h-3 w-3 shrink-0" />
                            <span className="truncate">{subject.teacherName}</span>
                          </span>
                        </div>

                        <h2 className="mt-2.5 text-sm font-bold text-foreground group-hover:text-black">
                          {subject.subjectName}
                        </h2>
                        <p className="mt-1 truncate text-xs text-muted-foreground">
                          Materi, tugas, kuis &amp; absensi
                        </p>
                      </div>

                      <DecorativeWave
                        variant={waveVariant}
                        className="pointer-events-none absolute -right-2 bottom-0 w-28 h-20 sm:w-32 sm:h-22 opacity-75 group-hover:opacity-100 group-hover:scale-105 transition-all duration-300"
                      />

                      <div className="relative z-10 mt-4 flex w-full items-center justify-between border-t border-border/80 pt-2 text-xs font-medium text-muted-foreground group-hover:text-black bg-white/70 backdrop-blur-[2px]">
                        <span>Masuk Kelas</span>
                        <ArrowRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
                      </div>
                    </button>
                  )
                })}
              </div>
            )}

            {currentClass && classSubjects.length > 0 && (
              <div className="mt-5 flex items-start gap-2.5 rounded-md border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
                <p>
                  Mata pelajaran mengikuti kelas terdaftar Anda. Jika perlu mengganti kelas,
                  gunakan menu <span className="font-medium text-foreground">Home</span>.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </StudentEduLayout>
  )
}
