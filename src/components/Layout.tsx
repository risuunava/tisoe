import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  ClipboardList,
  FileCheck2,
  Home,
  Moon,
  ShieldCheck,
  Users,
  WifiOff,
} from 'lucide-react'
import { FaSignOutAlt, FaShieldAlt, FaUserCircle } from 'react-icons/fa'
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
import { ThemeToggle } from './ThemeToggle'

export function Layout({ children }: { children: ReactNode }) {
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

  const muridNav = [
    { to: '/', label: 'Dashboard', icon: Home },
    { to: '/materi', label: 'Materi', icon: BookOpen },
    { to: '/tugas', label: 'Tugas', icon: FileCheck2 },
    { to: '/kuis', label: 'Kuis', icon: ClipboardList },
    { to: '/nilai', label: 'Riwayat Nilai', icon: Award },
  ]

  const navItems =
    profile?.role === 'admin'
      ? adminNav
      : profile?.role === 'guru'
        ? guruNav
        : profile?.role === 'murid'
          ? muridNav
          : []

  const initials = (profile?.nama || 'TS')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('')

  return (
    <SidebarProvider
      className="web3-dashboard min-h-screen bg-background text-foreground"
      style={
        {
          '--sidebar-width': '16rem',
          '--sidebar-width-icon': '3.5rem',
        } as CSSProperties
      }
    >
      <Sidebar collapsible="icon" className="no-print border-r border-sidebar-border">
        <SidebarHeader className="p-3">
          <SidebarMenu>
            <SidebarMenuItem className="flex items-center justify-between gap-2">
              <SidebarMenuButton
                asChild
                size="lg"
                className="h-11 px-2 group-data-[collapsible=icon]:hidden"
              >
                <Link to={profile?.role === 'admin' ? '/admin' : profile?.role === 'guru' ? '/guru' : '/'}>
                  <div className="flex size-8 items-center justify-center rounded-xl bg-primary font-bold text-primary-foreground shadow-sm">
                    T
                  </div>
                  <div className="flex flex-col">
                    <span className="text-base font-semibold leading-none">Tisoe</span>
                    <span className="text-[11px] text-muted-foreground">
                      tisoe.my.id
                    </span>
                  </div>
                </Link>
              </SidebarMenuButton>
              <SidebarTrigger />
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent className="gap-4 p-3">
          <SidebarGroup className="p-0">
            <SidebarGroupLabel className="h-7 px-2 text-xs uppercase tracking-wider text-muted-foreground">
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
                          'h-9 gap-3 rounded-lg px-3 text-sm font-medium',
                          active
                            ? 'bg-sidebar-accent text-sidebar-accent-foreground shadow-primary'
                            : 'text-muted-foreground'
                        )}
                      >
                        <Link to={item.to}>
                          <Icon
                            className={cn(
                              'size-4',
                              active ? 'text-sidebar-primary' : ''
                            )}
                          />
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

        <SidebarSeparator />

        <SidebarFooter className="gap-2 p-3">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                tooltip="Kebijakan Privasi"
                className="h-9 gap-3 rounded-lg px-3 text-sm text-muted-foreground"
              >
                <Link to="/privacy">
                  <ShieldCheck className="size-4" />
                  <span>Kebijakan Privasi</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="bg-background">
        <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-background/80 px-4 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <SidebarTrigger className="md:hidden" />
            <span className="hidden text-sm font-medium text-muted-foreground sm:inline">
              Platform Pembelajaran Sekolah
            </span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {profile && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="secondary"
                    size="icon"
                    className="size-9 overflow-hidden rounded-lg p-0 shadow-sm"
                    aria-label="Menu akun"
                  >
                    <Avatar className="size-9 rounded-lg">
                      <AvatarFallback className="rounded-lg bg-primary text-xs font-bold text-primary-foreground">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>

                {/* Gaya dropdown-menu-2 (Watermelon UI) */}
                <DropdownMenuContent className="w-72 p-0" align="end" sideOffset={8}>
                  <div className="relative bg-muted p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold">{profile.nama}</p>
                      <Badge variant="secondary" className="text-[10px] uppercase">
                        {profile.role}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      ID: {profile.identifier}
                    </p>
                    <div className="absolute bottom-0 left-0 h-px w-full bg-border" />
                  </div>
                  <div className="flex flex-col p-1">
                    <DropdownMenuItem
                      onClick={() =>
                        navigate(
                          profile.role === 'admin'
                            ? '/admin'
                            : profile.role === 'guru'
                              ? '/guru'
                              : '/'
                        )
                      }
                      className="flex cursor-pointer items-start gap-3 rounded-md p-2"
                    >
                      <FaUserCircle className="mt-0.5 shrink-0 text-sm text-muted-foreground" />
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">Beranda Akun</span>
                        <span className="text-xs text-muted-foreground">
                          Kembali ke dashboard utama
                        </span>
                      </div>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => navigate('/privacy')}
                      className="flex cursor-pointer items-start gap-3 rounded-md p-2"
                    >
                      <FaShieldAlt className="mt-0.5 shrink-0 text-sm text-muted-foreground" />
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">Kebijakan Privasi</span>
                        <span className="text-xs text-muted-foreground">
                          Perlindungan data &amp; Drive
                        </span>
                      </div>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => {
                        const isDark = document.documentElement.classList.toggle('dark')
                        localStorage.setItem('tisoe_theme', isDark ? 'dark' : 'light')
                      }}
                      className="flex cursor-pointer items-start gap-3 rounded-md p-2"
                    >
                      <Moon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">Ganti Tema</span>
                        <span className="text-xs text-muted-foreground">
                          Mode terang / gelap
                        </span>
                      </div>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={signOut}
                      className="mt-1 flex cursor-pointer items-start gap-3 rounded-md p-2 text-destructive focus:text-destructive"
                    >
                      <FaSignOutAlt className="mt-0.5 shrink-0 text-sm" />
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">Keluar</span>
                        <span className="text-xs text-destructive/80">
                          Akhiri sesi login Anda
                        </span>
                      </div>
                    </DropdownMenuItem>
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </header>

        {!isOnline && (
          <div className="no-print border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-center text-xs font-medium text-amber-600 dark:text-amber-300">
            <span className="inline-flex items-center gap-1.5">
              <WifiOff className="h-3.5 w-3.5" />
              Koneksi internet terputus. Jawaban kuis tetap tersimpan otomatis di
              perangkat Anda.
            </span>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
