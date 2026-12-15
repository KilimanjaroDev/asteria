import type { GoalId } from './goals'

const SIGNS: Record<GoalId, string> = {
  // Guiding star
  selfGrowth: 'M20 9l3 10 9 3-9 3-3 10-3-10-9-3 9-3ZM11 12l2 2M29 12l-2 2M11 32l2-2M29 32l-2-2',
  // Sword
  fitness: 'M20 8l3 4v17h-6V12ZM20 13v13M12 29h16M20 29v7M18 37h4',
  // Open book
  knowledge: 'M20 15c-3-3-7-3-11-2v17c4-1 8-1 11 2 3-3 7-3 11-2V13c-4-1-8-1-11 2ZM20 15v17M13 18l3 1M13 23l3 1M27 18l-3 1M27 23l-3 1',
  // Scales
  career: 'M20 10v24M14 35h12M10 15h20M10 15l-4 10h8ZM30 15l-4 10h8ZM6 25c1 4 7 4 8 0M26 25c1 4 7 4 8 0',
  // Helmet
  discipline: 'M11 33V20c0-7 4-11 9-11s9 4 9 11v13l-6 3h-6ZM11 21h18M20 21v15M14 25h3M23 25h3',
  // Lotus
  harmony: 'M20 12c5 6 5 13 0 19-5-6-5-13 0-19ZM20 31c-7 1-12-3-13-10 4 0 7 1 9 4M20 31c7 1 12-3 13-10-4 0-7 1-9 4M13 36h14',
}

export function PathEmblem({ goal }: { goal: GoalId }) {
  return (
    <svg className="path-emblem" viewBox="0 0 40 46" aria-hidden="true" focusable="false">
      <path className="path-emblem__shield" d="M2 3h36v20c0 11-8 18-18 21C10 41 2 34 2 23Z" />
      <path className="path-emblem__sign" d={SIGNS[goal]} />
    </svg>
  )
}
