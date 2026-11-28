import { useState, type ChangeEvent, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Check,
  ExternalLink,
  FileText,
  FileUp,
  Paperclip,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { FaGoogleDrive, FaYoutube } from 'react-icons/fa'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { Layout } from '@/components/Layout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  cleanMaterialText,
  encodeMaterialTextWithAttachment,
  getMaterialAttachment,
  uploadMaterialFile,
  type MaterialAttachment,
} from '@/lib/materialFile'
import type {
  ClassItem,
  Material,
  Subject,
  TeachingAssignment,
} from '@/types/database'

export function GuruMaterialsPage() {
  const { profile } = useAuth()
  const qc = useQueryClient()

  // State form
  const [editingMaterialId, setEditingMaterialId] = useState<string | null>(null)
  const [judul, setJudul] = useState('')
  const [isi, setIsi] = useState('')
  const [youtubeUrl, setYoutubeUrl] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [selectedClasses, setSelectedClasses] = useState<string[]>([])
  const [status, setStatus] = useState<'published' | 'draft'>('published')

  // State Lampiran Berkas / Google Drive
  const [fileMode, setFileMode] = useState<'link' | 'upload'>('link')
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [filterSubjectId, setFilterSubjectId] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [driveLink, setDriveLink] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [existingAttachment, setExistingAttachment] = useState<MaterialAttachment | null>(null)
  const [uploadingFile, setUploadingFile] = useState(false)

  const { data: teachings = [] } = useQuery({
    queryKey: ['my_teachings', profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('teaching_assignments')
        .select('*')
        .eq('teacher_id', profile!.id)
      if (error) throw error
      return data as TeachingAssignment[]
    },
    enabled: Boolean(profile),
  })

  const { data: classes = [] } = useQuery({
    queryKey: ['classes'],
    queryFn: async () => {
      const { data, error } = await supabase.from('classes').select('*').order('nama')
      if (error) throw error
      return data as ClassItem[]
    },
  })

  const { data: subjects = [] } = useQuery({
    queryKey: ['subjects'],
    queryFn: async () => {
      const { data, error } = await supabase.from('subjects').select('*').order('nama')
      if (error) throw error
      return data as Subject[]
    },
  })

  const { data: materials = [] } = useQuery({
    queryKey: ['guru_materials', profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('materials')
        .select('*')
        .eq('teacher_id', profile!.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as Material[]
    },
    enabled: Boolean(profile),
  })

  const { data: allTargets = [] } = useQuery({
    queryKey: ['all_material_targets'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('material_targets')
        .select('material_id, class_id')
      if (error) throw error
      return data as Array<{ material_id: string; class_id: string }>
    },
  })

  const mySubjectIds = new Set(teachings.map((t) => t.subject_id))
  const myClassIds = new Set(teachings.map((t) => t.class_id))
  const availableSubjects =
    mySubjectIds.size > 0
      ? subjects.filter((s) => mySubjectIds.has(s.id))
      : subjects
  const availableClasses =
    myClassIds.size > 0 ? classes.filter((c) => myClassIds.has(c.id)) : classes

  const classMap = new Map(classes.map((c) => [c.id, c.nama]))
  const subjectMap = new Map(subjects.map((s) => [s.id, s.nama]))

  function toggleClass(id: string) {
    setSelectedClasses((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  function handleFileSelection(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) {
      setSelectedFile(file)
      setExistingAttachment(null)
    }
  }

  function removeAttachment() {
    setDriveLink('')
    setSelectedFile(null)
    setExistingAttachment(null)
  }

  function cancelEdit() {
    setEditingMaterialId(null)
    setJudul('')
    setIsi('')
    setYoutubeUrl('')
    setSubjectId('')
    setSelectedClasses([])
    setStatus('published')
    setDriveLink('')
    setSelectedFile(null)
    setExistingAttachment(null)
    setFileMode('link')
    setIsFormOpen(false)
  }

  async function startEdit(m: Material) {
    setIsFormOpen(true)
    setEditingMaterialId(m.id)
    setJudul(m.judul)
    setIsi(cleanMaterialText(m.isi))
    setYoutubeUrl(m.youtube_url || '')
    setSubjectId(m.subject_id)
    setStatus(m.status)

    // Deteksi lampiran berkas yang sudah ada
    const att = getMaterialAttachment(m)
    setExistingAttachment(att)
    if (att) {
      if (att.isDriveLink || att.url.startsWith('http')) {
        setDriveLink(att.url)
        setFileMode('link')
      } else {
        setFileMode('upload')
      }
    } else {
      setDriveLink('')
      setSelectedFile(null)
    }

    // Ambil target kelas saat ini
    const { data: targets } = await supabase
      .from('material_targets')
      .select('class_id')
      .eq('material_id', m.id)

    setSelectedClasses(targets ? targets.map((t) => t.class_id) : [])

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function prepareAttachment(): Promise<{ url: string; name: string } | null> {
    if (fileMode === 'upload' && selectedFile) {
      setUploadingFile(true)
      try {
        return await uploadMaterialFile(selectedFile)
      } finally {
        setUploadingFile(false)
      }
    }

    if (fileMode === 'link' && driveLink.trim()) {
      const isDrive =
        driveLink.includes('drive.google.com') ||
        driveLink.includes('docs.google.com') ||
        driveLink.includes('sheets.google.com') ||
        driveLink.includes('slides.google.com')
      return {
        url: driveLink.trim(),
        name: isDrive ? 'Google Drive Dokumen' : 'Tautan Dokumen',
      }
    }

    if (existingAttachment) {
      return {
        url: existingAttachment.url,
        name: existingAttachment.name,
      }
    }

    return null
  }

  const createMaterial = useMutation({
    mutationFn: async (e: FormEvent) => {
      e.preventDefault()
      if (selectedClasses.length === 0) {
        throw new Error('Pilih minimal 1 kelas tujuan.')
      }

      const fileAtt = await prepareAttachment()
      const finalIsi = encodeMaterialTextWithAttachment(isi.trim(), fileAtt)

      const payload: Record<string, unknown> = {
        judul: judul.trim(),
        isi: finalIsi || null,
        youtube_url: youtubeUrl.trim() || null,
        file_url: fileAtt?.url || null,
        file_name: fileAtt?.name || null,
        subject_id: subjectId,
        teacher_id: profile!.id,
        status,
      }

      let createdMaterialId: string | null = null

      try {
        const { data: mat, error } = await supabase
          .from('materials')
          .insert(payload)
          .select()
          .single()

        if (error) throw error
        createdMaterialId = mat.id
      } catch (err: unknown) {
        // Fallback bila kolom file_url belum ada di remote DB
        const msg = (err as Error)?.message || ''
        if (msg.includes('file_url') || msg.includes('schema cache')) {
          delete payload.file_url
          delete payload.file_name
          const { data: mat, error: retryErr } = await supabase
            .from('materials')
            .insert(payload)
            .select()
            .single()
          if (retryErr) throw retryErr
          createdMaterialId = mat.id
        } else {
          throw err
        }
      }

      if (!createdMaterialId) throw new Error('Gagal membuat materi.')

      const targets = selectedClasses.map((cid) => ({
        material_id: createdMaterialId,
        class_id: cid,
      }))
      const { error: targetErr } = await supabase
        .from('material_targets')
        .insert(targets)
      if (targetErr) throw targetErr
    },
    onSuccess: () => {
      cancelEdit()
      setIsFormOpen(false)
      qc.invalidateQueries({ queryKey: ['guru_materials'] })
      qc.invalidateQueries({ queryKey: ['all_material_targets'] })
    },
  })

  const updateMaterial = useMutation({
    mutationFn: async (e: FormEvent) => {
      e.preventDefault()
      if (!editingMaterialId) return
      if (selectedClasses.length === 0) {
        throw new Error('Pilih minimal 1 kelas tujuan.')
      }

      const fileAtt = await prepareAttachment()
      const finalIsi = encodeMaterialTextWithAttachment(isi.trim(), fileAtt)

      const payload: Record<string, unknown> = {
        judul: judul.trim(),
        isi: finalIsi || null,
        youtube_url: youtubeUrl.trim() || null,
        file_url: fileAtt?.url || null,
        file_name: fileAtt?.name || null,
        subject_id: subjectId,
        status,
      }

      try {
        const { error } = await supabase
          .from('materials')
          .update(payload)
          .eq('id', editingMaterialId)

        if (error) throw error
      } catch (err: unknown) {
        const msg = (err as Error)?.message || ''
        if (msg.includes('file_url') || msg.includes('schema cache')) {
          delete payload.file_url
          delete payload.file_name
          const { error: retryErr } = await supabase
            .from('materials')
            .update(payload)
            .eq('id', editingMaterialId)
          if (retryErr) throw retryErr
        } else {
          throw err
        }
      }

      // Hapus target lama dan perbarui dengan kelas tujuan baru
      const { error: delErr } = await supabase
        .from('material_targets')
        .delete()
        .eq('material_id', editingMaterialId)
      if (delErr) throw delErr

      const targets = selectedClasses.map((cid) => ({
        material_id: editingMaterialId,
        class_id: cid,
      }))
      const { error: targetErr } = await supabase
        .from('material_targets')
        .insert(targets)
      if (targetErr) throw targetErr
    },
    onSuccess: () => {
      cancelEdit()
      setIsFormOpen(false)
      qc.invalidateQueries({ queryKey: ['guru_materials'] })
      qc.invalidateQueries({ queryKey: ['all_material_targets'] })
    },
  })

  const deleteMaterial = useMutation({
    mutationFn: async (id: string) => {
      if (!window.confirm('Apakah Anda yakin ingin menghapus materi ini?')) return
      const { error } = await supabase.from('materials').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      if (editingMaterialId) cancelEdit()
      qc.invalidateQueries({ queryKey: ['guru_materials'] })
      qc.invalidateQueries({ queryKey: ['all_material_targets'] })
    },
  })

  const isEditing = Boolean(editingMaterialId)
  const isPending = createMaterial.isPending || updateMaterial.isPending || uploadingFile
  const formError = createMaterial.error || updateMaterial.error

  const filteredMaterials = materials.filter((m) => {
    const matchSubject = !filterSubjectId || m.subject_id === filterSubjectId
    const matchSearch =
      !searchQuery.trim() ||
      m.judul.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (m.isi && m.isi.toLowerCase().includes(searchQuery.toLowerCase()))
    return matchSubject && matchSearch
  })

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header Halaman dengan Tombol Aksi Utama */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-base font-bold text-foreground">Materi Pembelajaran</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Kelola dan bagikan materi pembelajaran (video, berkas, atau tautan Google Drive) ke kelas Anda.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => {
              if (isFormOpen && isEditing) {
                cancelEdit()
              } else {
                setIsFormOpen(!isFormOpen)
              }
            }}
            className="h-8 rounded-[3px] text-xs font-semibold bg-black text-white hover:bg-gray-800 shrink-0 self-start sm:self-auto"
          >
            {isFormOpen ? (
              <>
                <X className="h-3.5 w-3.5 mr-1.5" />
                <span>{isEditing ? 'Batal Edit' : 'Tutup Formulir'}</span>
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                <span>Buat Materi Baru</span>
              </>
            )}
          </Button>
        </div>

        {/* Card Form: Buat / Edit Materi (Hanya Muncul Jika isFormOpen Aktif) */}
        {isFormOpen && (
          <Card className={isEditing ? 'border-black ring-1 ring-black/10' : ''}>
            <CardHeader className="py-3 px-4 border-b border-border">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CardTitle className="text-xs font-semibold">
                    {isEditing ? 'Edit Materi Pembelajaran' : 'Buat Materi Baru'}
                  </CardTitle>
                  {isEditing && (
                    <Badge variant="secondary" className="rounded-[2px] text-[10px] py-0 px-1.5 font-normal">
                      Mode Edit
                    </Badge>
                  )}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={cancelEdit}
                  className="h-6 text-xs px-2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3 w-3 mr-1" />
                  <span>{isEditing ? 'Batal Edit' : 'Tutup'}</span>
                </Button>
              </div>
            </CardHeader>

          <CardContent className="p-4">
            <form onSubmit={isEditing ? updateMaterial.mutate : createMaterial.mutate} className="space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-foreground">Judul Materi</label>
                  <Input
                    placeholder="Contoh: Persamaan Linear Satu Variabel"
                    value={judul}
                    onChange={(e) => setJudul(e.target.value)}
                    className="h-8 rounded-[3px] text-xs"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-foreground">Mata Pelajaran</label>
                  <select
                    className="h-8 w-full rounded-[3px] border border-input bg-white px-2.5 text-xs text-foreground focus:outline-none focus:border-black"
                    value={subjectId}
                    onChange={(e) => setSubjectId(e.target.value)}
                    required
                  >
                    <option value="">Pilih Mata Pelajaran</option>
                    {availableSubjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nama}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-foreground">Ringkasan / Penjelasan Materi</label>
                <Textarea
                  rows={3}
                  placeholder="Tulis penjelasan materi, poin-poin penting, atau petunjuk belajar..."
                  value={isi}
                  onChange={(e) => setIsi(e.target.value)}
                  className="rounded-[3px] text-xs"
                />
              </div>

              {/* SECTION: File Lampiran / Tautan Google Drive */}
              <div className="space-y-2 rounded-[3px] border border-border bg-muted/20 p-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <FileUp className="h-3.5 w-3.5 text-black" />
                    <span>Lampiran Berkas / Google Drive (Opsional)</span>
                  </label>
                  <div className="flex items-center gap-1 bg-white p-0.5 rounded-[3px] border border-border self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setFileMode('link')}
                      className={`px-2.5 py-1 text-[11px] rounded-[2px] transition-all flex items-center gap-1 ${
                        fileMode === 'link'
                          ? 'bg-black text-white font-medium shadow-xs'
                          : 'text-muted-foreground hover:text-black'
                      }`}
                    >
                      <FaGoogleDrive className="h-3 w-3" />
                      <span>Tautan Google Drive</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFileMode('upload')}
                      className={`px-2.5 py-1 text-[11px] rounded-[2px] transition-all flex items-center gap-1 ${
                        fileMode === 'upload'
                          ? 'bg-black text-white font-medium shadow-xs'
                          : 'text-muted-foreground hover:text-black'
                      }`}
                    >
                      <Upload className="h-3 w-3" />
                      <span>Upload Berkas</span>
                    </button>
                  </div>
                </div>

                {fileMode === 'link' ? (
                  <div className="space-y-1">
                    <div className="relative">
                      <FaGoogleDrive className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-emerald-600" />
                      <Input
                        placeholder="https://drive.google.com/file/d/... atau https://docs.google.com/..."
                        value={driveLink}
                        onChange={(e) => {
                          setDriveLink(e.target.value)
                          if (e.target.value) setSelectedFile(null)
                        }}
                        className="h-8 rounded-[3px] text-xs bg-white pl-8"
                      />
                    </div>
                    <p className="text-[10px] text-muted-foreground">
                      Tempel tautan file/folder Google Drive. Pastikan akses sharing disetel ke <em>"Siapa saja yang memiliki link"</em>.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="file"
                        id="material-file-upload-input"
                        className="hidden"
                        onChange={handleFileSelection}
                        accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.zip"
                      />
                      <label
                        htmlFor="material-file-upload-input"
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[3px] border border-input bg-white text-xs font-medium text-foreground hover:bg-gray-50 cursor-pointer transition-colors shadow-2xs"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>{selectedFile || existingAttachment ? 'Ganti Berkas' : 'Pilih Berkas dari Perangkat'}</span>
                      </label>

                      {(selectedFile || existingAttachment) && (
                        <div className="flex items-center gap-1.5 text-xs text-foreground bg-white px-2.5 py-1 rounded-[2px] border border-border shadow-2xs">
                          <Paperclip className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="font-medium truncate max-w-[200px]">
                            {selectedFile ? selectedFile.name : existingAttachment?.name}
                          </span>
                          <button
                            type="button"
                            onClick={removeAttachment}
                            className="text-muted-foreground hover:text-destructive ml-1"
                            title="Hapus berkas ini"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                    <p className="text-[10px] text-muted-foreground">
                      Mendukung PDF, Word, PowerPoint, Excel, Gambar (maksimal 3.5 MB per berkas).
                    </p>
                  </div>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-foreground">
                    Tautan Video YouTube (opsional)
                  </label>
                  <Input
                    placeholder="https://youtube.com/watch?v=..."
                    value={youtubeUrl}
                    onChange={(e) => setYoutubeUrl(e.target.value)}
                    className="h-8 rounded-[3px] text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-foreground">Status</label>
                  <select
                    className="h-8 w-full rounded-[3px] border border-input bg-white px-2.5 text-xs text-foreground focus:outline-none focus:border-black"
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as 'published' | 'draft')
                    }
                  >
                    <option value="published">Langsung Terbitkan</option>
                    <option value="draft">Simpan sebagai Draft</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-foreground">
                  Publikasikan ke Kelas:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {availableClasses.map((c) => {
                    const checked = selectedClasses.includes(c.id)
                    return (
                      <Button
                        type="button"
                        key={c.id}
                        size="sm"
                        variant={checked ? 'default' : 'outline'}
                        onClick={() => toggleClass(c.id)}
                        className="h-7 rounded-[2px] text-xs px-2.5"
                      >
                        {c.nama}
                      </Button>
                    )
                  })}
                </div>
              </div>

              {formError && (
                <p className="text-xs text-destructive">
                  {(formError as Error).message}
                </p>
              )}

              <div className="flex items-center gap-2 pt-1">
                <Button
                  type="submit"
                  size="sm"
                  disabled={isPending}
                  className="rounded-[3px] h-8 text-xs font-semibold bg-black text-white hover:bg-gray-800"
                >
                  {isEditing ? (
                    <>
                      <Check className="h-3.5 w-3.5 mr-1" />
                      {isPending ? 'Menyimpan Perubahan...' : 'Simpan Perubahan'}
                    </>
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5 mr-1" />
                      {isPending ? 'Menyimpan...' : 'Simpan Materi'}
                    </>
                  )}
                </Button>

                {isEditing && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={cancelEdit}
                    className="rounded-[3px] h-8 text-xs"
                  >
                    Batal
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
        )}

        {/* Daftar Materi Guru */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Daftar Materi Anda ({filteredMaterials.length})
            </h2>

            {/* Quick Filter & Search Bar */}
            {materials.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  placeholder="Cari materi..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-7 w-40 sm:w-48 text-xs rounded-[3px]"
                />
                <select
                  className="h-7 rounded-[3px] border border-input bg-white px-2 text-xs text-foreground focus:outline-none focus:border-black"
                  value={filterSubjectId}
                  onChange={(e) => setFilterSubjectId(e.target.value)}
                >
                  <option value="">Semua Mapel</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {materials.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-xs text-muted-foreground space-y-3">
                <p>Belum ada materi pembelajaran yang dibuat.</p>
                <Button
                  type="button"
                  onClick={() => setIsFormOpen(true)}
                  className="h-8 rounded-[3px] text-xs font-semibold bg-black text-white hover:bg-gray-800"
                >
                  <Plus className="h-3.5 w-3.5 mr-1" />
                  Buat Materi Pertama Anda
                </Button>
              </CardContent>
            </Card>
          ) : filteredMaterials.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-xs text-muted-foreground">
                Tidak ada materi yang sesuai dengan pencarian atau filter Anda.
              </CardContent>
            </Card>
          ) : (
            filteredMaterials.map((m) => {
              const materialTargetClassNames = allTargets
                .filter((t) => t.material_id === m.id)
                .map((t) => classMap.get(t.class_id))
                .filter(Boolean)

              const isItemEditing = editingMaterialId === m.id
              const attachment = getMaterialAttachment(m)
              const cleanText = cleanMaterialText(m.isi)

              return (
                <Card
                  key={m.id}
                  className={
                    isItemEditing
                      ? 'border-black ring-1 ring-black/10 bg-slate-50/50'
                      : ''
                  }
                >
                  <CardContent className="flex items-start justify-between gap-4 p-4">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant="secondary"
                          className="rounded-[2px] font-normal text-[10px] py-0 px-1.5"
                        >
                          {subjectMap.get(m.subject_id) ?? 'Mapel'}
                        </Badge>
                        <span className="text-[10px] uppercase font-mono text-muted-foreground">
                          {m.status}
                        </span>
                        {isItemEditing && (
                          <Badge className="rounded-[2px] bg-black text-white text-[10px] py-0 px-1.5 font-normal">
                            Sedang Diedit
                          </Badge>
                        )}
                      </div>

                      <h3 className="text-xs sm:text-sm font-bold text-foreground">
                        {m.judul}
                      </h3>

                      {cleanText && (
                        <p className="text-xs text-muted-foreground whitespace-pre-line leading-relaxed">
                          {cleanText}
                        </p>
                      )}

                      {/* File Lampiran / Tautan Drive & Video YouTube */}
                      {(attachment || m.youtube_url) && (
                        <div className="pt-1 flex flex-wrap items-center gap-2">
                          {attachment && (
                            <a
                              href={attachment.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-[2px] border border-border bg-gray-50 px-2.5 py-1 text-xs font-medium text-black hover:bg-black hover:text-white transition-colors group"
                            >
                              {attachment.isDriveLink ? (
                                <FaGoogleDrive className="h-3.5 w-3.5 text-emerald-600 group-hover:text-white transition-colors" />
                              ) : (
                                <FileText className="h-3.5 w-3.5" />
                              )}
                              <span className="truncate max-w-[280px]">{attachment.name}</span>
                              <ExternalLink className="h-3 w-3 ml-0.5 opacity-70 group-hover:opacity-100" />
                            </a>
                          )}

                          {m.youtube_url && (
                            <a
                              href={m.youtube_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-[2px] border border-border bg-gray-50 px-2.5 py-1 text-xs font-medium text-black hover:bg-black hover:text-white transition-colors group"
                            >
                              <FaYoutube className="h-3.5 w-3.5 text-red-600 group-hover:text-white transition-colors" />
                              <span>Tonton Video YouTube</span>
                              <ExternalLink className="h-3 w-3 ml-0.5 opacity-70 group-hover:opacity-100" />
                            </a>
                          )}
                        </div>
                      )}

                      {/* Daftar kelas tujuan */}
                      {materialTargetClassNames.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-gray-100">
                          <span className="text-[10px] text-muted-foreground mr-1">
                            Kelas Tujuan:
                          </span>
                          {materialTargetClassNames.map((cname) => (
                            <Badge
                              key={cname}
                              variant="outline"
                              className="rounded-[2px] text-[10px] py-0 px-1.5 font-normal text-muted-foreground border-border"
                            >
                              {cname}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Tombol Aksi: Edit & Hapus */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(m)}
                        className={`p-1.5 rounded transition-colors ${
                          isItemEditing
                            ? 'text-black bg-gray-200'
                            : 'text-muted-foreground hover:text-black hover:bg-gray-100'
                        }`}
                        title="Edit materi ini"
                        aria-label={`Edit materi ${m.judul}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => deleteMaterial.mutate(m.id)}
                        className="p-1.5 rounded text-muted-foreground hover:text-destructive hover:bg-red-50 transition-colors"
                        title="Hapus materi"
                        aria-label={`Hapus materi ${m.judul}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </CardContent>
                </Card>
              )
            })
          )}
        </div>
      </div>
    </Layout>
  )
}
