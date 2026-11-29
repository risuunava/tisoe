// @ts-nocheck
// ═══════════════════════════════════════════════════════════════
// STANDALONE VERSION — semua kode drive di-inline
// Deploy via Supabase Dashboard: Edge Functions > New Function
// Nama function: upload-attendance
// ═══════════════════════════════════════════════════════════════
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// ─── Helpers Drive (inline dari _shared/drive.ts) ────────────────

async function deriveKey(secret: string): Promise<CryptoKey> {
  const raw = new TextEncoder().encode(secret.padEnd(32, '0').slice(0, 32))
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
}

async function decryptToken(encoded: string, secret: string): Promise<string> {
  const key = await deriveKey(secret)
  const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0))
  const iv = bytes.slice(0, 12)
  const data = bytes.slice(12)
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data)
  return new TextDecoder().decode(plain)
}

async function getTeacherAccessToken(adminClient: any, teacherId: string): Promise<string> {
  const { data: conn, error } = await adminClient
    .from('drive_connections')
    .select('refresh_token_enc, status')
    .eq('teacher_id', teacherId)
    .single()

  if (error || !conn) throw new Error('DRIVE_NOT_CONNECTED')

  const secret = Deno.env.get('DRIVE_TOKEN_SECRET') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const refreshToken = await decryptToken(conn.refresh_token_enc, secret)

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: Deno.env.get('GOOGLE_CLIENT_ID')!,
      client_secret: Deno.env.get('GOOGLE_CLIENT_SECRET')!,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  })

  const json = await res.json()
  if (!res.ok || !json.access_token) {
    if (json.error === 'invalid_grant') {
      await adminClient
        .from('drive_connections')
        .update({ status: 'expired', updated_at: new Date().toISOString() })
        .eq('teacher_id', teacherId)
      throw new Error('DRIVE_TOKEN_EXPIRED')
    }
    throw new Error(json.error_description || 'Gagal refresh token Drive')
  }

  return json.access_token as string
}

async function ensureDriveFolder(accessToken: string, name: string, parentId?: string): Promise<string> {
  const safeName = name.replace(/'/g, "\\'")
  const q = parentId
    ? `name='${safeName}' and mimeType='application/vnd.google-apps.folder' and '${parentId}' in parents and trashed=false`
    : `name='${safeName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`

  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  )
  const searchJson = await searchRes.json()
  if (searchJson.files?.length > 0) return searchJson.files[0].id as string

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name,
      mimeType: 'application/vnd.google-apps.folder',
      ...(parentId ? { parents: [parentId] } : {}),
    }),
  })
  const created = await createRes.json()
  if (!createRes.ok || !created.id) throw new Error(created.error?.message || 'Gagal buat folder Drive')
  return created.id as string
}

