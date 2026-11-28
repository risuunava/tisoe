import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { AlertCircle } from 'lucide-react'
import { MdLock, MdPerson, MdVisibility, MdVisibilityOff } from 'react-icons/md'
import { useAuth } from '@/contexts/AuthContext'
import { isSupabaseConfigured } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

export function LoginPage() {
  const { profile, loading, signIn } = useAuth()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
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
    <div className="min-h-screen w-full flex items-center justify-center bg-[#F3F4F6] px-4 py-12 text-slate-900 font-sans antialiased">
      <div className="w-full max-w-sm space-y-4">
        {!isSupabaseConfigured && (
          <div className="flex items-start gap-2 rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code>{' '}
              belum dikonfigurasi di <code>.env</code>.
            </span>
          </div>
        )}

        {/* Clean Professional Login Card */}
        <Card className="rounded-md border border-gray-200 bg-white p-2 shadow-sm">
          <CardHeader className="space-y-3 pb-3 pt-4 text-center border-b-0">
            <div className="mx-auto flex items-center justify-center">
              <img
                src="/logo.png"
                alt="Tisoe Logo"
                className="h-9 w-auto object-contain"
              />
            </div>
            <div className="space-y-1">
              <CardTitle className="text-lg font-bold tracking-tight text-black">
                Masuk ke Tisoe
              </CardTitle>
              <CardDescription className="text-xs text-gray-500">
                Platform pembelajaran sekolah (tisoe.my.id)
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="p-4 pt-1 space-y-4">
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="space-y-2.5">
                <div className="relative">
                  <MdPerson className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <Input
                    id="identifier"
                    placeholder="NISN (Murid) atau Username (Guru/Admin)"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className="h-9 rounded-[3px] border border-gray-200 bg-white pl-9 text-xs text-black placeholder:text-gray-400 focus-visible:border-black focus-visible:ring-0"
                    required
                    autoComplete="username"
                  />
                </div>

                <div className="relative">
                  <MdLock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-9 rounded-[3px] border border-gray-200 bg-white pl-9 pr-9 text-xs text-black placeholder:text-gray-400 focus-visible:border-black focus-visible:ring-0"
                    required
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 transition-colors hover:text-black"
                    aria-label="Tampilkan atau sembunyikan password"
                  >
                    {showPassword ? (
                      <MdVisibilityOff className="h-4 w-4" />
                    ) : (
                      <MdVisibility className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
                  {error}
                </p>
              )}

              <Button
                type="submit"
                disabled={submitting}
                className="h-9 w-full rounded-[3px] bg-black text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-50 transition-colors"
              >
                {submitting ? 'Memeriksa...' : 'Masuk ke Ruang Belajar'}
              </Button>
            </form>
          </CardContent>

          <CardFooter className="justify-center border-t border-gray-100 py-3">
            <p className="text-[11px] text-gray-500">
              Akun dikelola admin sekolah ·{' '}
              <Link
                to="/privacy"
                className="font-semibold text-black hover:underline"
              >
                Kebijakan Privasi
              </Link>
            </p>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}
