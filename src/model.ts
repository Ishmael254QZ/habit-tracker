export type Frequency = 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'interval'
export type HabitStatus = 'active' | 'paused' | 'archived'
export type Entry = { date: string; status: 'done' | 'skipped'; quantity?: number; note?: string }
export type Habit = {
  id: string
  name: string
  description: string
  category: string
  icon: string
  color: string
  frequency: Frequency
  weekdays: number[]
  targetCount: number
  intervalDays: number
  startDate: string
  endDate: string
  reminder: string
  target: number | null
  unit: string
  minimum: string
  status: HabitStatus
  pinned: boolean
  entries: Entry[]
  createdAt: string
}
export type Preferences = { dark: boolean; encouragement: boolean; weekStartsMonday: boolean }
export type AppData = { habits: Habit[]; preferences: Preferences; hasOpened: boolean }

export const CATEGORIES = ['Health', 'Fitness', 'Learning', 'Productivity', 'Personal Care', 'Finance', 'Relationships', 'Home', 'Creativity', 'Custom']
export const COLORS = ['#738b70', '#c47c55', '#7696a2', '#b48f53', '#987b9a', '#6d839f']

export function newHabit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: crypto.randomUUID(),
    name: '',
    description: '',
    category: 'Health',
    icon: '🌱',
    color: COLORS[0],
    frequency: 'daily',
    weekdays: [1, 2, 3, 4, 5, 6, 0],
    targetCount: 3,
    intervalDays: 2,
    startDate: localDateKey(new Date()),
    endDate: '',
    reminder: '',
    target: null,
    unit: '',
    minimum: '',
    status: 'active',
    pinned: false,
    entries: [],
    createdAt: new Date().toISOString(),
    ...overrides,
  }
}

export function localDateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function dateFromKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day, 12)
}

export function getEntry(habit: Habit, date: string): Entry | undefined {
  return habit.entries.find((entry) => entry.date === date)
}

export function addOrReplaceEntry(habit: Habit, entry: Entry): Habit {
  return { ...habit, entries: [...habit.entries.filter((item) => item.date !== entry.date), entry].sort((a, b) => a.date.localeCompare(b.date)) }
}
