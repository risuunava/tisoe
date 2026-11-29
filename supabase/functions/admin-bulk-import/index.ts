// @ts-nocheck -- Dijalankan di runtime Deno (Supabase Edge Function)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface ImportRow {
  role: 'guru' | 'murid'
  identifier: string // NISN atau username
  nama: string
  no_absen?: number | null
  class_id?: string | null
}

function generateRandomPassword(length = 8): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
  const array = new Uint8Array(length)
  crypto.getRandomValues(array)
  return Array.from(array, (x) => chars[x % chars.length]).join('')
}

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

    // Verifikasi pemanggil adalah admin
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

    const adminClient = createClient(supabaseUrl, serviceKey)
    const { data: callerProfile } = await adminClient
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    if (callerProfile?.role !== 'admin') {
      return new Response(JSON.stringify({ error: 'Forbidden: hanya admin' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { rows } = (await req.json()) as { rows: ImportRow[] }
    if (!Array.isArray(rows) || rows.length === 0) {
      return new Response(JSON.stringify({ error: 'Data impor kosong' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const credentials: Array<{
      identifier: string
      nama: string
      role: string
      password: string
    }> = []
    const errors: Array<{ row: number; identifier: string; message: string }> = []

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i]
      const identifier = String(r.identifier || '').trim()
      const nama = String(r.nama || '').trim()

      if (!identifier || !nama) {
        errors.push({ row: i + 1, identifier, message: 'Identifier/NISN dan nama wajib diisi' })
        continue
      }

      if (r.role === 'murid' && !r.class_id) {
        errors.push({ row: i + 1, identifier, message: 'Kelas wajib diisi untuk murid' })
        continue
      }

      const email = `${identifier.toLowerCase()}@sekolah.local`
      const password = generateRandomPassword(8)

      const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      })

      if (createErr || !created.user) {
        errors.push({
          row: i + 1,
          identifier,
          message: createErr?.message || 'Gagal membuat akun auth',
        })
        continue
      }

      const { error: profileErr } = await adminClient.from('profiles').insert({
        id: created.user.id,
        role: r.role,
        nama,
        identifier,
        no_absen: r.no_absen ?? null,
        must_change_password: true,
        aktif: true,
      })

      if (profileErr) {
        await adminClient.auth.admin.deleteUser(created.user.id)
        errors.push({ row: i + 1, identifier, message: profileErr.message })
        continue
      }

      if (r.role === 'murid' && r.class_id) {
        await adminClient.from('class_members').insert({
          class_id: r.class_id,
          student_id: created.user.id,
        })
      }

      credentials.push({ identifier, nama, role: r.role, password })
    }

    await adminClient.from('audit_logs').insert({
      actor_id: user.id,
      aksi: 'bulk_import_users',
      target: `${credentials.length} berhasil, ${errors.length} gagal`,
    })

    return new Response(JSON.stringify({ credentials, errors }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
