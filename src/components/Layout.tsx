import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  Home,
  Link2,
  ShieldCheck,
  UserCheck,
  Users,
  WifiOff,
} from 'lucide-react'
import { FaGoogleDrive, FaSignOutAlt, FaUserCircle } from 'react-icons/fa'
import { supabase } from '@/lib/supabase'
import { getGoogleDriveAuthUrl } from '@/lib/drive'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
} from '@/components/ui/sidebar'

export function Layout({ children }: { children: ReactNode }) {
  const { profile, signOut } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )

  const { data: driveStatus = 'disconnected' } = useQuery({
    queryKey: ['drive_status', profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_my_drive_status')
      if (error) return 'disconnected'
      return (data as string) || 'disconnected'
    },
    enabled: profile?.role === 'guru',
  })

  const driveAuthUrl = profile?.role === 'guru' ? getGoogleDriveAuthUrl() : null

  useEffect(() => {
    document.documentElement.classList.remove('dark')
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
    { to: '/guru', label: 'Dashboard', icon: Home },
    { to: '/guru/materi', label: 'Materi', icon: BookOpen },
    { to: '/guru/tugas', label: 'Tugas', icon: FileCheck2 },
    { to: '/guru/kuis', label: 'Kuis', icon: ClipboardList },
    { to: '/guru/absen', label: 'Absensi', icon: UserCheck },
    { to: '/guru/rekap', label: 'Rekap Nilai', icon: BarChart3 },
  ]

  const navItems =
    profile?.role === 'admin'
      ? adminNav
      : profile?.role === 'guru'
        ? guruNav
        : []

  const initials = (profile?.nama || 'TS')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('')

  return (
    <SidebarProvider
      className="min-h-screen bg-[#F3F4F6] text-slate-900 font-sans antialiased"
      style={
        {
          '--sidebar-width': '15rem',
          '--sidebar-width-icon': '3.5rem',
        } as CSSProperties
      }
    >
      <Sidebar collapsible="icon" className="no-print border-r border-gray-200 bg-white">
        <SidebarHeader className="p-3 border-b border-gray-100 h-14 flex items-center justify-between">
          <SidebarMenu>
            <SidebarMenuItem className="flex items-center justify-between gap-2">
              <SidebarMenuButton
                asChild
                size="lg"
                className="h-10 px-1 group-data-[collapsible=icon]:hidden hover:bg-transparent"
              >
                <Link to={profile?.role === 'admin' ? '/admin' : '/guru'}>
                  <img src="/logo.png" alt="Tisoe Logo" className="h-7 w-auto object-contain" />
                </Link>
              </SidebarMenuButton>
              <SidebarTrigger className="h-8 w-8 text-gray-500 hover:text-black hover:bg-gray-100 rounded-[3px]" />
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent className="gap-3 p-3">
          <SidebarGroup className="p-0">
            <SidebarGroupLabel className="h-7 px-2 text-[10px] uppercase font-semibold tracking-wider text-gray-400">
              Menu Utama
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                {navItems.map((item) => {
                  const Icon = item.icon
                  const active = location.pathname === item.to
                  return (
                    <SidebarMenuItem key={item.to}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={item.label}
                        className={cn(
                          'h-8 gap-2.5 rounded-[3px] px-2.5 text-xs font-medium transition-colors',
                          active
                            ? 'bg-black text-white hover:bg-black hover:text-white'
                            : 'text-gray-700 hover:text-black hover:bg-gray-100'
                        )}
                      >
                        <Link to={item.to}>
                          <Icon className="size-3.5" />
                          <span>{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarSeparator className="bg-gray-100" />

        <SidebarFooter className="gap-2 p-3 border-t border-gray-100">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                tooltip="Kebijakan Privasi"
                className="h-8 gap-2.5 rounded-[3px] px-2.5 text-xs text-gray-500 hover:text-black hover:bg-gray-100"
              >
                <Link to="/privacy">
                  <ShieldCheck className="size-3.5" />
                  <span>Kebijakan Privasi</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="bg-[#F3F4F6] min-h-screen">
        <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between border-b border-gray-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <SidebarTrigger className="md:hidden" />
            <span className="text-xs font-semibold text-gray-500">
              Platform Pembelajaran Sekolah
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {profile?.role === 'guru' && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className={cn(
                      'h-8 px-2.5 rounded-full border text-xs font-medium flex items-center gap-2 transition-all cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-black',
                      driveStatus === 'connected'
                        ? 'border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70 text-emerald-900'
                        : driveStatus === 'expired'
                          ? 'border-amber-200 bg-amber-50/70 hover:bg-amber-100/70 text-amber-900'
                          : 'border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-700'
                    )}
                    title={
                      driveStatus === 'connected'
                        ? 'Google Drive Terhubung'
                        : driveStatus === 'expired'
                          ? 'Sesi Google Drive Kedaluwarsa'
                          : 'Google Drive Belum Terhubung'
                    }
                  >
                    <FaGoogleDrive
                      className={cn(
                        'h-3.5 w-3.5 shrink-0 transition-colors',
                        driveStatus === 'connected'
                          ? 'text-emerald-600'
                          : driveStatus === 'expired'
                            ? 'text-amber-600'
                            : 'text-gray-400'
                      )}
                    />
                    <span className="hidden md:inline font-semibold text-[11px]">
                      {driveStatus === 'connected'
                        ? 'Drive Aktif'
                        : driveStatus === 'expired'
                          ? 'Drive Expired'
                          : 'Drive'}
                    </span>

                    {/* Simple toggle UI switch */}
                    <span
                      className={cn(
                        'relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors duration-200 ease-in-out',
                        driveStatus === 'connected' ? 'bg-emerald-600' : 'bg-gray-300'
                      )}
                    >
                      <span
                        className={cn(
                          'inline-block size-3 rounded-full bg-white shadow-xs transition duration-200 ease-in-out',
                          driveStatus === 'connected' ? 'translate-x-3.5' : 'translate-x-0.5'
                        )}
                      />
                    </span>
                  </button>
                </DropdownMenuTrigger>

                <DropdownMenuContent
                  className="w-72 p-3 rounded-md border border-gray-200 shadow-lg bg-white"
                  align="end"
                  sideOffset={8}
                >
                  <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                    <div className="flex items-center gap-2">
                      <FaGoogleDrive className="h-4 w-4 text-emerald-600" />
                      <span className="text-xs font-bold text-gray-900">Google Drive Guru</span>
                    </div>
                    {driveStatus === 'connected' ? (
                      <Badge
                        variant="outline"
                        className="rounded-[2px] text-[10px] py-0 px-1.5 font-semibold text-emerald-700 bg-emerald-50 border-emerald-200"
                      >
                        Terhubung
                      </Badge>
                    ) : driveStatus === 'expired' ? (
                      <Badge
                        variant="outline"
                        className="rounded-[2px] text-[10px] py-0 px-1.5 font-semibold text-amber-700 bg-amber-50 border-amber-200"
                      >
                        Kedaluwarsa
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="rounded-[2px] text-[10px] py-0 px-1.5 font-normal text-gray-600 bg-gray-100 border-gray-200"
                      >
                        Belum Terhubung
                      </Badge>
                    )}
                  </div>

                  <div className="py-2.5 text-xs text-gray-600 leading-relaxed">
                    {driveStatus === 'connected' ? (
                      <div className="space-y-1">
                        <p className="flex items-start gap-1.5 text-emerald-700 font-medium text-[11px]">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                          <span>File tugas murid otomatis masuk ke Google Drive Anda.</span>
                        </p>
                        <p className="text-[11px] text-gray-500">
                          Folder tugas dibuat dan disinkronkan langsung saat Anda mempublikasikan tugas.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <p className="flex items-start gap-1.5 text-amber-700 font-medium text-[11px]">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                          <span>
                            {driveStatus === 'expired'
                              ? 'Token otentikasi Google Drive kedaluwarsa.'
                              : 'Akun Google Drive belum terhubung.'}
                          </span>
                        </p>
                        <p className="text-[11px] text-gray-500">
                          Hubungkan akun Google Drive agar murid bisa mengunggah berkas tugas langsung ke penyimpanan Anda.
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-gray-100">
                    {driveAuthUrl ? (
                      <a href={driveAuthUrl} className="block">
                        <Button
                          size="sm"
                          className={cn(
                            'w-full h-8 text-xs font-semibold rounded-[3px] flex items-center justify-center gap-1.5',
                            driveStatus === 'connected'
                              ? 'bg-gray-100 text-gray-800 hover:bg-gray-200 border border-gray-200'
                              : 'bg-black text-white hover:bg-gray-800'
                          )}
                        >
                          <Link2 className="h-3.5 w-3.5" />
                          <span>
                            {driveStatus === 'connected'
                              ? 'Hubungkan Ulang Drive'
                              : 'Hubungkan Google Drive'}
                          </span>
                        </Button>
                      </a>
                    ) : (
                      <p className="text-[10px] text-muted-foreground text-center">
                        <code>VITE_GOOGLE_CLIENT_ID</code> belum diset.
                      </p>
                    )}
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            <div className="h-6 w-px bg-gray-200 hidden sm:block" />
            {profile && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="h-9 gap-2.5 px-2 rounded-[3px] hover:bg-gray-50"
                    aria-label="Menu akun"
                  >
                    <Avatar className="size-8 rounded-full border border-gray-200">
                      <AvatarFallback className="rounded-full bg-black text-[10px] font-bold text-white">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="text-left hidden sm:block">
                      <p className="text-xs font-semibold leading-tight text-black">{profile.nama}</p>
                      <p className="text-[10px] text-gray-500 capitalize">{profile.role}</p>
                    </div>
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent className="w-48 p-1 rounded-md border border-gray-200 shadow-md bg-white" align="end" sideOffset={8}>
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
                      <FaUserCircle className="size-3.5 text-gray-400" />
                      <span>Profile saya</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={signOut}
                      className="mt-0.5 flex cursor-pointer items-center gap-2 rounded px-2.5 py-1.5 text-xs text-red-600 hover:bg-red-50"
                    >
                      <FaSignOutAlt className="size-3.5 text-red-500" />
                      <span>Keluar</span>
                    </DropdownMenuItem>
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </header>

        {!isOnline && (
          <div className="no-print border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-800">
            <span className="inline-flex items-center gap-1.5">
              <WifiOff className="h-3.5 w-3.5" />
              Koneksi internet terputus.
            </span>
          </div>
        )}

        <main className="w-full flex-1 p-4 sm:p-6">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
