import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-ref')
)

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  }
)

/**
 * Mengubah NISN (murid) atau username (guru/admin) menjadi email sintetis
 * untuk autentikasi Supabase di balik layar.
 */
export function identifierToEmail(identifier: string): string {
  const clean = identifier.trim().toLowerCase()
  return clean.includes('@') ? clean : `${clean}@sekolah.local`
}
