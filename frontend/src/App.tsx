import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'react-hot-toast'
import { useAuthStore } from './store/authStore'

// Auth pages
import LoginPage        from './pages/auth/LoginPage'
import RegisterPage     from './pages/auth/RegisterPage'
import AuthCallback     from './pages/auth/AuthCallback'

// Client pages
import SearchPage       from './pages/client/SearchPage'
import SalonDetailPage  from './pages/client/SalonDetailPage'
import BookingPage      from './pages/client/BookingPage'
import MyBookingsPage   from './pages/client/MyBookingsPage'
import FavoritesPage    from './pages/client/FavoritesPage'
import ProfilePage      from './pages/client/ProfilePage'

// Salon pages
import SalonDashboard   from './pages/salon/DashboardPage'
import SalonCalendar    from './pages/salon/CalendarPage'
import SalonServices    from './pages/salon/ServicesPage'
import SalonSettings    from './pages/salon/SettingsPage'
import SalonSubscription from './pages/salon/SubscriptionPage'

// Layout
import ClientLayout     from './components/ui/ClientLayout'
import SalonLayout      from './components/ui/SalonLayout'
import PrivateRoute     from './components/ui/PrivateRoute'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 min
      retry: 1
    }
  }
})

export default function App() {
  const init = useAuthStore(s => s.init)

  useEffect(() => { init() }, [init])

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {/* ─── Auth ──────────────────────────────────────── */}
          <Route path="/login"          element={<LoginPage />} />
          <Route path="/register"       element={<RegisterPage />} />
          <Route path="/auth/callback"  element={<AuthCallback />} />

          {/* ─── Client (public + protected) ───────────────── */}
          <Route element={<ClientLayout />}>
            <Route index                  element={<SearchPage />} />
            <Route path="/search"         element={<SearchPage />} />
            <Route path="/salon/:id"      element={<SalonDetailPage />} />
            <Route path="/salon/:id/book" element={
              <PrivateRoute><BookingPage /></PrivateRoute>
            } />
            <Route path="/bookings" element={
              <PrivateRoute><MyBookingsPage /></PrivateRoute>
            } />
            <Route path="/favorites" element={
              <PrivateRoute><FavoritesPage /></PrivateRoute>
            } />
            <Route path="/profile" element={
              <PrivateRoute><ProfilePage /></PrivateRoute>
            } />
          </Route>

          {/* ─── Salon Dashboard ────────────────────────────── */}
          <Route path="/salon" element={
            <PrivateRoute requiredRole="SALON_OWNER">
              <SalonLayout />
            </PrivateRoute>
          }>
            <Route index               element={<Navigate to="/salon/dashboard" replace />} />
            <Route path="dashboard"    element={<SalonDashboard />} />
            <Route path="calendar"     element={<SalonCalendar />} />
            <Route path="services"     element={<SalonServices />} />
            <Route path="settings"     element={<SalonSettings />} />
            <Route path="subscription" element={<SalonSubscription />} />
          </Route>

          {/* ─── Fallback ───────────────────────────────────── */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>

      <Toaster
        position="top-right"
        toastOptions={{
          style: { background: '#1f2937', color: '#f9fafb', borderRadius: '12px' },
          success: { iconTheme: { primary: '#ec4899', secondary: '#fff' } },
          error: { iconTheme: { primary: '#ef4444', secondary: '#fff' } }
        }}
      />
    </QueryClientProvider>
  )
}
