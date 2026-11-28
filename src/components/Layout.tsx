import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  BookOpen,
  Calendar,
  ClipboardList,
  FileCheck2,
  Home,
  ShieldCheck,
  Users,
  WifiOff,
} from 'lucide-react'
import { FaSignOutAlt, FaUserCircle } from 'react-icons/fa'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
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
          <div className="flex items-center gap-3">
            <SidebarTrigger className="h-8 w-8 rounded-[3px] border border-gray-200 text-gray-700 hover:bg-gray-100 hover:text-black transition-colors" />
            <span className="hidden text-xs font-semibold text-gray-500 sm:inline">
              Platform Pembelajaran Sekolah
            </span>
          </div>

          <div className="flex items-center gap-3">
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
