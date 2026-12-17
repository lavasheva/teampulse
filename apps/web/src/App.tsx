import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { WorkspaceLayout } from './components/layout'
import { RequireSession } from './components/session'
import { Invite, Login, Member, NotFound, Overview, Participants, Projects, Report, Settings, Summaries, Team } from './pages'
import { paths } from './routes'
import { Plans } from './pages/plans'
import { useWorkspace, useWorkspaceStorageEvents } from './data/workspace'
import { lazy, Suspense } from 'react'

const ApiApp = lazy(() => import('./api/App'))

function DemoPlans() {
  const user = useWorkspace().data?.user
  return user ? <Plans key={user.id} account={`demo:${user.id}`} /> : null
}

function DemoApp() {
  useWorkspaceStorageEvents()
  return (
    <BrowserRouter>
      <Routes>
        <Route index element={<Navigate to={paths.projects} replace />} />
        <Route path="login" element={<Login />} />
        <Route path="invite/:code" element={<Invite />} />
        <Route element={<RequireSession />}>
          <Route element={<WorkspaceLayout />}>
            <Route path="projects" element={<Projects />} />
            <Route path="plans" element={<DemoPlans />} />
            <Route path="projects/:projectId">
              <Route index element={<Overview />} />
              <Route path="participants" element={<Participants />} />
              <Route path="summaries" element={<Summaries />} />
              <Route path="settings" element={<Settings />} />
              <Route path="teams/:teamId" element={<Team />} />
              <Route path="teams/:teamId/report" element={<Report />} />
              <Route path="teams/:teamId/members/:memberId" element={<Member />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default function App() {
  return import.meta.env.VITE_DATA_SOURCE === 'api'
    ? <Suspense fallback={<main className="p-8" role="status">Загружаем TeamPulse…</main>}><ApiApp /></Suspense>
    : <DemoApp />
}
