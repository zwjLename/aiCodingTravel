import { Routes, Route } from 'react-router-dom'
import { useAuthStore } from '@stores/authStore'
import MainLayout from '@components/layout/MainLayout'
import HomePage from '@pages/Home'
import TripPlannerPage from '@pages/TripPlanner'
import TripDetailPage from '@pages/TripDetail'
import MyTripsPage from '@pages/MyTrips'
import LoginPage from '@pages/Login'
import RegisterPage from '@pages/Register'
import ProtectedRoute from '@components/auth/ProtectedRoute'

function App() {
  const { isAuthenticated } = useAuthStore()

  return (
    <Routes>
      <Route path="/" element={<MainLayout />}>
        <Route index element={<HomePage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="trip/:id" element={<TripDetailPage />} />
        <Route
          path="planner"
          element={
            <ProtectedRoute isAuthenticated={isAuthenticated}>
              <TripPlannerPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="my-trips"
          element={
            <ProtectedRoute isAuthenticated={isAuthenticated}>
              <MyTripsPage />
            </ProtectedRoute>
          }
        />
      </Route>
    </Routes>
  )
}

export default App
