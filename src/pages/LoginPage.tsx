import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { AlertCircle } from 'lucide-react'
import { MdLock, MdPerson, MdVisibility, MdVisibilityOff } from 'react-icons/md'
import { useAuth } from '@/contexts/AuthContext'
import { isSupabaseConfigured } from '@/lib/supabase'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'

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
    <div className="web3-dashboard relative flex min-h-screen w-full items-center justify-center bg-background px-4 py-12 text-foreground">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-sm space-y-4">
        {!isSupabaseConfigured && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code>{' '}
              belum dikonfigurasi di <code>.env</code>.
            </span>
          </div>
        )}

        {/* Gaya auth-01 (Watermelon UI) — khusus login tanpa register */}
        <Card className="gap-0 rounded-3xl border-border bg-muted p-2 shadow-primary dark:bg-muted">
          <div className="h-full w-full rounded-2xl bg-background px-2 py-6 shadow-[0_2px_4px_0px_rgba(0,0,0,0.12)]">
            <CardHeader className="space-y-3 pb-4 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-lg font-bold text-primary-foreground shadow-sm">
                T
              </div>
              <div className="space-y-1">
                <CardTitle className="text-xl font-extrabold tracking-tight sm:text-2xl">
                  Masuk ke Tisoe
                </CardTitle>
                <CardDescription className="text-sm leading-relaxed">
                  Platform pembelajaran sekolah (tisoe.my.id)
                </CardDescription>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2.5">
                  <div className="relative">
                    <MdPerson className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="Auth1-identifier"
                      placeholder="NISN (Murid) atau Username (Guru/Admin)"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      className="h-10 bg-muted pl-10 focus-visible:border-primary/50 focus-visible:ring-primary/20"
                      required
                      autoComplete="username"
                    />
                  </div>

                  <div className="relative">
                    <MdLock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="Auth1-password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-10 bg-muted pl-10 pr-10 focus-visible:border-primary/50 focus-visible:ring-primary/20"
                      required
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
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
                  <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    {error}
                  </p>
                )}

                <Button
                  type="submit"
                  disabled={submitting}
                  className="h-11 w-full bg-gradient-to-b from-primary to-primary/70 text-sm font-semibold dark:to-primary/60"
                >
                  {submitting ? 'Memeriksa...' : 'Masuk ke Ruang Belajar'}
                </Button>
              </form>
            </CardContent>
          </div>

          <CardFooter className="justify-center border-0 pb-2 pt-4">
            <p className="text-xs text-muted-foreground">
              Akun dikelola admin sekolah ·{' '}
              <Link
                to="/privacy"
                className="font-semibold text-foreground underline-offset-4 hover:underline"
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
