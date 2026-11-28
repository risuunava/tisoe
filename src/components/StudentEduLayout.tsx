import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Award,
  BookOpen,
  Calendar,
  ChevronDown,
  ClipboardList,
  FileCheck2,
  Home,
  Moon,
  Search,
  WifiOff,
} from 'lucide-react'
import { FaShieldAlt, FaSignOutAlt, FaUserCircle } from 'react-icons/fa'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

interface StudentEduLayoutProps {
  children: ReactNode
  classNameLabel?: string
  searchQuery?: string
  onSearchChange?: (q: string) => void
}

export function StudentEduLayout({
  children,
  classNameLabel,
  searchQuery = '',
  onSearchChange,
}: StudentEduLayoutProps) {
  const { profile, signOut } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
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

  const tabs = [
    { to: '/', label: 'Overview', icon: Home },
    { to: '/materi', label: 'Materi', icon: BookOpen },
    { to: '/tugas', label: 'Tugas', icon: FileCheck2 },
    { to: '/kuis', label: 'Kuis', icon: ClipboardList },
    { to: '/nilai', label: 'Nilai', icon: Award },
  ]

  const initials = (profile?.nama || 'MR')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('')

  return (
    <div className="min-h-screen bg-[#F6F9F8] text-slate-900">
      {/* Row 1: Top Header */}
      <header className="no-print sticky top-0 z-30 border-b border-[#EBF1EF] bg-white">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6">
          {/* Brand + Search */}
          <div className="flex flex-1 items-center gap-5">
            <Link to="/" className="flex items-center gap-2.5 shrink-0">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1A9E8F]/10">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
                  <rect x="3" y="4" width="4" height="16" rx="1.5" fill="#F06A6A" />
                  <rect x="10" y="7" width="4" height="13" rx="1.5" fill="#F5B841" />
                  <rect x="17" y="3" width="4" height="17" rx="1.5" fill="#1A9E8F" />
                </svg>
              </div>
              <span className="text-lg font-bold tracking-tight text-slate-900">
                Tisoe
              </span>
            </Link>

            <div className="relative hidden w-full max-w-xs sm:block">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange?.(e.target.value)}
                placeholder="Cari materi, tugas, kuis..."
                className="h-9 w-full rounded-full border border-[#E6ECEA] bg-[#F8FAFA] pl-9 pr-4 text-xs text-slate-700 placeholder:text-slate-400 focus:border-[#1A9E8F] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Right Utility Icons + User Profile */}
          <div className="flex items-center gap-2.5">
            <Link
              to="/kuis"
              title="Jadwal Kuis"
              className="hidden h-9 w-9 items-center justify-center rounded-full border border-[#EBF1EF] bg-white text-slate-500 transition-colors hover:bg-slate-50 sm:inline-flex"
            >
              <Calendar className="h-4 w-4" />
            </Link>
            <button
              type="button"
              title="Mode Terang / Gelap"
              onClick={() => {
                const isDark = document.documentElement.classList.toggle('dark')
                localStorage.setItem('tisoe_theme', isDark ? 'dark' : 'light')
              }}
              className="hidden h-9 w-9 items-center justify-center rounded-full border border-[#EBF1EF] bg-white text-slate-500 transition-colors hover:bg-slate-50 sm:inline-flex"
            >
              <Moon className="h-4 w-4" />
            </button>

            {profile && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2 transition-colors hover:bg-slate-50"
                  >
                    <Avatar className="h-9 w-9 border border-[#E2ECEA]">
                      <AvatarFallback className="bg-[#E7F6F4] text-xs font-bold text-[#1A9E8F]">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="hidden text-left sm:block">
                      <p className="text-xs font-semibold leading-tight text-slate-900">
                        {profile.nama}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {classNameLabel || `NISN ${profile.identifier}`}
                      </p>
                    </div>
                    <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-72 p-0" align="end" sideOffset={8}>
                  <div className="relative bg-slate-50 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {profile.nama}
                      </p>
                      <Badge className="bg-[#E7F6F4] text-[10px] uppercase text-[#1A9E8F] hover:bg-[#E7F6F4]">
                        {profile.role}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500">
                      NISN: {profile.identifier}
                    </p>
                    <div className="absolute bottom-0 left-0 h-px w-full bg-slate-200" />
                  </div>
                  <div className="flex flex-col p-1">
                    <DropdownMenuItem
                      onClick={() => navigate('/')}
                      className="flex cursor-pointer items-start gap-3 rounded-md p-2"
                    >
                      <FaUserCircle className="mt-0.5 shrink-0 text-sm text-slate-400" />
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">Overview</span>
                        <span className="text-xs text-slate-400">
                          Dashboard utama murid
                        </span>
                      </div>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => navigate('/change-password')}
                      className="flex cursor-pointer items-start gap-3 rounded-md p-2"
                    >
                      <FaUserCircle className="mt-0.5 shrink-0 text-sm text-slate-400" />
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">Ganti Password</span>
                        <span className="text-xs text-slate-400">
                          Ubah kata sandi akun
                        </span>
                      </div>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => navigate('/privacy')}
                      className="flex cursor-pointer items-start gap-3 rounded-md p-2"
                    >
                      <FaShieldAlt className="mt-0.5 shrink-0 text-sm text-slate-400" />
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">Kebijakan Privasi</span>
                        <span className="text-xs text-slate-400">
                          Perlindungan data siswa
                        </span>
                      </div>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={signOut}
                      className="mt-1 flex cursor-pointer items-start gap-3 rounded-md p-2 text-red-600 focus:text-red-600"
                    >
                      <FaSignOutAlt className="mt-0.5 shrink-0 text-sm" />
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">Keluar</span>
                        <span className="text-xs text-red-400">
                          Akhiri sesi belajar
                        </span>
                      </div>
                    </DropdownMenuItem>
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>

        {/* Row 2: Horizontal Navigation Tabs */}
        <div className="mx-auto flex max-w-[1400px] items-center gap-6 overflow-x-auto px-4 sm:px-6">
          {tabs.map((tab) => {
            const Icon = tab.icon
            const active = location.pathname === tab.to
            return (
              <Link
                key={tab.to}
                to={tab.to}
                className={cn(
                  'inline-flex items-center gap-2 whitespace-nowrap border-b-2 py-3 text-xs font-medium transition-colors',
                  active
                    ? 'border-[#1A9E8F] font-semibold text-[#1A9E8F]'
                    : 'border-transparent text-slate-400 hover:text-slate-700'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </Link>
            )
          })}
        </div>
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

      <main className="mx-auto max-w-[1400px] px-4 py-5 sm:px-6">
        {children}
      </main>
    </div>
  )
}
