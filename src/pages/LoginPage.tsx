import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Lock, User, AlertCircle } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { isSupabaseConfigured } from '@/lib/supabase'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'

export function LoginPage() {
  const { profile, loading, signIn } = useAuth()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!loading && profile) {
    if (profile.must_change_password) return <Navigate to="/ganti-password" replace />
    const target =
      profile.role === 'admin' ? '/admin' : profile.role === 'guru' ? '/guru' : '/'
    return <Navigate to={target} replace />
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await signIn(identifier, password)
    } catch (err) {
      const msg = (err as Error).message || ''
      if (msg.includes('Gagal memuat profil')) {
        setError(msg)
      } else {
        setError('NISN/Username atau password salah.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-8">
      <div className="w-full max-w-sm space-y-5">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-700 text-xl font-bold text-white shadow-sm">
            T
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Tisoe</h1>
          <p className="mt-1 text-sm text-slate-500">
            Platform Pembelajaran Guru &amp; Murid
          </p>
        </div>

        {!isSupabaseConfigured && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code>{' '}
              belum dikonfigurasi di file <code>.env</code>.
            </span>
          </div>
        )}

        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              id="identifier"
              label="NISN (Murid) atau Username (Guru/Admin)"
              placeholder="Contoh: 0081234567"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
              autoComplete="username"
            />
            <Input
              id="password"
              type="password"
              label="Password"
              placeholder="Masukkan password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />

            {error && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </p>
            )}

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Memeriksa...' : 'Masuk'}
            </Button>
          </form>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1">
              <User className="h-3.5 w-3.5" /> Akun dari admin sekolah
            </span>
            <span className="inline-flex items-center gap-1">
              <Lock className="h-3.5 w-3.5" /> Terenkripsi
            </span>
          </div>
        </Card>

        <p className="text-center text-xs text-slate-400">
          <Link to="/privacy" className="hover:text-slate-600 hover:underline">
            Kebijakan Privasi
          </Link>
        </p>
      </div>
    </div>
  )
}
