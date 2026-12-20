import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { GameShell } from './components/game/GameShell'
import { Layout } from './components/Layout'
import { Arena } from './pages/Arena'
import { Landing } from './pages/Landing'

// Charts are the heaviest dependency: only load them when the player opens Insights / Profile.
const Insights = lazy(() => import('./pages/Insights'))
const Profile = lazy(() => import('./pages/Profile'))

function Loading() {
  return (
    <div className="grid min-h-[60vh] place-items-center" role="status" aria-label="Loading">
      <div className="relative h-14 w-14">
        <div className="absolute inset-0 animate-ping rounded-full bg-accent/40" />
        <div className="absolute inset-3 rounded-full bg-gradient-to-br from-accent to-accent2" />
      </div>
    </div>
  )
}

export function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Landing />} />
          <Route path="play" element={<Arena />} />
          <Route path="play/:mode" element={<GameShell />} />
          <Route path="insights" element={<Insights />} />
          <Route path="profile" element={<Profile />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
