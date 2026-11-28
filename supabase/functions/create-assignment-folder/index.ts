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

    const { assignmentId, folderLabel } = (await req.json()) as {
      assignmentId: string
      folderLabel?: string
    }

    const adminClient = createClient(supabaseUrl, serviceKey)
    const { data: assignment } = await adminClient
      .from('assignments')
      .select('id, judul, teacher_id')
      .eq('id', assignmentId)
      .single()

    if (!assignment || assignment.teacher_id !== user.id) {
      return new Response(JSON.stringify({ error: 'Tugas tidak ditemukan' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const accessToken = await getTeacherAccessToken(adminClient, user.id)
    const rootId = await ensureDriveFolder(accessToken, 'Tisoe')
    const classFolderId = await ensureDriveFolder(
      accessToken,
      folderLabel || 'Tugas',
      rootId
    )
    const taskFolderId = await ensureDriveFolder(
      accessToken,
      assignment.judul,
      classFolderId
    )

    await adminClient
      .from('assignments')
      .update({ drive_folder_id: taskFolderId })
      .eq('id', assignmentId)

    return new Response(JSON.stringify({ drive_folder_id: taskFolderId }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
