import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { KeyRound } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'

export function ChangePasswordPage() {
  const { profile, refreshProfile, signOut } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')

    if (password.length < 6) {
      setError('Password minimal 6 karakter.')
      return
    }
    if (password !== confirm) {
      setError('Konfirmasi password tidak cocok.')
      return
    }

    setSaving(true)
    try {
      const { error: authErr } = await supabase.auth.updateUser({ password })
      if (authErr) throw authErr

      const { error: rpcErr } = await supabase.rpc('complete_first_login')
      if (rpcErr) throw rpcErr

      await refreshProfile()
      const target =
        profile?.role === 'admin'
          ? '/admin'
          : profile?.role === 'guru'
            ? '/guru'
            : '/'
      navigate(target, { replace: true })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="web3-dashboard flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
      <Card className="w-full max-w-sm rounded-2xl border-0 shadow-primary dark:bg-muted">
        <CardContent className="space-y-4 p-5">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-full bg-lime-300 shadow-[inset_0_1px_8px_1px_rgba(255,255,255,0.6),inset_0_-1px_8px_2px_rgba(0,0,0,0.3)]">
              <KeyRound className="h-5 w-5 text-black" />
            </div>
            <div>
              <h1 className="font-semibold">Ganti Password Awal</h1>
              <p className="text-xs text-muted-foreground">
                Demi keamanan akun {profile?.nama}, buat password baru.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1">
              <label htmlFor="new-pass" className="block text-sm font-medium">
                Password Baru
              </label>
              <Input
                id="new-pass"
                type="password"
                placeholder="Minimal 6 karakter"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="confirm-pass" className="block text-sm font-medium">
                Ulangi Password Baru
              </label>
              <Input
                id="confirm-pass"
                type="password"
                placeholder="Ketik ulang password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
              />
            </div>
            {error && (
              <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan Password Baru'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="w-full"
              onClick={signOut}
            >
              Keluar
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