// ─── Main Handler ────────────────────────────────────────────────

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!

    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: { user } } = await userClient.auth.getUser()
    if (!user) return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

    const formData = await req.formData()
    const attendanceId = String(formData.get('attendanceId') || '')
    const file = formData.get('file') as File | null
    const reqStatus = String(formData.get('status') || '')
    const catatan = String(formData.get('catatan') || '')

    if (!attendanceId || !file) {
      return new Response(JSON.stringify({ error: 'File foto selfie dan attendanceId wajib diisi' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    if (file.size > 10 * 1024 * 1024) {
      return new Response(JSON.stringify({ error: 'Ukuran foto maksimal 10 MB' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const adminClient = createClient(supabaseUrl, serviceKey)

    // Ambil data sesi absensi
    const { data: att, error: attErr } = await adminClient
      .from('attendances')
      .select('id, judul, subject_id, teacher_id, jam_tutup, drive_folder_id')
      .eq('id', attendanceId)
      .single()

    if (attErr || !att) {
      return new Response(JSON.stringify({ error: 'Sesi absensi tidak ditemukan' }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Ambil profil murid untuk penamaan file
    const { data: studentProfile } = await adminClient
      .from('profiles')
      .select('nama, no_absen')
      .eq('id', user.id)
      .single()

    // Dapatkan access token Drive guru
    const accessToken = await getTeacherAccessToken(adminClient, att.teacher_id)

    // Gunakan folder yang sudah ada, atau buat jika belum (fallback aman)
    let folderId = att.drive_folder_id
    if (!folderId) {
      const [subjectRes, targetRes] = await Promise.all([
        adminClient.from('subjects').select('nama').eq('id', att.subject_id).maybeSingle(),
        adminClient.from('attendance_targets').select('class_id').eq('attendance_id', attendanceId).maybeSingle(),
      ])
      const subjectName = subjectRes.data?.nama || ''
      const classId = targetRes.data?.class_id || ''
      const classRes = classId
        ? await adminClient.from('classes').select('nama').eq('id', classId).maybeSingle()
        : { data: null }
      const className = classRes.data?.nama || ''
      const classLabel = className ? `(${className})` : ''

      const folderLabel = [subjectName, classLabel].filter(Boolean).join(' ')
      const folderName = folderLabel ? `${att.judul} | ${folderLabel}` : att.judul

      const tisoeId = await ensureDriveFolder(accessToken, 'Tisoe')
      const absensiId = await ensureDriveFolder(accessToken, 'Absensi', tisoeId)
      folderId = await ensureDriveFolder(accessToken, folderName, absensiId)
      await adminClient
        .from('attendances')
        .update({ drive_folder_id: folderId })
        .eq('id', attendanceId)
    }

    // Format nama file: 01_NamaMurid_Absen.jpg
    const ext = file.name.includes('.') ? `.${file.name.split('.').pop()}` : '.jpg'
    const absen = String(studentProfile?.no_absen ?? 0).padStart(2, '0')
    const safeStudent = (studentProfile?.nama || 'Murid').replace(/[^\w\s-]/g, '').trim()
    const driveFileName = `${absen}_${safeStudent}_Absen${ext}`

    // Upload foto ke Google Drive guru via multipart
    const boundary = 'tisoe_drive_' + crypto.randomUUID().replace(/-/g, '')
    const metaPart =
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify({ name: driveFileName, parents: [folderId] })}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: ${file.type || 'image/jpeg'}\r\n\r\n`
    const closePart = `\r\n--${boundary}--`
    const fileBytes = new Uint8Array(await file.arrayBuffer())
    const multipartBody = new Blob([metaPart, fileBytes, closePart])

    const uploadRes = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink,thumbnailLink',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body: multipartBody,
      }
    )

    const uploaded = await uploadRes.json()
    if (!uploadRes.ok || !uploaded.id) {
      throw new Error(uploaded.error?.message || 'Gagal mengunggah foto ke Google Drive guru')
    }

    // Jadikan file dapat dibaca via link agar thumbnail foto dapat dirender langsung di web
    try {
      await fetch(
        `https://www.googleapis.com/drive/v3/files/${uploaded.id}/permissions`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ role: 'reader', type: 'anyone' }),
        }
      )
    } catch (_permErr) {
      // Abaikan jika ada batasan domain workspace
    }

    // Tentukan status hadir / terlambat
    const isLate = att.jam_tutup ? new Date() > new Date(att.jam_tutup) : false
    const finalStatus = reqStatus || (isLate ? 'terlambat' : 'hadir')

    // Simpan record absensi ke database
    const directImageUrl = uploaded.thumbnailLink || `https://lh3.googleusercontent.com/d/${uploaded.id}=s800`
    const { data: record, error: recordErr } = await adminClient
      .from('attendance_records')
      .upsert(
        {
          attendance_id: attendanceId,
          student_id: user.id,
          drive_file_id: uploaded.id,
          foto_url: directImageUrl,
          status: finalStatus,
          catatan: catatan || null,
          created_at: new Date().toISOString(),
        },
        { onConflict: 'attendance_id,student_id' }
      )
      .select()
      .single()

    if (recordErr) throw recordErr

    return new Response(JSON.stringify({ success: true, record }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal Server Error'
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
