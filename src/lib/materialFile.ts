import { supabase } from '@/lib/supabase'
import type { Material } from '@/types/database'

export interface MaterialAttachment {
  url: string
  name: string
  isDriveLink: boolean
}

const FILE_MARKER_REGEX = /<!--tisoe-file:(\{.*?\})-->/

/**
 * Mengambil informasi lampiran file/Google Drive dari materi.
 * Mendukung pembacaan dari kolom database langsung (file_url & file_name)
 * serta fallback dari hidden marker di dalam teks 'isi'.
 */
export function getMaterialAttachment(material: Material): MaterialAttachment | null {
  // 1. Cek dari kolom database langsung jika tersedia
  if (material.file_url) {
    const url = material.file_url.trim()
    const isDrive =
      url.includes('drive.google.com') ||
      url.includes('docs.google.com') ||
      url.includes('sheets.google.com') ||
      url.includes('slides.google.com')
    return {
      url,
      name: material.file_name || (isDrive ? 'Google Drive Dokumen' : 'Berkas Lampiran'),
      isDriveLink: isDrive,
    }
  }

  // 2. Cek dari hidden marker JSON di dalam kolom 'isi'
  if (material.isi) {
    const match = material.isi.match(FILE_MARKER_REGEX)
    if (match && match[1]) {
      try {
        const parsed = JSON.parse(match[1])
        if (parsed.url) {
          const url = String(parsed.url).trim()
          const isDrive =
            url.includes('drive.google.com') ||
            url.includes('docs.google.com') ||
            url.includes('sheets.google.com') ||
            url.includes('slides.google.com')
          return {
            url,
            name: parsed.name || (isDrive ? 'Google Drive Dokumen' : 'Berkas Lampiran'),
            isDriveLink: isDrive,
          }
        }
      } catch {
        // Abaikan parse error
      }
    }

    // 3. Cek apakah ada Google Drive URL langsung di teks
    const driveRegex = /(https:\/\/(?:drive|docs|sheets|slides)\.google\.com\/[^\s]+)/i
    const driveMatch = material.isi.match(driveRegex)
    if (driveMatch && driveMatch[1]) {
      return {
        url: driveMatch[1],
        name: 'Dokumen Google Drive',
        isDriveLink: true,
      }
    }
  }

  return null
}

/**
 * Membersihkan teks materi dari hidden marker lampiran agar tampilan teks tetap bersih.
 */
export function cleanMaterialText(isi: string | null): string {
  if (!isi) return ''
  return isi.replace(FILE_MARKER_REGEX, '').trim()
}

/**
 * Menyematkan marker lampiran ke dalam teks 'isi' (sebagai fallback penyimpanan).
 */
export function encodeMaterialTextWithAttachment(
  isi: string,
  attachment: { url: string; name: string } | null
): string {
  const clean = cleanMaterialText(isi)
  if (!attachment || !attachment.url) return clean
  const marker = `<!--tisoe-file:${JSON.stringify({ url: attachment.url, name: attachment.name })}-->`
  return clean ? `${clean}\n\n${marker}` : marker
}

/**
 * Mengunggah file materi guru:
 * 1. Mengunggah ke Supabase Storage (bucket 'materials').
 * 2. Fallback: Data URL jika ukuran <= 3 MB.
 */
export async function uploadMaterialFile(
  file: File
): Promise<{ url: string; name: string }> {
  const cleanFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_')
  const filePath = `materials/${Date.now()}_${cleanFileName}`

  try {
    const { data, error } = await supabase.storage
      .from('materials')
      .upload(filePath, file, { upsert: true })

    if (!error && data?.path) {
      const { data: publicData } = supabase.storage
        .from('materials')
        .getPublicUrl(data.path)
      if (publicData?.publicUrl) {
        return { url: publicData.publicUrl, name: file.name }
      }
    }
  } catch (err) {
    console.warn('Storage bucket upload failed, using Data URL fallback:', err)
  }

  // Fallback Data URL untuk file dokumen / gambar <= 3.5 MB
  if (file.size <= 3.5 * 1024 * 1024) {
    const base64 = await fileToBase64(file)
    return { url: base64, name: file.name }
  }

  throw new Error(
    'Ukuran file terlalu besar untuk penyimpanan langsung (maks 3.5 MB). Silakan gunakan tautan Google Drive untuk file besar.'
  )
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}
