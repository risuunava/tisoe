import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { KeyRound } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'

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
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <Card className="w-full max-w-sm space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg bg-brand-50 p-2 text-brand-700">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-semibold text-slate-900">Ganti Password Awal</h1>
            <p className="text-xs text-slate-500">
              Demi keamanan akun {profile?.nama}, buat password baru.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <Input
            id="new-pass"
            type="password"
            label="Password Baru"
            placeholder="Minimal 6 karakter"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Input
            id="confirm-pass"
            type="password"
            label="Ulangi Password Baru"
            placeholder="Ketik ulang password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
          />
          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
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
      </Card>
    </div>
  )
}
