import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'

describe('Daymark local demo', () => {
  beforeEach(() => localStorage.clear())

  it('lets a new user create a habit and preserves it after a reload', async () => {
    const { unmount } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Start with one habit' }))
    fireEvent.change(screen.getByPlaceholderText('e.g. Read a few pages'), { target: { value: 'Take a walk' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create habit' }))

    expect(await screen.findByRole('heading', { name: 'Take a walk' })).toBeInTheDocument()
    await waitFor(() => expect(JSON.parse(localStorage.getItem('daymark.data.v1') ?? '{}').habits).toHaveLength(5))
    unmount()

    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Take a walk' })).toBeInTheDocument()
  })

  it('completes and undoes a habit without leaving a skipped record', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Open your space' }))
    const complete = await screen.findByRole('button', { name: 'Mark Read a few pages complete' })
    fireEvent.click(complete)
    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem('daymark.data.v1') ?? '{}')
      const habit = saved.habits.find((item: { name: string }) => item.name === 'Read a few pages')
      expect(habit.entries[0].status).toBe('done')
    })
    fireEvent.click(screen.getByRole('button', { name: 'Undo Read a few pages' }))
    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem('daymark.data.v1') ?? '{}')
      const habit = saved.habits.find((item: { name: string }) => item.name === 'Read a few pages')
      expect(habit.entries).toHaveLength(0)
    })
  })
})
