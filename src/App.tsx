import { Routes, Route, Navigate } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import Dashboard from '@/pages/Dashboard'
import Workout from '@/pages/Workout'
import Plan from '@/pages/Plan'
import Yoga from '@/pages/Yoga'
import Ayurveda from '@/pages/Ayurveda'
import Intake from '@/pages/Intake'
import Settings from '@/pages/Settings'
import More from '@/pages/More'
import SessionDetail from '@/pages/SessionDetail'
import Progress from '@/pages/Progress'
import Tools from '@/pages/Tools'
import FiveThreeOneGuide from '@/pages/FiveThreeOneGuide'
import { SHOW_AYURVEDA_LOG, SHOW_YOGA } from '@/config/features'

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/workout" element={<Workout />} />
        <Route path="/plan" element={<Plan />} />
        <Route path="/workout/progress" element={<Progress />} />
        <Route path="/workout/tools" element={<Tools />} />
        <Route path="/workout/tools/guide" element={<FiveThreeOneGuide />} />
        <Route path="/workout/session/:id" element={<SessionDetail />} />
        {SHOW_YOGA && <Route path="/yoga" element={<Yoga />} />}
        {SHOW_AYURVEDA_LOG && <Route path="/ayurveda" element={<Ayurveda />} />}
        <Route path="/intake" element={<Intake />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/more" element={<More />} />
        {/* A hidden module's route, or a typo, rendered an empty shell — nav
            and chrome with nothing in it and no way to tell that was not a
            loading failure. Anything unmatched goes Home instead. `replace`
            so Back does not bounce straight into the same dead route. */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  )
}
