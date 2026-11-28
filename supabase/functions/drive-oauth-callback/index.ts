// @ts-nocheck -- Dijalankan di runtime Deno (Supabase Edge Function)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders, encryptToken } from '../_shared/drive.ts'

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

    const { code, redirectUri } = (await req.json()) as {
      code: string
      redirectUri: string
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: Deno.env.get('GOOGLE_CLIENT_ID')!,
        client_secret: Deno.env.get('GOOGLE_CLIENT_SECRET')!,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    })

    const tokenJson = await tokenRes.json()
    if (!tokenRes.ok || !tokenJson.refresh_token) {
      return new Response(
        JSON.stringify({
          error:
            tokenJson.error_description ||
            'Google tidak mengembalikan refresh_token. Coba cabut akses lalu hubungkan ulang.',
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const secret = Deno.env.get('DRIVE_TOKEN_SECRET') || serviceKey
    const encrypted = await encryptToken(tokenJson.refresh_token, secret)

    const adminClient = createClient(supabaseUrl, serviceKey)
    const { error: dbErr } = await adminClient.from('drive_connections').upsert({
      teacher_id: user.id,
      refresh_token_enc: encrypted,
      status: 'connected',
      updated_at: new Date().toISOString(),
    })

    if (dbErr) throw dbErr

    return new Response(JSON.stringify({ status: 'connected' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
