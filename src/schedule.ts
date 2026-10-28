import { dateFromKey, getEntry, Habit, localDateKey } from './model'

export function isScheduled(habit: Habit, dateKey: string): boolean {
  const date = dateFromKey(dateKey)
  if (dateKey < habit.startDate || (habit.endDate && dateKey > habit.endDate)) return false
  if (habit.frequency === 'daily') return true
  if (habit.frequency === 'weekdays') return habit.weekdays.includes(date.getDay())
  if (habit.frequency === 'interval') {
    const elapsed = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(dateFromKey(habit.startDate).getFullYear(), dateFromKey(habit.startDate).getMonth(), dateFromKey(habit.startDate).getDate())) / 86_400_000)
    return elapsed >= 0 && elapsed % Math.max(1, habit.intervalDays) === 0
  }
  if (habit.frequency === 'weekly') return date.getDay() === 0
  return date.getDate() === 1
}

export function periodBounds(dateKey: string, period: 'week' | 'month', monday = true): [string, string] {
  const date = dateFromKey(dateKey)
  if (period === 'month') {
    return [localDateKey(new Date(date.getFullYear(), date.getMonth(), 1, 12)), localDateKey(new Date(date.getFullYear(), date.getMonth() + 1, 0, 12))]
  }
  const offset = monday ? (date.getDay() + 6) % 7 : date.getDay()
  const start = new Date(date)
  start.setDate(date.getDate() - offset)
  const end = new Date(start)
  end.setDate(start.getDate() + 6)
  return [localDateKey(start), localDateKey(end)]
}

export function periodProgress(habit: Habit, dateKey: string, monday = true): { done: number; target: number; completed: boolean } {
  const period = habit.frequency === 'monthly' ? 'month' : 'week'
  const [start, end] = periodBounds(dateKey, period, monday)
  const target = Math.max(1, habit.targetCount)
  const done = habit.entries.filter((entry) => entry.status === 'done' && entry.date >= start && entry.date <= end).length
  return { done, target, completed: done >= target }
}

export function isDueToday(habit: Habit, dateKey: string, monday = true): boolean {
  if (habit.status !== 'active') return false
  if (dateKey < habit.startDate || (habit.endDate && dateKey > habit.endDate)) return false
  if (habit.frequency === 'weekly') {
    return periodProgress(habit, dateKey, monday).done < habit.targetCount
  }
  if (habit.frequency === 'monthly') return periodProgress(habit, dateKey, monday).done < habit.targetCount
  return isScheduled(habit, dateKey)
}

export function scheduledDates(habit: Habit, from: string, to: string): string[] {
  const dates: string[] = []
  const cursor = dateFromKey(from)
  const end = dateFromKey(to)
  while (cursor <= end) {
    const key = localDateKey(cursor)
    if (isScheduled(habit, key)) dates.push(key)
    cursor.setDate(cursor.getDate() + 1)
  }
  return dates
}

export function streakFor(habit: Habit, today: string, monday = true): number {
  if (habit.frequency === 'weekly' || habit.frequency === 'monthly') {
    const period = habit.frequency === 'weekly' ? 'week' : 'month'
    let cursor = today
    let count = 0
    const currentBounds = periodBounds(today, period, monday)
    if (!periodProgress(habit, today, monday).completed) {
      const currentEnd = dateFromKey(currentBounds[1])
      if (dateFromKey(today) <= currentEnd) {
        const prior = dateFromKey(currentBounds[0])
        prior.setDate(prior.getDate() - 1)
        cursor = localDateKey(prior)
      }
    }
    for (let i = 0; i < 260; i++) {
      const bounds = periodBounds(cursor, period, monday)
      if (!periodProgress(habit, bounds[1], monday).completed) break
      count++
      const prior = dateFromKey(bounds[0])
      prior.setDate(prior.getDate() - 1)
      cursor = localDateKey(prior)
    }
    return count
  }
  const cursor = dateFromKey(today)
  if (!getEntry(habit, today) && isScheduled(habit, today)) cursor.setDate(cursor.getDate() - 1)
  let count = 0
  for (let i = 0; i < 3650; i++) {
    const key = localDateKey(cursor)
    if (key < habit.startDate) break
    if (isScheduled(habit, key)) {
      if (getEntry(habit, key)?.status !== 'done') break
      count++
    }
    cursor.setDate(cursor.getDate() - 1)
  }
  return count
}
