// @ts-nocheck
// ═══════════════════════════════════════════════════════════════
// STANDALONE VERSION — semua kode drive di-inline
// Deploy via Supabase Dashboard: Edge Functions > New Function
// Nama function: create-attendance-folder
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

    const reqBody = await req.json()
    const attendanceId = reqBody?.attendanceId
    const passedFolderName = reqBody?.folderName?.trim()

    if (!attendanceId) return new Response(JSON.stringify({ error: 'attendanceId wajib' }), {
      status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

    const adminClient = createClient(supabaseUrl, serviceKey)

    const { data: att, error: attErr } = await adminClient
      .from('attendances')
      .select('id, judul, subject_id, teacher_id, drive_folder_id')
      .eq('id', attendanceId)
      .eq('teacher_id', user.id)
      .single()

    if (attErr || !att) return new Response(JSON.stringify({ error: 'Sesi tidak ditemukan' }), {
      status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

    // Jika folder sudah ada, langsung return
    if (att.drive_folder_id) {
      return new Response(
        JSON.stringify({ success: true, drive_folder_id: att.drive_folder_id, already_exists: true }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    let folderName = passedFolderName
    if (!folderName) {
      // Ambil nama mata pelajaran dan kelas dari attendance_targets jika tidak dikirim frontend
      const [subjectRes, targetRes] = await Promise.all([
        adminClient.from('subjects').select('nama').eq('id', att.subject_id).single(),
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
      folderName = folderLabel ? `${att.judul} | ${folderLabel}` : att.judul
    }

    // Buat folder: Tisoe > Absensi > "{judul} | {mapel} ({kelas})"
    const accessToken = await getTeacherAccessToken(adminClient, user.id)
    const tisoeId = await ensureDriveFolder(accessToken, 'Tisoe')
    const absensiId = await ensureDriveFolder(accessToken, 'Absensi', tisoeId)
    const folderId = await ensureDriveFolder(accessToken, folderName, absensiId)

    await adminClient
      .from('attendances')
      .update({ drive_folder_id: folderId })
      .eq('id', attendanceId)

    return new Response(
      JSON.stringify({ success: true, drive_folder_id: folderId }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal Server Error'
    if (message === 'DRIVE_NOT_CONNECTED') {
      return new Response(
        JSON.stringify({ error: 'DRIVE_NOT_CONNECTED', message: 'Hubungkan Google Drive terlebih dahulu.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
