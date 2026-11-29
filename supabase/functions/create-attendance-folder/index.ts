// @ts-nocheck -- Dijalankan di runtime Deno (Supabase Edge Function)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders, ensureDriveFolder, getTeacherAccessToken } from '../_shared/drive.ts'

/**
 * Edge Function: create-attendance-folder
 * Dipanggil saat guru mempublikasikan sesi absensi baru.
 * Tugasnya: buat folder di Google Drive guru (Tisoe > Absensi > {judul sesi})
 * dan simpan drive_folder_id ke tabel attendances.
 */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!

    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Verifikasi user adalah guru yang sedang login
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: { user } } = await userClient.auth.getUser()
    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const reqBody = await req.json()
    const attendanceId = reqBody?.attendanceId
    const passedFolderName = reqBody?.folderName?.trim()

    if (!attendanceId) {
      return new Response(JSON.stringify({ error: 'attendanceId wajib diisi' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const adminClient = createClient(supabaseUrl, serviceKey)

    // Ambil data sesi absen — pastikan milik guru yang request
    const { data: att, error: attErr } = await adminClient
      .from('attendances')
      .select('id, judul, subject_id, teacher_id, drive_folder_id')
      .eq('id', attendanceId)
      .eq('teacher_id', user.id)
      .single()

    if (attErr || !att) {
      return new Response(JSON.stringify({ error: 'Sesi absensi tidak ditemukan' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Jika folder sudah ada, kembalikan langsung tanpa buat ulang
    if (att.drive_folder_id) {
      return new Response(
        JSON.stringify({ success: true, drive_folder_id: att.drive_folder_id, already_exists: true }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    let folderName = passedFolderName
    if (!folderName) {
      // Ambil nama mata pelajaran dan kelas dari attendance_targets jika tidak dikirim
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

    // Dapatkan access token Drive guru
    const accessToken = await getTeacherAccessToken(adminClient, user.id)

    // Buat hirarki folder: Tisoe > Absensi > "{judul} | {mapel} ({kelas})"
    const tisoeId = await ensureDriveFolder(accessToken, 'Tisoe')
    const absensiId = await ensureDriveFolder(accessToken, 'Absensi', tisoeId)
    const folderId = await ensureDriveFolder(accessToken, folderName, absensiId)

    // Simpan drive_folder_id ke database
    const { error: updateErr } = await adminClient
      .from('attendances')
      .update({ drive_folder_id: folderId })
      .eq('id', attendanceId)

    if (updateErr) throw updateErr

    return new Response(
      JSON.stringify({ success: true, drive_folder_id: folderId }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal Server Error'
    // Error DRIVE_NOT_CONNECTED ditangani dengan pesan khusus
    if (message === 'DRIVE_NOT_CONNECTED') {
      return new Response(
        JSON.stringify({ error: 'DRIVE_NOT_CONNECTED', message: 'Hubungkan Google Drive terlebih dahulu.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
