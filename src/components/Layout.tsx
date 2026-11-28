import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  ClipboardList,
  FileCheck2,
  Home,
  LogOut,
  ShieldCheck,
  Users,
  WifiOff,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from './ui/Button'
import { cn } from '@/lib/utils'

export function Layout({ children }: { children: ReactNode }) {
  const { profile, signOut } = useAuth()
  const location = useLocation()
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )

  useEffect(() => {
    const onOnline = () => setIsOnline(true)
    const onOffline = () => setIsOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  const adminNav = [
    { to: '/admin', label: 'Master Data', icon: Calendar },
    { to: '/admin/users', label: 'Pengguna & Impor', icon: Users },
    { to: '/admin/plotting', label: 'Plotting Guru', icon: BookOpen },
  ]

  const guruNav = [
    { to: '/guru', label: 'Beranda', icon: Home },
    { to: '/guru/materi', label: 'Materi', icon: BookOpen },
    { to: '/guru/tugas', label: 'Tugas', icon: FileCheck2 },
    { to: '/guru/kuis', label: 'Kuis', icon: ClipboardList },
    { to: '/guru/rekap', label: 'Rekap Nilai', icon: BarChart3 },
  ]

  const muridNav = [
    { to: '/', label: 'Beranda', icon: Home },
    { to: '/materi', label: 'Materi', icon: BookOpen },
    { to: '/tugas', label: 'Tugas', icon: FileCheck2 },
    { to: '/kuis', label: 'Kuis', icon: ClipboardList },
    { to: '/nilai', label: 'Nilai', icon: Award },
  ]

  const navItems =
    profile?.role === 'admin'
      ? adminNav
      : profile?.role === 'guru'
        ? guruNav
        : profile?.role === 'murid'
          ? muridNav
          : []

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="no-print sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-700 text-sm font-bold text-white">
              T
            </div>
            <div>
              <span className="font-semibold text-slate-900">Tisoe</span>
              {profile && (
                <span className="ml-2 rounded bg-brand-50 px-2 py-0.5 text-xs font-medium uppercase text-brand-700">
                  {profile.role}
                </span>
              )}
            </div>
          </div>

          {profile && (
            <div className="flex items-center gap-3">
              <span className="hidden text-sm text-slate-600 sm:inline">
                {profile.nama} ({profile.identifier})
              </span>
              <Button variant="ghost" size="sm" onClick={signOut}>
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Keluar</span>
              </Button>
            </div>
          )}
        </div>

        {navItems.length > 0 && (
          <nav className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-4 pb-2">
            {navItems.map((item) => {
              const Icon = item.icon
              const active = location.pathname === item.to
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={cn(
                    'flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
                    active
                      ? 'bg-brand-50 text-brand-700'
                      : 'text-slate-600 hover:bg-slate-100'
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              )
            })}
          </nav>
        )}
      </header>

      {!isOnline && (
        <div className="no-print border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-800">
          <span className="inline-flex items-center gap-1.5">
            <WifiOff className="h-3.5 w-3.5" />
            Koneksi internet terputus. Jawaban kuis tetap tersimpan otomatis di
            perangkat Anda.
          </span>
        </div>
      )}

      <main className="mx-auto max-w-5xl px-4 py-5">{children}</main>

      <footer className="no-print mx-auto max-w-5xl px-4 py-6 text-center text-xs text-slate-400">
        <Link to="/privacy" className="inline-flex items-center gap-1 hover:text-slate-600">
          <ShieldCheck className="h-3.5 w-3.5" />
          Kebijakan Privasi Tisoe (tisoe.my.id)
        </Link>
      </footer>
    </div>
  )
}
