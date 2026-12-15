/** What the player wants to grow in. Each goal is also a path with its own emblem. */
export const GOALS = ['selfGrowth', 'fitness', 'knowledge', 'career', 'discipline', 'harmony'] as const
export type GoalId = (typeof GOALS)[number]
