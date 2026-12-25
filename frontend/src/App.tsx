import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Shell from './components/Shell'
import { Loading } from './components/ui'
import { useAuth } from './lib/auth'
import Landing from './pages/Landing'
import Scan from './pages/Scan'

const History = lazy(() => import('./pages/History'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Library = lazy(() => import('./pages/Library'))
const Weather = lazy(() => import('./pages/Weather'))
const Field = lazy(() => import('./pages/Field'))
const About = lazy(() => import('./pages/About'))
const Login = lazy(() => import('./pages/Login'))
const Settings = lazy(() => import('./pages/Settings'))
const Admin = lazy(() => import('./pages/Admin'))

function Private({ children, admin }: { children: React.ReactNode; admin?: boolean }) {
  const { user, ready } = useAuth(), at = useLocation()
  if (!ready) return <Loading />
  if (!user) return <Navigate to="/login" state={{ from: at.pathname }} replace />
  if (admin && !user.is_admin) return <Navigate to="/dashboard" replace />
  return children
}

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return (
    <Shell>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/scan" element={<Scan />} />
          <Route path="/diseases" element={<Library />} />
          <Route path="/weather" element={<Weather />} />
          <Route path="/field" element={<Field />} />
          <Route path="/model" element={<About />} />
          <Route path="/login" element={<Login />} />
          <Route path="/history" element={<Private><History /></Private>} />
          <Route path="/dashboard" element={<Private><Dashboard /></Private>} />
          <Route path="/settings" element={<Private><Settings /></Private>} />
          <Route path="/admin" element={<Private admin><Admin /></Private>} />
          <Route path="*" element={<div className="wrap py-20"><h1 className="text-3xl">This page does not exist</h1><a className="btn btn-dark mt-6" href="/">Go to the home page</a></div>} />
        </Routes>
      </Suspense>
    </Shell>
  )
}
