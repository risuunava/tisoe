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
    <div className="flex min-h-screen items-center justify-center bg-[#F3F4F6] px-4 text-slate-900 font-sans antialiased">
      <Card className="w-full max-w-sm rounded-md border border-gray-200 bg-white shadow-sm">
        <CardContent className="space-y-4 p-5">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-[3px] border border-gray-200 bg-gray-50">
              <KeyRound className="h-4 w-4 text-black" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-black">Ganti Password Awal</h1>
              <p className="text-xs text-gray-500">
                Demi keamanan akun {profile?.nama}, buat password baru.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1">
              <label htmlFor="new-pass" className="block text-xs font-medium text-black">
                Password Baru
              </label>
              <Input
                id="new-pass"
                type="password"
                placeholder="Minimal 6 karakter"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-8 rounded-[3px] border border-gray-200 bg-white text-xs text-black"
                required
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="confirm-pass" className="block text-xs font-medium text-black">
                Ulangi Password Baru
              </label>
              <Input
                id="confirm-pass"
                type="password"
                placeholder="Ketik ulang password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="h-8 rounded-[3px] border border-gray-200 bg-white text-xs text-black"
                required
              />
            </div>
            {error && (
              <p className="rounded-[3px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
                {error}
              </p>
            )}
            <Button
              type="submit"
              className="h-8 w-full rounded-[3px] bg-black text-xs font-semibold text-white hover:bg-gray-800"
              disabled={saving}
            >
              {saving ? 'Menyimpan...' : 'Simpan Password Baru'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="h-8 w-full rounded-[3px] text-xs text-gray-500 hover:text-black"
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
