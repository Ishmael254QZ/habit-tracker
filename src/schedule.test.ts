import { describe, expect, it } from 'vitest'
import { localDateKey, newHabit, dateFromKey } from './model'
import { isDueToday, isScheduled, periodBounds, periodProgress, scheduledDates, streakFor } from './schedule'

describe('habit scheduling', () => {
  it('only schedules selected weekdays and respects habit dates', () => {
    const habit = newHabit({ startDate: '2025-01-06', frequency: 'weekdays', weekdays: [1, 3], endDate: '2025-01-09' })
    expect(isScheduled(habit, '2025-01-06')).toBe(true)
    expect(isScheduled(habit, '2025-01-07')).toBe(false)
    expect(isScheduled(habit, '2025-01-13')).toBe(false)
    expect(isScheduled(habit, '2025-01-10')).toBe(false)
  })

  it('anchors custom intervals to the local start date across month boundaries', () => {
    const habit = newHabit({ startDate: '2025-01-30', frequency: 'interval', intervalDays: 3 })
    expect(isScheduled(habit, '2025-02-02')).toBe(true)
    expect(isScheduled(habit, '2025-02-03')).toBe(false)
  })

  it('keeps local date keys stable through a daylight-saving transition', () => {
    const habit = newHabit({ startDate: '2025-03-08', frequency: 'interval', intervalDays: 2 })
    expect(localDateKey(dateFromKey('2025-03-09'))).toBe('2025-03-09')
    expect(isScheduled(habit, '2025-03-10')).toBe(true)
    expect(isScheduled(habit, '2025-03-11')).toBe(false)
  })

  it('tracks weekly targets separately from single-day schedules', () => {
    const habit = newHabit({ frequency: 'weekly', targetCount: 2, startDate: '2025-02-01', entries: [{ date: '2025-02-03', status: 'done' }] })
    expect(periodBounds('2025-02-05', 'week', true)).toEqual(['2025-02-03', '2025-02-09'])
    expect(periodProgress(habit, '2025-02-05')).toMatchObject({ done: 1, target: 2, completed: false })
    expect(isDueToday(habit, '2025-02-05')).toBe(true)
    expect(isDueToday({ ...habit, entries: [{ date: '2025-02-03', status: 'done' }, { date: '2025-02-04', status: 'done' }] }, '2025-02-05')).toBe(false)
  })

  it('supports a completion at any point in a calendar month', () => {
    const habit = newHabit({ frequency: 'monthly', targetCount: 2, startDate: '2025-02-01', entries: [{ date: '2025-02-02', status: 'done' }] })
    expect(periodProgress(habit, '2025-02-28')).toMatchObject({ done: 1, target: 2, completed: false })
    expect(isDueToday(habit, '2025-02-28')).toBe(true)
    const complete = { ...habit, entries: [...habit.entries, { date: '2025-02-28', status: 'done' as const }] }
    expect(periodProgress(complete, '2025-02-28')).toMatchObject({ done: 2, target: 2, completed: true })
    expect(isDueToday(complete, '2025-02-28')).toBe(false)
  })

  it('does not count paused habits as due', () => {
    expect(isDueToday(newHabit({ status: 'paused' }), '2025-02-03')).toBe(false)
  })

  it('does not make weekly or monthly targets due outside their active dates', () => {
    const future = newHabit({ frequency: 'weekly', startDate: '2025-02-06' })
    const ended = newHabit({ frequency: 'monthly', startDate: '2025-02-01', endDate: '2025-02-27' })
    expect(isDueToday(future, '2025-02-05')).toBe(false)
    expect(isDueToday(ended, '2025-02-28')).toBe(false)
  })

  it('counts streaks on scheduled days only', () => {
    const habit = newHabit({
      frequency: 'weekdays', weekdays: [1, 3, 5], startDate: '2025-02-03',
      entries: [
        { date: '2025-02-03', status: 'done' },
        { date: '2025-02-05', status: 'done' },
        { date: '2025-02-07', status: 'done' },
      ],
    })
    expect(streakFor(habit, '2025-02-08')).toBe(3)
  })

  it('keeps weekly target streaks through an unfinished current week', () => {
    const habit = newHabit({
      frequency: 'weekly',
      targetCount: 2,
      startDate: '2025-01-20',
      entries: [
        { date: '2025-01-27', status: 'done' },
        { date: '2025-01-29', status: 'done' },
        { date: '2025-02-03', status: 'done' },
        { date: '2025-02-05', status: 'done' },
      ],
    })
    expect(streakFor(habit, '2025-02-11')).toBe(2)
  })

  it('enumerates local dates without counting unscheduled days', () => {
    const habit = newHabit({ startDate: '2025-03-01', frequency: 'weekdays', weekdays: [1, 3, 5] })
    expect(scheduledDates(habit, '2025-03-01', '2025-03-07')).toEqual(['2025-03-03', '2025-03-05', '2025-03-07'])
  })
})
