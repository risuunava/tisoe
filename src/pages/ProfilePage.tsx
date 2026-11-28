import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BadgeCheck,
  Calendar,
  KeyRound,
  LogOut,
  ShieldCheck,
  User,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { supabase } from '@/lib/supabase'

function roleLabel(role: string) {
  if (role === 'admin') return 'Administrator'
  if (role === 'guru') return 'Guru'
  return 'Murid'
}

function roleBadgeClass(role: string) {
  if (role === 'admin') return 'text-purple-700 bg-purple-50 border-purple-200'
  if (role === 'guru') return 'text-blue-700 bg-blue-50 border-blue-200'
  return 'text-emerald-700 bg-emerald-50 border-emerald-200'
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export function ProfilePage() {
  const { profile, signOut, refreshProfile } = useAuth()
  const navigate = useNavigate()

  const [oldPw, setOldPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [pwError, setPwError] = useState('')
  const [pwSuccess, setPwSuccess] = useState('')
  const [pwLoading, setPwLoading] = useState(false)

  if (!profile) return null

  const initials = profile.nama
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('')

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault()
    setPwError('')
    setPwSuccess('')

    if (newPw.length < 8) {
      setPwError('Password baru minimal 8 karakter.')
      return
    }
    if (newPw !== confirmPw) {
      setPwError('Konfirmasi password tidak cocok.')
      return
    }

    setPwLoading(true)
    try {
      // Re-authenticate then update
      const { data: userData } = await supabase.auth.getUser()
      const email = userData.user?.email
      if (!email) throw new Error('Sesi tidak ditemukan.')

      // Verify old password first
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email,
        password: oldPw,
      })
      if (signInErr) {
        setPwError('Password lama tidak sesuai.')
        return
      }

      const { error: updateErr } = await supabase.auth.updateUser({
        password: newPw,
      })
      if (updateErr) throw updateErr

      // Clear must_change_password flag if set
      if (profile?.id) {
        await supabase
          .from('profiles')
          .update({ must_change_password: false })
          .eq('id', profile.id)
      }

      await refreshProfile()
      setPwSuccess('Password berhasil diperbarui.')
      setOldPw('')
      setNewPw('')
      setConfirmPw('')
    } catch (err) {
      setPwError((err as Error).message || 'Gagal memperbarui password.')
    } finally {
      setPwLoading(false)
    }
  }

  async function handleSignOut() {
    await signOut()
    navigate('/login')
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-base font-bold text-foreground">Profil Akun</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Informasi akun dan pengaturan keamanan.
        </p>
      </div>

      {/* Identity Card */}
      <Card className="relative overflow-hidden rounded-[3px] border border-border bg-white">
        {/* Subtle accent top-bar */}
        <div className="h-[3px] w-full bg-black" />

        <CardContent className="p-6 flex flex-col sm:flex-row items-start sm:items-center gap-5">
          {/* Avatar */}
          <Avatar className="h-16 w-16 border-2 border-border shrink-0">
            <AvatarFallback className="bg-slate-800 text-xl font-bold text-white">
              {initials}
            </AvatarFallback>
          </Avatar>

          {/* Info */}
          <div className="flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-foreground leading-tight">
                {profile.nama}
              </h2>
              <Badge
                variant="outline"
                className={`rounded-[2px] text-[10px] py-0 px-1.5 font-semibold capitalize border ${roleBadgeClass(profile.role)}`}
              >
                {roleLabel(profile.role)}
              </Badge>
              {profile.aktif && (
                <Badge
                  variant="outline"
                  className="rounded-[2px] text-[10px] py-0 px-1.5 font-normal text-emerald-700 bg-emerald-50 border-emerald-200 gap-1"
                >
                  <BadgeCheck className="h-3 w-3" />
                  Aktif
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 pt-1">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <User className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {profile.role === 'murid' ? 'NISN' : 'Username'}:{' '}
                  <span className="font-semibold text-foreground">
                    {profile.identifier}
                  </span>
                </span>
              </div>

              {profile.no_absen !== null && (
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    No. Absen:{' '}
                    <span className="font-semibold text-foreground">
                      {profile.no_absen}
                    </span>
                  </span>
                </div>
              )}

              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Calendar className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Terdaftar:{' '}
                  <span className="font-semibold text-foreground">
                    {formatDate(profile.created_at)}
                  </span>
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Change Password Card */}
      <Card className="rounded-[3px] border border-border bg-white">
        <CardHeader className="py-3 px-5 border-b border-border">
          <CardTitle className="flex items-center gap-2 text-sm">
            <KeyRound className="h-4 w-4 text-muted-foreground" />
            Ubah Password
          </CardTitle>
        </CardHeader>

        <CardContent className="p-5">
          <form onSubmit={handleChangePassword} className="space-y-3 max-w-sm">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Password Lama
              </label>
              <Input
                type="password"
                placeholder="Masukkan password lama"
                value={oldPw}
                onChange={(e) => setOldPw(e.target.value)}
                className="h-8 rounded-[3px] border-border text-xs focus-visible:border-black focus-visible:ring-0"
                required
                autoComplete="current-password"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Password Baru
              </label>
              <Input
                type="password"
                placeholder="Min. 8 karakter"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                className="h-8 rounded-[3px] border-border text-xs focus-visible:border-black focus-visible:ring-0"
                required
                autoComplete="new-password"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Konfirmasi Password Baru
              </label>
              <Input
                type="password"
                placeholder="Ulangi password baru"
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                className="h-8 rounded-[3px] border-border text-xs focus-visible:border-black focus-visible:ring-0"
                required
                autoComplete="new-password"
              />
            </div>

            {pwError && (
              <p className="rounded-[3px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
                {pwError}
              </p>
            )}
            {pwSuccess && (
              <p className="rounded-[3px] border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                {pwSuccess}
              </p>
            )}

            <Button
              type="submit"
              disabled={pwLoading}
              className="h-8 rounded-[3px] bg-black text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
            >
              {pwLoading ? 'Menyimpan...' : 'Simpan Password Baru'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Danger Zone */}
      <Card className="rounded-[3px] border border-border bg-white">
        <CardHeader className="py-3 px-5 border-b border-border">
          <CardTitle className="text-sm text-foreground">Sesi & Akun</CardTitle>
        </CardHeader>
        <CardContent className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-xs font-medium text-foreground">Keluar dari Tisoe</p>
            <p className="text-[11px] text-muted-foreground">
              Sesi Anda akan diakhiri dan Anda diarahkan ke halaman login.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={handleSignOut}
            className="h-8 rounded-[3px] border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50 hover:border-red-400"
          >
            <LogOut className="h-3.5 w-3.5 mr-1.5" />
            Keluar Akun
          </Button>
        </CardContent>
      </Card>

      {/* Privacy footer link */}
      <p className="text-center text-[11px] text-muted-foreground pb-2">
        Dengan menggunakan Tisoe, Anda menyetujui{' '}
        <a
          href="/privacy"
          className="underline underline-offset-2 hover:text-foreground"
        >
          Kebijakan Privasi
        </a>{' '}
        kami.
      </p>
    </div>
  )
}
