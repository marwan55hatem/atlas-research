// Gallery and routes for the design concepts. Once one is chosen it replaces
// the current screens and the others (and this file) can go.
import { lazy, Suspense } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import { motion, MotionConfig } from 'motion/react'

const Constellation = lazy(() => import('./a/Constellation'))
const Marginalia = lazy(() => import('./b/Marginalia'))
const AssemblyLine = lazy(() => import('./c/AssemblyLine'))
const TransitMap = lazy(() => import('./d/TransitMap'))
const Strata = lazy(() => import('./e/Strata'))
const LiveCanvas = lazy(() => import('./f/LiveCanvas'))

const CHOICES = [
  {
    id: 'a',
    name: 'Constellation',
    pitch: 'Mission control. Watch the agents work as a living network, with light travelling along every handover.',
    best: 'Best for a demo video',
    art: 'radial-gradient(circle at 22% 50%, #4de2ff 0 9px, transparent 10px), radial-gradient(circle at 58% 26%, #5cf2b4 0 6px, transparent 7px), radial-gradient(circle at 62% 72%, #b9a2ff 0 6px, transparent 7px), radial-gradient(circle at 84% 48%, #ffc857 0 8px, transparent 9px), linear-gradient(28deg, transparent 49.6%, #4de2ff55 50%, transparent 50.4%), linear-gradient(-24deg, transparent 49.6%, #b9a2ff55 50%, transparent 50.4%), radial-gradient(circle at 80% 0%, #24307a, #0a0f2c 70%)',
  },
  {
    id: 'b',
    name: 'Marginalia',
    pitch: 'A research manuscript. Click a citation and an ink thread draws to the source while the passage is highlighted.',
    best: 'Best for readers and students',
    art: 'linear-gradient(#ffe24a, #ffe24a) 14% 44% / 44% 14px no-repeat, linear-gradient(#b8241d, #b8241d) 72% 0 / 2px 100% no-repeat, repeating-linear-gradient(transparent 0 25px, #d9dce6 25px 26px), #fdfdfb',
  },
  {
    id: 'c',
    name: 'Assembly line',
    pitch: 'Bold and tactile. Claims ride a line through research, drafting and the Critic, who stamps each one.',
    best: 'Best for a memorable brand',
    art: 'linear-gradient(90deg, #a8efc8 0 25%, #ffd93d 0 50%, #ffb3d1 0 75%, #2541ff 0)',
  },
  {
    id: 'd',
    name: 'Transit map',
    pitch: 'The run as a metro network. Trains carry evidence along coloured lines, and rejected work takes the return track.',
    best: 'Best for explaining the pipeline',
    art: 'linear-gradient(#d6002a,#d6002a) 0 30px/100% 12px no-repeat, linear-gradient(#0057b8,#0057b8) 0 66px/100% 12px no-repeat, linear-gradient(#007a37,#007a37) 0 102px/100% 12px no-repeat, linear-gradient(#f0a400,#f0a400) 0 138px/100% 12px no-repeat, radial-gradient(circle at 35% 72px, #fff 0 11px, #101114 12px 17px, transparent 18px), #fff',
  },
  {
    id: 'e',
    name: 'Strata',
    pitch: 'Proof as depth. Click a citation and the claim opens into layers: claim, source passage, verdicts.',
    best: 'Best for an elegant product',
    art: 'linear-gradient(135deg, transparent 30%, rgb(255 255 255 / 0.75) 30% 70%, transparent 70%), radial-gradient(circle at 20% 20%, #cfd4ff, transparent 60%), radial-gradient(circle at 85% 30%, #c3f3ea, transparent 60%), radial-gradient(circle at 60% 100%, #ffdfd4, transparent 60%), #f3f5fb',
  },
  {
    id: 'f',
    name: 'Live canvas',
    pitch: 'A shared whiteboard. Named agent cursors move around, stick up evidence, draft claims and stamp them.',
    best: 'Best for a lively demo',
    art: 'linear-gradient(#fde68a,#fde68a) 18% 30%/64px 56px no-repeat, linear-gradient(#bbf7d0,#bbf7d0) 50% 68%/64px 56px no-repeat, linear-gradient(#fbcfe8,#fbcfe8) 80% 34%/64px 56px no-repeat, radial-gradient(#c9c9d1 1.3px, transparent 1.5px) 0 0/18px 18px #f6f6f7',
  },
]

function Gallery() {
  return (
    <div className="min-h-dvh bg-[#121316] px-5 py-12 text-[#f4f4f5]" style={{ colorScheme: 'dark' }}>
      <div className="mx-auto max-w-[1180px]">
        <h1 className="text-[clamp(30px,5vw,52px)] font-semibold tracking-tight">Six directions for Atlas</h1>
        <p className="mt-2 max-w-[640px] text-[17px] text-[#a1a1aa]">Same features and sample data in each. Open the screens, try them, then tell me which one to keep.</p>
        <ul className="mt-9 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {CHOICES.map((c, i) => (
            <motion.li key={c.id} className="flex flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#1b1c21]" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }} whileHover={{ y: -6 }}>
              <Link to={`/designs/${c.id}`} aria-label={`Open ${c.name}`} className="block h-48" style={{ background: c.art }} />
              <div className="flex flex-1 flex-col p-5">
                <h2 className="text-2xl font-semibold">
                  {c.id.toUpperCase()}. {c.name}
                </h2>
                <p className="mt-2 text-[#d4d4d8]">{c.pitch}</p>
                <p className="mt-2 text-sm text-[#a1a1aa]">{c.best}</p>
                <div className="mt-auto flex flex-wrap gap-2 pt-5">
                  {[
                    ['New research', ''],
                    ['Plan', '/runs/demo/plan'],
                    ['Live run', '/runs/demo/live'],
                    ['Report', '/runs/demo/report'],
                    ['History', '/history'],
                  ].map(([label, path]) => (
                    <Link key={label} to={`/designs/${c.id}${path}`} className="rounded-full border border-white/20 px-3 py-1.5 text-sm hover:bg-white hover:text-black">
                      {label}
                    </Link>
                  ))}
                </div>
              </div>
            </motion.li>
          ))}
        </ul>
        <Link to="/" className="mt-8 inline-block text-[#a1a1aa] underline underline-offset-4 hover:text-white">
          Back to the current design
        </Link>
      </div>
    </div>
  )
}

export default function Designs({ intervalMs = 700 }: { intervalMs?: number }) {
  return (
    <MotionConfig reducedMotion="user">
      <Suspense fallback={<p role="status" className="p-8">Loading…</p>}>
        <Routes>
          <Route index element={<Gallery />} />
          <Route path="a/*" element={<Constellation intervalMs={intervalMs} />} />
          <Route path="b/*" element={<Marginalia intervalMs={intervalMs} />} />
          <Route path="c/*" element={<AssemblyLine intervalMs={intervalMs} />} />
          <Route path="d/*" element={<TransitMap intervalMs={intervalMs} />} />
          <Route path="e/*" element={<Strata intervalMs={intervalMs} />} />
          <Route path="f/*" element={<LiveCanvas intervalMs={intervalMs} />} />
        </Routes>
      </Suspense>
    </MotionConfig>
  )
}
