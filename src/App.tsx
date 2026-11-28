import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider, useAuth } from '@/contexts/AuthContext'
import { LoginPage } from '@/pages/LoginPage'
import { ChangePasswordPage } from '@/pages/ChangePasswordPage'
import { PrivacyPage } from '@/pages/PrivacyPage'
import { MasterDataPage } from '@/pages/admin/MasterDataPage'
import { UsersImportPage } from '@/pages/admin/UsersImportPage'
import { PlottingPage } from '@/pages/admin/PlottingPage'
import { GuruDashboardPage } from '@/pages/guru/GuruDashboardPage'
import { GuruMaterialsPage } from '@/pages/guru/GuruMaterialsPage'
import { GuruAssignmentsPage } from '@/pages/guru/GuruAssignmentsPage'
import { GuruQuizzesPage } from '@/pages/guru/GuruQuizzesPage'
import { GuruRekapPage } from '@/pages/guru/GuruRekapPage'
import { DriveCallbackPage } from '@/pages/guru/DriveCallbackPage'
import { MuridDashboardPage } from '@/pages/murid/MuridDashboardPage'
import { MuridMaterialsPage } from '@/pages/murid/MuridMaterialsPage'
import { MuridAssignmentsPage } from '@/pages/murid/MuridAssignmentsPage'
import { MuridQuizzesPage } from '@/pages/murid/MuridQuizzesPage'
import { MuridGradesPage } from '@/pages/murid/MuridGradesPage'
import type { UserRole } from '@/types/database'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 3,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

function homeForRole(role: UserRole): string {
  if (role === 'admin') return '/admin'
  if (role === 'guru') return '/guru'
  return '/'
}

function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: JSX.Element
  allowedRoles?: UserRole[]
}) {
  const { session, profile, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        Memuat Tisoe...
      </div>
    )
  }

  if (!session || !profile) {
    return <Navigate to="/login" replace />
  }

  if (profile.must_change_password) {
    return <Navigate to="/ganti-password" replace />
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    return <Navigate to={homeForRole(profile.role)} replace />
  }

  return children
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/ganti-password" element={<ChangePasswordPage />} />
            <Route
              path="/drive-callback"
              element={
                <ProtectedRoute allowedRoles={['guru', 'admin']}>
                  <DriveCallbackPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <MasterDataPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <UsersImportPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/plotting"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <PlottingPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/guru"
              element={
                <ProtectedRoute allowedRoles={['guru']}>
                  <GuruDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/guru/materi"
              element={
                <ProtectedRoute allowedRoles={['guru']}>
                  <GuruMaterialsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/guru/tugas"
              element={
                <ProtectedRoute allowedRoles={['guru']}>
                  <GuruAssignmentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/guru/kuis"
              element={
                <ProtectedRoute allowedRoles={['guru']}>
                  <GuruQuizzesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/guru/rekap"
              element={
                <ProtectedRoute allowedRoles={['guru']}>
                  <GuruRekapPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/"
              element={
                <ProtectedRoute allowedRoles={['murid']}>
                  <MuridDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/materi"
              element={
                <ProtectedRoute allowedRoles={['murid']}>
                  <MuridMaterialsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/tugas"
              element={
                <ProtectedRoute allowedRoles={['murid']}>
                  <MuridAssignmentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/kuis"
              element={
                <ProtectedRoute allowedRoles={['murid']}>
                  <MuridQuizzesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/nilai"
              element={
                <ProtectedRoute allowedRoles={['murid']}>
                  <MuridGradesPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}
