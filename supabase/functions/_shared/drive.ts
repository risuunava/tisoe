// @ts-nocheck -- Dijalankan di runtime Deno (Supabase Edge Function)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

async function deriveKey(secret: string): Promise<CryptoKey> {
  const raw = new TextEncoder().encode(secret.padEnd(32, '0').slice(0, 32))
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
}

export async function encryptToken(token: string, secret: string): Promise<string> {
  const key = await deriveKey(secret)
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(token)
  )
  const combined = new Uint8Array(iv.length + cipher.byteLength)
  combined.set(iv, 0)
  combined.set(new Uint8Array(cipher), iv.length)
  return btoa(String.fromCharCode(...combined))
}

export async function decryptToken(encoded: string, secret: string): Promise<string> {
  const key = await deriveKey(secret)
  const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0))
  const iv = bytes.slice(0, 12)
  const data = bytes.slice(12)
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data)
  return new TextDecoder().decode(plain)
}

export async function getTeacherAccessToken(
  adminClient: ReturnType<typeof createClient>,
  teacherId: string
): Promise<string> {
  const { data: conn, error } = await adminClient
    .from('drive_connections')
    .select('refresh_token_enc, status')
    .eq('teacher_id', teacherId)
    .single()

  if (error || !conn) {
    throw new Error('DRIVE_NOT_CONNECTED')
  }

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
    throw new Error(json.error_description || 'Gagal memperbarui token Google Drive')
  }

  return json.access_token as string
}

export async function ensureDriveFolder(
  accessToken: string,
  name: string,
  parentId?: string
): Promise<string> {
  const safeName = name.replace(/'/g, "\\'")
  const q = parentId
    ? `name='${safeName}' and mimeType='application/vnd.google-apps.folder' and '${parentId}' in parents and trashed=false`
    : `name='${safeName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`

  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  )
  const searchJson = await searchRes.json()
  if (searchJson.files?.length > 0) {
    return searchJson.files[0].id as string
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name,
      mimeType: 'application/vnd.google-apps.folder',
      ...(parentId ? { parents: [parentId] } : {}),
    }),
  })
  const created = await createRes.json()
  if (!createRes.ok || !created.id) {
    throw new Error(created.error?.message || 'Gagal membuat folder Google Drive')
  }
  return created.id as string
}
