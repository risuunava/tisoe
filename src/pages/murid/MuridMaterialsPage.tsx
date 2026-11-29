import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  ExternalLink,
  FileText,
  SlidersHorizontal,
} from 'lucide-react'
import { FaGoogleDrive, FaYoutube } from 'react-icons/fa'
import { supabase } from '@/lib/supabase'
import { StudentEduLayout } from '@/components/StudentEduLayout'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { useStudentClassSubjects } from '@/hooks/useStudentClassSubjects'
import { cleanMaterialText, getMaterialAttachment } from '@/lib/materialFile'
import { DecorativeWave, type WaveVariant } from '@/components/DecorativeWave'
import type { Material } from '@/types/database'

const subjectWaveVariants: WaveVariant[] = [
  'blue',
  'earth',
  'green',
  'amber',
  'purple',
  'red',
  'cyan',
]

export function MuridMaterialsPage() {
  const [searchParams] = useSearchParams()
  const subjectParam = searchParams.get('subject')
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(subjectParam)
  const [search, setSearch] = useState('')

  const {
    currentClass,
    visibleSubjectsForMaterials,
    activeSelectedSubjectIds,
    totalClassSubjectsCount,
    isLoading: loadingSubjects,
  } = useStudentClassSubjects()

  const { data: materials = [], isLoading: loadingMaterials } = useQuery({
    queryKey: ['murid_materials'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('materials')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as Material[]
    },
  })

  // Pastikan jika mapel yang sedang terbuka tidak lagi dipilih murid, reset kembali ke step 1
  useEffect(() => {
    if (selectedSubjectId && !activeSelectedSubjectIds.includes(selectedSubjectId)) {
      setSelectedSubjectId(null)
    }
  }, [selectedSubjectId, activeSelectedSubjectIds])

  const selectedSubject = visibleSubjectsForMaterials.find((s) => s.id === selectedSubjectId)

  // Hitung jumlah materi hanya untuk mata pelajaran yang ada di kelas & dipilih murid
  const subjectMaterialCounts = visibleSubjectsForMaterials.map((s) => {
    const count = materials.filter((m) => m.subject_id === s.id).length
    return {
      ...s,
      materialCount: count,
    }
  })

  const filteredMaterials = materials.filter((m) => {
    if (m.subject_id !== selectedSubjectId) return false
    if (!search) return true
    return (
      m.judul.toLowerCase().includes(search.toLowerCase()) ||
      (m.isi && m.isi.toLowerCase().includes(search.toLowerCase()))
    )
  })

  const isLoading = loadingMaterials || loadingSubjects

  return (
    <StudentEduLayout>
      <div className="space-y-6">
        <Card>
          <CardHeader className="py-4 px-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border">
            <div>
              <div className="flex items-center gap-2">
                {selectedSubjectId && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSelectedSubjectId(null)
                      setSearch('')
                    }}
                    className="h-7 px-2 text-xs font-medium rounded-[2px]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 mr-1" />
                    <span>Kembali</span>
                  </Button>
                )}
                <CardTitle>
                  {selectedSubject ? selectedSubject.nama : 'Materi Pembelajaran'}
                </CardTitle>
              </div>
              <CardDescription className="mt-1">
                {selectedSubject
                  ? `Daftar modul materi dan bahan ajar untuk mata pelajaran ${selectedSubject.nama}.`
                  : 'Pilih mata pelajaran yang Anda ikuti untuk melihat modul materi yang tersedia.'}
              </CardDescription>
            </div>

            {selectedSubjectId && (
              <Input
                type="text"
                placeholder="Cari materi dalam mapel ini..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-8 w-60 text-xs rounded-[2px]"
              />
            )}
          </CardHeader>

          <CardContent className="p-5">
            {/* STEP 1: Pilihan Mata Pelajaran */}
            {!selectedSubjectId ? (
              <div>
                {isLoading ? (
                  <div className="py-12 text-center text-xs text-muted-foreground">
                    Memuat daftar materi dan mata pelajaran...
                  </div>
                ) : visibleSubjectsForMaterials.length === 0 ? (
                  <div className="py-12 px-4 text-center space-y-3">
                    <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-muted/60 text-foreground border border-border">
                      <BookOpen className="h-5 w-5" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-foreground">
                        {totalClassSubjectsCount === 0
                          ? 'Belum Ada Jadwal Mata Pelajaran untuk Kelas Anda'
                          : 'Belum Ada Mata Pelajaran yang Dipilih'}
                      </h3>
                      <p className="text-xs text-muted-foreground max-w-md mx-auto">
                        {totalClassSubjectsCount === 0
                          ? `Kelas ${currentClass?.nama || ''} belum memiliki mata pelajaran yang diplotkan oleh admin sekolah.`
                          : 'Anda belum memilih mata pelajaran yang diambil. Silakan pilih mata pelajaran di halaman Mata Pelajaran terlebih dahulu agar materi dapat ditampilkan.'}
                      </p>
                    </div>
                    {totalClassSubjectsCount > 0 && (
                      <div className="pt-2">
                        <Link to="/mapel">
                          <Button className="h-8 rounded-[3px] text-xs font-semibold bg-black text-white hover:bg-gray-800">
                            Pilih Mata Pelajaran Sekarang
                          </Button>
                        </Link>
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-border pb-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Mata Pelajaran Anda
                        </span>
                        <Badge
                          variant="secondary"
                          className="rounded-[2px] text-[10px] py-0 px-1.5 font-normal"
                        >
                          {visibleSubjectsForMaterials.length} Dipilih
                        </Badge>
                      </div>

                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-muted-foreground">
                          Hanya menampilkan mata pelajaran pilihan Anda di kelas{' '}
                          {currentClass?.nama || ''}
                        </span>
                        <span className="text-muted-foreground">·</span>
                        <Link
                          to="/mapel"
                          className="inline-flex items-center gap-1 font-medium text-black hover:underline"
                        >
                          <SlidersHorizontal className="h-3 w-3" />
                          <span>Ubah Pilihan</span>
                        </Link>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {subjectMaterialCounts.map((s, idx) => {
                        const waveVariant = subjectWaveVariants[idx % subjectWaveVariants.length]
                        return (
                          <button
                            type="button"
                            key={s.id}
                            onClick={() => {
                              setSelectedSubjectId(s.id)
                              setSearch('')
                            }}
                            className="relative overflow-hidden flex flex-col justify-between text-left rounded-[3px] border border-border bg-white p-4 hover:border-black transition-colors group"
                          >
                            <div className="relative z-10">
                              <div className="flex items-center justify-between">
                                <Badge
                                  variant="secondary"
                                  className="rounded-[2px] text-[10px] py-0 px-1.5 font-normal"
                                >
                                  {s.className}
                                </Badge>
                                <span className="text-[11px] text-muted-foreground font-medium">
                                  {s.materialCount} Materi
                                </span>
                              </div>
                              <h2 className="mt-2.5 text-sm font-bold text-foreground group-hover:text-black">
                                {s.nama}
                              </h2>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {s.teacherName}
                              </p>
                            </div>

                            {/* Background Brush / Wave Organik Beragam (Konsep 70:15:15) */}
                            <DecorativeWave
                              variant={waveVariant}
                              className="absolute -right-2 bottom-0 w-28 h-20 sm:w-32 sm:h-22 opacity-75 group-hover:opacity-100 group-hover:scale-105 transition-all duration-300"
                            />

                            <div className="relative z-10 mt-4 flex items-center justify-between border-t border-border/80 pt-2 text-xs font-medium text-muted-foreground group-hover:text-black bg-white/70 backdrop-blur-[2px]">
                              <span>Buka Materi</span>
                              <ArrowRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* STEP 2: Daftar Materi untuk Mapel Terpilih */
              <div className="space-y-4">
                {filteredMaterials.length === 0 ? (
                  <div className="py-12 text-center">
                    <p className="text-xs text-muted-foreground">
                      Belum ada materi untuk mata pelajaran ini.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedSubjectId(null)}
                      className="mt-3 rounded-[2px]"
                    >
                      Pilih Mata Pelajaran Lain
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4">
                    {filteredMaterials.map((m) => {
                      const attachment = getMaterialAttachment(m)
                      const cleanText = cleanMaterialText(m.isi)

                      return (
                        <div
                          key={m.id}
                          className="rounded-[3px] border border-border bg-white p-4 space-y-2.5"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 border-b border-border pb-2.5">
                            <div className="flex items-center gap-2">
                              <Badge
                                variant="default"
                                className="rounded-[2px] text-[10px] py-0 px-1.5 font-normal"
                              >
                                {selectedSubject?.nama || 'Materi'}
                              </Badge>
                              <h2 className="text-xs sm:text-sm font-bold text-foreground">
                                {m.judul}
                              </h2>
                            </div>
                            <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {new Date(m.created_at).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                          </div>

                          {cleanText && (
                            <p className="text-xs text-muted-foreground whitespace-pre-line leading-relaxed">
                              {cleanText}
                            </p>
                          )}

                          {/* Tombol Akses Berkas / Google Drive & Video YouTube */}
                          {(attachment || m.youtube_url) && (
                            <div className="pt-1.5 flex flex-wrap items-center gap-2">
                              {attachment && (
                                <a
                                  href={attachment.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-2 rounded-[3px] border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-semibold text-black hover:bg-black hover:text-white transition-all group shadow-2xs"
                                >
                                  {attachment.isDriveLink ? (
                                    <FaGoogleDrive className="h-4 w-4 text-emerald-600 group-hover:text-white transition-colors" />
                                  ) : (
                                    <FileText className="h-4 w-4 text-gray-700 group-hover:text-white transition-colors" />
                                  )}
                                  <span>
                                    {attachment.isDriveLink
                                      ? `Buka Dokumen Google Drive`
                                      : `Unduh / Buka Berkas`}
                                    {attachment.name ? ` (${attachment.name})` : ''}
                                  </span>
                                  <ExternalLink className="h-3.5 w-3.5 ml-1 opacity-70 group-hover:opacity-100" />
                                </a>
                              )}

                              {m.youtube_url && (
                                <a
                                  href={m.youtube_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-2 rounded-[3px] border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-semibold text-black hover:bg-black hover:text-white transition-all group shadow-2xs"
                                >
                                  <FaYoutube className="h-4 w-4 text-red-600 group-hover:text-white transition-colors" />
                                  <span>Tonton Video YouTube</span>
                                  <ExternalLink className="h-3.5 w-3.5 ml-1 opacity-70 group-hover:opacity-100" />
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </StudentEduLayout>
  )
}
