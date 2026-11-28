import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, School, UserCheck } from 'lucide-react'
import { StudentEduLayout } from '@/components/StudentEduLayout'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { DecorativeWave } from '@/components/DecorativeWave'
import { useStudentClassSubjects } from '@/hooks/useStudentClassSubjects'

export function MuridSubjectsPage() {
  const {
    currentClass,
    currentClassId,
    classSubjectRows,
    selectedCount,
    totalClassSubjectsCount,
    isLoading,
    isSelected,
    toggleSubject,
    selectAll,
    deselectAll,
  } = useStudentClassSubjects()

  const allSelectedInList =
    classSubjectRows.length > 0 && classSubjectRows.every((r) => isSelected(r.subjectId))

  function handleHeaderCheckboxToggle() {
    if (allSelectedInList) {
      deselectAll()
    } else {
      selectAll()
    }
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
                  {selectedCount} dari {totalClassSubjectsCount} Dipilih
                </Badge>
              </div>
              <CardDescription className="mt-1">
                Pilih mata pelajaran yang Anda ikuti. Mata pelajaran yang dipilih akan ditampilkan di menu Materi.
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {currentClass && (
                <Badge variant="outline" className="rounded-[2px] font-normal gap-1.5 py-1">
                  <School className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Kelas: {currentClass.nama}</span>
                </Badge>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={selectAll}
                className="h-7 text-xs rounded-[3px] px-2.5"
                disabled={classSubjectRows.length === 0}
              >
                Pilih Semua
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={deselectAll}
                className="h-7 text-xs rounded-[3px] px-2.5 text-muted-foreground hover:text-foreground"
                disabled={selectedCount === 0}
              >
                Batal Semua
              </Button>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-10 text-center text-xs text-muted-foreground">
                Memuat data mata pelajaran...
              </div>
            ) : !currentClassId ? (
              <div className="p-10 text-center text-xs text-muted-foreground">
                Anda belum terdaftar dalam kelas mana pun. Silakan pilih kelas melalui halaman Home terlebih dahulu.
              </div>
            ) : classSubjectRows.length === 0 ? (
              <div className="p-10 text-center text-xs text-muted-foreground">
                Belum ada jadwal atau mata pelajaran yang diplotkan untuk kelas {currentClass?.nama || 'Anda'}.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-border hover:bg-transparent">
                    <TableHead className="w-10 text-center">
                      <input
                        type="checkbox"
                        checked={allSelectedInList}
                        onChange={handleHeaderCheckboxToggle}
                        className="h-3.5 w-3.5 rounded-[2px] border-gray-300 text-black focus:ring-black cursor-pointer"
                        aria-label="Pilih semua mata pelajaran"
                      />
                    </TableHead>
                    <TableHead className="w-12 text-center text-xs">No</TableHead>
                    <TableHead className="text-xs">Mata Pelajaran</TableHead>
                    <TableHead className="text-xs">Kelas</TableHead>
                    <TableHead className="text-xs">Guru Pengampu</TableHead>
                    <TableHead className="text-xs text-center">Status</TableHead>
                    <TableHead className="w-24 text-right text-xs pr-4">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {classSubjectRows.map((row, idx) => {
                    const checked = isSelected(row.subjectId)
                    return (
                      <TableRow
                        key={row.id}
                        className={`border-b border-border transition-colors cursor-pointer ${
                          checked ? 'bg-muted/40 font-medium' : 'hover:bg-muted/20'
                        }`}
                        onClick={() => toggleSubject(row.subjectId)}
                      >
                        <TableCell
                          className="text-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSubject(row.subjectId)}
                            className="h-3.5 w-3.5 rounded-[2px] border-gray-300 text-black focus:ring-black cursor-pointer"
                            aria-label={`Pilih ${row.subjectName}`}
                          />
                        </TableCell>
                        <TableCell className="text-center font-mono text-muted-foreground text-xs">
                          {idx + 1}
                        </TableCell>
                        <TableCell className="font-semibold text-foreground text-xs">
                          <div className="flex items-center gap-2">
                            <BookOpen className="h-3.5 w-3.5 text-muted-foreground" />
                            <span>{row.subjectName}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {row.className}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          <div className="flex items-center gap-1.5">
                            <UserCheck className="h-3.5 w-3.5 text-muted-foreground" />
                            <span>{row.teacherName}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-center">
                          {checked ? (
                            <Badge className="rounded-[2px] bg-black text-white text-[10px] py-0 px-2 font-normal">
                              Dipilih
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="rounded-[2px] text-muted-foreground border-border text-[10px] py-0 px-2 font-normal"
                            >
                              Belum Dipilih
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell
                          className="text-right text-xs pr-4"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Button
                            type="button"
                            size="sm"
                            variant={checked ? 'outline' : 'default'}
                            className="h-7 text-xs rounded-[3px] px-2.5"
                            onClick={() => toggleSubject(row.subjectId)}
                          >
                            {checked ? 'Batal' : 'Pilih'}
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}

            {/* Banner status pilihan & shortcut ke menu materi */}
            <div className="relative overflow-hidden p-4 border-t border-border bg-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <DecorativeWave
                variant="cyan"
                className="absolute -right-2 -bottom-2 w-36 h-20 opacity-45 pointer-events-none"
              />
              <div className="relative z-10 text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">
                  {selectedCount} dari {totalClassSubjectsCount} mata pelajaran dipilih.
                </span>{' '}
                Hanya mata pelajaran yang Anda pilih di sini yang akan muncul di menu Materi.
              </div>
              <Link to="/materi" className="relative z-10">
                <Button className="h-8 rounded-[3px] text-xs font-semibold bg-black text-white hover:bg-gray-800">
                  <span>Lihat Materi ({selectedCount})</span>
                  <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </StudentEduLayout>
  )
}
