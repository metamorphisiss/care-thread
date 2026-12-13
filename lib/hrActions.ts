/** Team-level actions HR has planned or started. Never about individuals. */
export interface TeamAction {
  team: string
  title: string
  owner: string
  due: string
  status: 'Done' | 'In progress' | 'Planned'
  /** Weeks before the demo week that the action started; drawn as a pin on the trend. */
  startedWeeksAgo?: number
}

export const TEAM_ACTIONS: TeamAction[] = [
  {
    team: 'All teams',
    title: 'Remind everyone that check-ins are private and never shown to HR',
    owner: 'HR',
    due: '2026-12-18',
    status: 'Done',
    startedWeeksAgo: 5,
  },
  {
    team: 'Customer Support',
    title: 'Rotate on-call so nobody covers two weekends in a row',
    owner: 'Support lead',
    due: '2026-12-22',
    status: 'In progress',
    startedWeeksAgo: 1,
  },
  {
    team: 'Sales',
    title: 'Meeting-free Friday afternoons through quarter end',
    owner: 'Sales director',
    due: '2026-12-31',
    status: 'Planned',
  },
]
