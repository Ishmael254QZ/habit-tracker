import { AppData, Habit, localDateKey } from './model'

const STORAGE_KEY = 'daymark.data.v1'
const today = localDateKey(new Date())

const starterHabits: Habit[] = [
  { ...base('Drink a glass of water', 'A small reset for body and mind.', 'Health', '💧', '#7696a2', 2, 'glasses'), entries: [{ date: today, status: 'done', quantity: 1 }] },
  base('Read a few pages', 'Make a little room for curiosity.', 'Learning', '📖', '#b48f53', 10, 'pages'),
  base('Step outside', 'A few minutes of fresh air counts.', 'Personal Care', '☀️', '#c47c55', null, ''),
  { ...base('Stretch gently', 'A softer start to the day.', 'Fitness', '🧘', '#987b9a', null, ''), frequency: 'weekdays', weekdays: [1, 2, 3, 4, 5] },
]
function base(name: string, description: string, category: string, icon: string, color: string, target: number | null, unit: string): Habit {
  return {
    id: crypto.randomUUID(), name, description, category, icon, color, frequency: 'daily', weekdays: [1, 2, 3, 4, 5, 6, 0],
    targetCount: 3, intervalDays: 2, startDate: today, endDate: '', reminder: '', target, unit, minimum: '',
    status: 'active', pinned: false, entries: [], createdAt: new Date().toISOString(),
  }
}

export const initialData: AppData = { habits: starterHabits, preferences: { dark: false, encouragement: true, weekStartsMonday: true }, hasOpened: false }

export function loadData(): AppData {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return initialData
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') throw new Error('Saved data is not an object.')
    const data = parsed as Partial<AppData>
    if (!Array.isArray(data.habits) || !data.preferences) throw new Error('Saved data is incomplete.')
    return { habits: data.habits, preferences: { ...initialData.preferences, ...data.preferences }, hasOpened: Boolean(data.hasOpened) }
  } catch (error) {
    console.error('Unable to load Daymark data from this browser.', error)
    return initialData
  }
}

export function saveData(data: AppData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

export function exportData(data: AppData): void {
  const blob = new Blob([JSON.stringify({ ...data, exportedAt: new Date().toISOString() }, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `daymark-backup-${localDateKey(new Date())}.json`
  link.click()
  URL.revokeObjectURL(url)
}

export function importData(file: File): Promise<AppData> {
  return file.text().then((text) => {
    const parsed: unknown = JSON.parse(text)
    if (!parsed || typeof parsed !== 'object' || !Array.isArray((parsed as AppData).habits) || !(parsed as AppData).preferences) {
      throw new Error('That file is not a valid Daymark backup.')
    }
    return parsed as AppData
  })
}
