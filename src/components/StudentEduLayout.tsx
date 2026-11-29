import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  BookOpen,
  ClipboardCheck,
  FolderOpen,
  Home,
  LogOut,
  User,
  UserCheck,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

interface StudentEduLayoutProps {
  children: ReactNode
}

export function StudentEduLayout({ children }: StudentEduLayoutProps) {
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

  const navItems = [
    { to: '/', label: 'Home', mobileLabel: 'Home', icon: Home },
    { to: '/mata-pelajaran', label: 'Mata Pelajaran', mobileLabel: 'Mapel', icon: BookOpen },
    { to: '/materi', label: 'Materi', mobileLabel: 'Materi', icon: FolderOpen },
    { to: '/tugas', label: 'Tugas', mobileLabel: 'Tugas', icon: ClipboardCheck },
    { to: '/absen', label: 'Absensi', mobileLabel: 'Absen', icon: UserCheck },
  ]

  const initials = (profile?.nama || 'Murid')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('')

  return (
    <div className="min-h-screen bg-[#F3F4F6] text-slate-900 font-sans antialiased">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 h-16 border-b border-gray-200 bg-white">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between px-4 sm:px-8">
          {/* Sisi Kiri: Logo + Menu Tabs Desktop */}
          <div className="flex items-center gap-8 sm:gap-12">
            <Link to="/" className="flex items-center gap-2">
              <img
                src="/logo.png"
                alt="Tisoe Logo"
                className="h-8 w-auto object-contain"
              />
            </Link>

            {/* Desktop Navigation Tabs - Disembunyikan di Mobile */}
            <nav className="hidden md:flex items-center gap-1.5 sm:gap-2">
              {navItems.map((item) => {
                const isActive =
                  item.to === '/'
                    ? location.pathname === '/'
                    : location.pathname.startsWith(item.to)
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={cn(
                      'px-3 py-1.5 text-xs font-medium transition-colors rounded-[3px]',
                      isActive
                        ? 'bg-black text-white'
                        : 'text-black hover:text-gray-600'
                    )}
                  >
                    {item.label}
                  </Link>
                )
              })}
            </nav>
          </div>

          {/* Sisi Kanan: Profile dengan avatar */}
          <div className="flex items-center h-full">
            <div className="h-7 w-px bg-gray-200 mr-4 hidden sm:block" />

            {profile && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="flex items-center gap-3 py-1 px-1 rounded hover:bg-gray-50 focus:outline-none transition-colors"
                  >
                    <Avatar className="h-9 w-9 border border-gray-200">
                      <AvatarFallback className="bg-slate-800 text-xs font-semibold text-white">
                        {initials}
                      </AvatarFallback>
                    </Avatar>

                    <div className="text-left hidden sm:block">
                      <p className="text-xs sm:text-sm font-semibold text-black leading-tight">
                        {profile.nama}
                      </p>
                      <p className="text-[11px] text-gray-500 capitalize">
                        Student
                      </p>
                    </div>
                  </button>
                </DropdownMenuTrigger>

                <DropdownMenuContent
                  className="w-48 p-1 rounded-md border border-gray-200 shadow-md bg-white"
                  align="end"
                  sideOffset={8}
                >
                  <div className="px-3 py-2 text-xs border-b border-gray-100">
                    <p className="font-semibold text-gray-900 leading-tight">{profile.nama}</p>
                    <p className="text-gray-500 capitalize text-[11px] mt-0.5">
                      {profile.role === 'admin' ? 'Administrator' : profile.role === 'guru' ? 'Guru' : 'Murid'}
                    </p>
                  </div>

                  <div className="flex flex-col p-1">
                    <DropdownMenuItem
                      onClick={() => navigate('/profil')}
                      className="flex cursor-pointer items-center gap-2 rounded px-2.5 py-1.5 text-xs text-gray-700 hover:bg-gray-100"
                    >
                      <User className="h-3.5 w-3.5 text-gray-500" />
                      <span>Profile saya</span>
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      onClick={signOut}
                      className="mt-0.5 flex cursor-pointer items-center gap-2 rounded px-2.5 py-1.5 text-xs text-red-600 hover:bg-red-50"
                    >
                      <LogOut className="h-3.5 w-3.5 text-red-500" />
                      <span>Keluar</span>
                    </DropdownMenuItem>
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </header>

      {!isOnline && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-800">
          Koneksi internet terputus. Jawaban Anda tetap tersimpan otomatis di perangkat.
        </div>
      )}

      {/* Main Content Area - Tambahkan padding bawah di mobile agar tidak tertutup bottom nav */}
      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 pb-24 md:pb-8">
        {children}
      </main>

      {/* Mobile Bottom Navigation Bar (Sesuai Referensi Gambar Foto Kedua) */}
      <nav
        aria-label="Navigasi Bawah Murid"
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md border-t border-gray-200 px-3 pt-2 pb-3 shadow-[0_-2px_12px_rgba(0,0,0,0.06)]"
      >
        <div className="flex items-end justify-around max-w-md mx-auto">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive =
              item.to === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(item.to)

            return (
              <Link
                key={item.to}
                to={item.to}
                className="flex flex-col items-center justify-center min-w-[64px] select-none"
              >
                {isActive ? (
                  <div className="flex flex-col items-center -mt-5 transition-transform duration-200 ease-out">
                    <div className="flex size-11 items-center justify-center rounded-full bg-black text-white shadow-lg shadow-black/25 ring-4 ring-white">
                      <Icon className="size-5" />
                    </div>
                    <span className="mt-1 text-[11px] font-bold text-black tracking-tight">
                      {item.mobileLabel || item.label}
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center py-1 text-gray-400 hover:text-black transition-colors">
                    <div className="flex size-9 items-center justify-center rounded-full">
                      <Icon className="size-5" />
                    </div>
                    <span className="text-[10px] font-medium text-gray-500">
                      {item.mobileLabel || item.label}
                    </span>
                  </div>
                )}
              </Link>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
