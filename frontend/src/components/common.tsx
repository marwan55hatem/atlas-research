// Small pieces several screens share.
export const PAPER = ['#fde68a', '#bbf7d0', '#fbcfe8', '#bfdbfe', '#ddd6fe']

export const WHO = { planner: '#6d28d9', writer: '#0e7490', critic: '#be123c', researchers: ['#b45309', '#15803d', '#a21caf', '#1d4ed8', '#4338ca'] }

/** The springy entrance used for anything an agent drops on the board. */
export const pop = { initial: { opacity: 0, scale: 0.3 }, animate: { opacity: 1, scale: 1 }, transition: { type: 'spring' as const, stiffness: 280, damping: 18 } }

export const Wait = ({ error }: { error?: Error | null }) => (
  <p className="cv-wrap cv-soft" role={error ? 'alert' : 'status'}>
    {error ? error.message : 'Loading…'}
  </p>
)
