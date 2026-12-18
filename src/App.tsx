import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './lib/auth'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Expenses from './pages/Expenses'
import Mining from './pages/Mining'
import Plant from './pages/Plant'
import Vehicles from './pages/Vehicles'
import Diesel from './pages/Diesel'
import Staff from './pages/Staff'
import Sales, { InvoicePrint } from './pages/Sales'
import Purchases from './pages/Purchases'
import Payments from './pages/Payments'
import Accounting from './pages/Accounting'
import Transport from './pages/Transport'
import Reports from './pages/Reports'
import Units from './pages/Units'
import Users from './pages/Users'
import Backup from './pages/Backup'
import Lists from './pages/Lists'
import type { ModuleKey } from './types'
import { EmptyState } from './components/ui'
import { ReactNode } from 'react'

function Guard({ m, children }: { m: ModuleKey; children: ReactNode }) {
  const { can } = useAuth()
  if (!can(m)) return <EmptyState title="You do not have access to this page" hint="Please ask the owner to give you access." />
  return <>{children}</>
}

export default function App() {
  const { user, can } = useAuth()
  if (!user) return <Login />
  const home = can('dashboard') ? <Dashboard /> : <Navigate to="/expenses" replace />
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={home} />
        <Route path="expenses/*" element={<Guard m="expenses"><Expenses /></Guard>} />
        <Route path="mining/*" element={<Guard m="mining"><Mining /></Guard>} />
        <Route path="plant/*" element={<Guard m="plant"><Plant /></Guard>} />
        <Route path="vehicles/*" element={<Guard m="vehicles"><Vehicles /></Guard>} />
        <Route path="diesel/*" element={<Guard m="diesel"><Diesel /></Guard>} />
        <Route path="staff/*" element={<Guard m="staff"><Staff /></Guard>} />
        <Route path="sales/*" element={<Guard m="sales"><Sales /></Guard>} />
        <Route path="sales/:id/print" element={<Guard m="sales"><InvoicePrint /></Guard>} />
        <Route path="purchases/*" element={<Guard m="purchases"><Purchases /></Guard>} />
        <Route path="payments/*" element={<Guard m="payments"><Payments /></Guard>} />
        <Route path="accounting/*" element={<Guard m="accounting"><Accounting /></Guard>} />
        <Route path="transport/*" element={<Guard m="transport"><Transport /></Guard>} />
        <Route path="reports/*" element={<Guard m="reports"><Reports /></Guard>} />
        <Route path="units/*" element={<Guard m="units"><Units /></Guard>} />
        <Route path="lists/*" element={<Guard m="units"><Lists /></Guard>} />
        <Route path="users/*" element={<Guard m="users"><Users /></Guard>} />
        <Route path="backup/*" element={<Guard m="backup"><Backup /></Guard>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
