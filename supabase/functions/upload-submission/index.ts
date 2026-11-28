// @ts-nocheck -- Dijalankan di runtime Deno (Supabase Edge Function)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders, ensureDriveFolder, getTeacherAccessToken } from '../_shared/drive.ts'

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

    const formData = await req.formData()
    const assignmentId = String(formData.get('assignmentId') || '')
    const file = formData.get('file') as File | null

    if (!assignmentId || !file) {
      return new Response(JSON.stringify({ error: 'File dan assignmentId wajib diisi' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    if (file.size > 10 * 1024 * 1024) {
      return new Response(JSON.stringify({ error: 'Ukuran file maksimal 10 MB' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const adminClient = createClient(supabaseUrl, serviceKey)
    const { data: assignment } = await adminClient
      .from('assignments')
      .select('id, judul, teacher_id, deadline, drive_folder_id')
      .eq('id', assignmentId)
      .single()

    if (!assignment) {
      return new Response(JSON.stringify({ error: 'Tugas tidak ditemukan' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { data: studentProfile } = await adminClient
      .from('profiles')
      .select('nama, no_absen')
      .eq('id', user.id)
      .single()

    const accessToken = await getTeacherAccessToken(adminClient, assignment.teacher_id)
    let folderId = assignment.drive_folder_id
    if (!folderId) {
      const rootId = await ensureDriveFolder(accessToken, 'Tisoe')
      folderId = await ensureDriveFolder(accessToken, assignment.judul, rootId)
      await adminClient
        .from('assignments')
        .update({ drive_folder_id: folderId })
        .eq('id', assignmentId)
    }

    const ext = file.name.includes('.') ? `.${file.name.split('.').pop()}` : ''
    const absen = String(studentProfile?.no_absen ?? 0).padStart(2, '0')
    const safeStudent = (studentProfile?.nama || 'Murid').replace(/[^\w\s-]/g, '').trim()
    const driveFileName = `${absen}_${safeStudent}${ext}`

    const boundary = 'tisoe_drive_' + crypto.randomUUID().replace(/-/g, '')
    const metaPart =
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify({ name: driveFileName, parents: [folderId] })}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: ${file.type || 'application/octet-stream'}\r\n\r\n`
    const closePart = `\r\n--${boundary}--`
    const fileBytes = new Uint8Array(await file.arrayBuffer())
    const multipartBody = new Blob([metaPart, fileBytes, closePart])

    const uploadRes = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink',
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
      throw new Error(uploaded.error?.message || 'Gagal mengunggah ke Google Drive guru')
    }

    const isLate = new Date() > new Date(assignment.deadline)
    const { error: subErr } = await adminClient.from('submissions').upsert(
      {
        assignment_id: assignmentId,
        student_id: user.id,
        drive_file_id: uploaded.id,
        web_view_link: uploaded.webViewLink,
        submitted_at: new Date().toISOString(),
        status: isLate ? 'late' : 'submitted',
      },
      { onConflict: 'assignment_id,student_id' }
    )

    if (subErr) throw subErr

    return new Response(
      JSON.stringify({
        drive_file_id: uploaded.id,
        web_view_link: uploaded.webViewLink,
        status: isLate ? 'late' : 'submitted',
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
