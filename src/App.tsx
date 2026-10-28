import { FormEvent, useEffect, useMemo, useState } from 'react'
import {
  ArrowDownToLine, ArrowRight, BarChart3, CalendarDays, Check, CheckCircle2,
  ChevronDown, ChevronLeft, ChevronRight, Circle, Clock3, Download, Ellipsis, Filter, Flag, Heart,
  Home, Lightbulb, ListFilter, Menu, Moon, MoreHorizontal, Plus, Search, Settings,
  Sparkles, Sun, Trash2, Upload, X,
} from 'lucide-react'
import { addOrReplaceEntry, AppData, CATEGORIES, COLORS, dateFromKey, Entry, getEntry, Habit, localDateKey, newHabit } from './model'
import { isDueToday, periodBounds, periodProgress, scheduledDates, streakFor } from './schedule'
import { exportData, importData, initialData, loadData, saveData } from './storage'

type Page = 'today' | 'habits' | 'calendar' | 'insights' | 'settings'

const navItems: { id: Page; label: string; icon: typeof Home }[] = [
  { id: 'today', label: 'Today', icon: Home },
  { id: 'habits', label: 'Habits', icon: CheckCircle2 },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'insights', label: 'Insights', icon: BarChart3 },
]
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const icons = ['🌱', '💧', '📖', '☀️', '🧘', '🏃', '✍️', '💰', '🎨', '🏡', '🥗', '🎧']
const today = () => localDateKey(new Date())
const dateLabel = (key: string, options: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' }) =>
  dateFromKey(key).toLocaleDateString(undefined, options)

function App() {
  const [data, setData] = useState<AppData>(() => loadData())
  const [page, setPage] = useState<Page>('today')
  const [showWelcome, setShowWelcome] = useState(() => !data.hasOpened)
  const [editor, setEditor] = useState<Habit | null>(null)
  const [showEditor, setShowEditor] = useState(false)
  const [entryEditor, setEntryEditor] = useState<{ habitId: string; date: string } | null>(null)
  const [menuHabit, setMenuHabit] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [saveError, setSaveError] = useState('')
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All categories')
  const [statusFilter, setStatusFilter] = useState('active')
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [selectedDate, setSelectedDate] = useState(today())
  const [menuOpen, setMenuOpen] = useState(false)
  const [settingsError, setSettingsError] = useState('')

  useEffect(() => {
    try {
      saveData(data)
      setSaveError('')
    } catch (error) {
      console.error('Unable to save Daymark data in this browser.', error)
      setSaveError('Changes could not be saved in this browser. Export a backup or free up local storage.')
    }
  }, [data])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 2800)
    return () => window.clearTimeout(timer)
  }, [notice])

  const activeHabits = data.habits.filter((habit) => habit.status === 'active')
  const dueToday = activeHabits.filter((habit) => isDueToday(habit, today(), data.preferences.weekStartsMonday) || getEntry(habit, today())?.status === 'done')
  const completedToday = dueToday.filter((habit) => getEntry(habit, today())?.status === 'done').length
  const percentage = dueToday.length ? Math.round((completedToday / dueToday.length) * 100) : 0
  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening'

  const updateData = (updater: (current: AppData) => AppData) => setData((current) => updater(current))
  const enterDemo = () => {
    setData((current) => ({ ...current, hasOpened: true }))
    setShowWelcome(false)
  }
  const openNewHabit = () => {
    setEditor(newHabit())
    setShowEditor(true)
  }
  const openEditHabit = (habit: Habit) => {
    setEditor({ ...habit, entries: [...habit.entries] })
    setShowEditor(true)
    setMenuHabit(null)
  }
  const saveHabit = (habit: Habit) => {
    updateData((current) => ({
      ...current,
      habits: current.habits.some((item) => item.id === habit.id)
        ? current.habits.map((item) => item.id === habit.id ? habit : item)
        : [...current.habits, habit],
    }))
    setShowEditor(false)
    setNotice('Your habit is saved.')
  }
  const deleteHabit = (id: string) => {
    updateData((current) => ({ ...current, habits: current.habits.filter((habit) => habit.id !== id) }))
    setMenuHabit(null)
    setNotice('Habit deleted.')
  }
  const updateHabitStatus = (habit: Habit, status: Habit['status']) => {
    updateData((current) => ({ ...current, habits: current.habits.map((item) => item.id === habit.id ? { ...item, status } : item) }))
    setMenuHabit(null)
  }
  const togglePin = (habit: Habit) => {
    updateData((current) => ({ ...current, habits: current.habits.map((item) => item.id === habit.id ? { ...item, pinned: !item.pinned } : item) }))
    setMenuHabit(null)
  }
  const toggleEntry = (habit: Habit, date: string) => {
    const entry = getEntry(habit, date)
    updateData((current) => ({
      ...current,
      habits: current.habits.map((item) => item.id === habit.id
        ? entry?.status === 'done'
          ? { ...item, entries: item.entries.filter((record) => record.date !== date) }
          : addOrReplaceEntry(item, { date, status: 'done', quantity: item.target ?? undefined })
        : item),
    }))
    if (entry?.status !== 'done' && date === today()) setNotice('A small step, kept.')
  }
  const saveEntry = (habitId: string, entry: Entry | null) => {
    updateData((current) => ({
      ...current,
      habits: current.habits.map((habit) => habit.id !== habitId ? habit : {
        ...habit,
        entries: entry
          ? [...habit.entries.filter((item) => item.date !== entry.date), entry].sort((a, b) => a.date.localeCompare(b.date))
          : habit.entries.filter((item) => item.date !== entryEditor?.date),
      }),
    }))
    setEntryEditor(null)
    setNotice(entry ? 'Day updated.' : 'Record removed.')
  }
  const setPreference = (key: keyof AppData['preferences'], value: boolean) => {
    updateData((current) => ({ ...current, preferences: { ...current.preferences, [key]: value } }))
  }

  const visibleHabits = useMemo(() => {
    const query = search.trim().toLowerCase()
    return data.habits.filter((habit) => {
      const matchesStatus = statusFilter === 'all' ? true : statusFilter === 'active' ? habit.status === 'active' : habit.status === statusFilter
      return matchesStatus && (categoryFilter === 'All categories' || habit.category === categoryFilter) &&
        (!query || `${habit.name} ${habit.description} ${habit.category}`.toLowerCase().includes(query))
    }).sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.name.localeCompare(b.name))
  }, [categoryFilter, data.habits, search, statusFilter])

  const renderPage = () => {
    switch (page) {
      case 'today': return <TodayPage greeting={greeting} due={dueToday} activeCount={activeHabits.length} completed={completedToday} percentage={percentage} encouragement={data.preferences.encouragement} weekStartsMonday={data.preferences.weekStartsMonday} onAdd={openNewHabit} onToggle={toggleEntry} onEdit={openEditHabit} onMenu={setMenuHabit} menuHabit={menuHabit} onPin={togglePin} onStatus={updateHabitStatus} onDelete={deleteHabit} />
      case 'habits': return <HabitsPage habits={visibleHabits} search={search} setSearch={setSearch} category={categoryFilter} setCategory={setCategoryFilter} status={statusFilter} setStatus={setStatusFilter} weekStartsMonday={data.preferences.weekStartsMonday} onAdd={openNewHabit} onToggle={toggleEntry} onEdit={openEditHabit} onMenu={setMenuHabit} menuHabit={menuHabit} onPin={togglePin} onStatus={updateHabitStatus} onDelete={deleteHabit} />
      case 'calendar': return <CalendarPage habits={activeHabits} month={calendarMonth} setMonth={setCalendarMonth} selectedDate={selectedDate} setSelectedDate={setSelectedDate} onToggle={toggleEntry} onEditEntry={setEntryEditor} weekStartsMonday={data.preferences.weekStartsMonday} />
      case 'insights': return <InsightsPage habits={data.habits.filter((habit) => habit.status !== 'archived')} weekStartsMonday={data.preferences.weekStartsMonday} />
      case 'settings': return <SettingsPage preferences={data.preferences} setPreference={setPreference} onExport={() => exportData(data)} onImport={async (file) => {
        try { const imported = await importData(file); setData(imported); setSettingsError(''); setNotice('Your backup is restored.') }
        catch (error) { setSettingsError(error instanceof Error ? error.message : 'Could not read that backup.') }
      }} onReset={() => {
        if (window.confirm('Delete all Daymark data saved in this browser? This cannot be undone.')) {
          localStorage.removeItem('daymark.data.v1')
          setData({ ...initialData, habits: [] })
          setSettingsError('')
          setNotice('Local data has been deleted.')
        }
      }} error={settingsError} />
    }
  }

  return (
    <div className={`app-shell${data.preferences.dark ? ' dark' : ''}`}>
      {showWelcome ? <WelcomePage onEnter={enterDemo} onCreate={() => { enterDemo(); openNewHabit() }} /> : (
        <>
          <aside className={`sidebar${menuOpen ? ' sidebar-open' : ''}`}>
            <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setPage('today') }} aria-label="Daymark home">
              <span className="brand-mark"><span /></span><span>daymark</span>
            </a>
            <div className="workspace-label">YOUR SPACE</div>
            <nav className="side-nav" aria-label="Main navigation">
              {navItems.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-item${page === id ? ' selected' : ''}`} onClick={() => { setPage(id); setMenuOpen(false) }}>
                <Icon size={18} strokeWidth={1.8} /><span>{label}</span>{id === 'today' && dueToday.length > 0 && <span className="nav-count">{completedToday}/{dueToday.length}</span>}
              </button>)}
            </nav>
            <div className="sidebar-bottom">
              <div className="sidebar-note"><div className="note-icon"><Heart size={16} /></div><p>Consistency is built in the small moments.</p><span>Keep going, gently.</span></div>
              <button className={`nav-item${page === 'settings' ? ' selected' : ''}`} onClick={() => { setPage('settings'); setMenuOpen(false) }}><Settings size={18} /><span>Settings</span></button>
              <div className="profile-row"><div className="avatar">D</div><div className="profile-copy"><strong>Your space</strong><small>Private on this device</small></div><span className="demo-tag">DEMO</span></div>
            </div>
          </aside>
          {menuOpen && <button aria-label="Close navigation" className="mobile-backdrop" onClick={() => setMenuOpen(false)} />}
          <main className="main-area">
            <header className="topbar">
              <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMenuOpen(true)}><Menu size={20} /></button>
              <div className="topbar-date"><span className="today-dot" />{dateLabel(today(), { weekday: 'short', month: 'short', day: 'numeric' })}</div>
              <div className="topbar-actions"><span className="local-badge"><span /> Saved on this device</span><button className="icon-button theme-toggle" title={data.preferences.dark ? 'Use light theme' : 'Use dark theme'} onClick={() => setPreference('dark', !data.preferences.dark)}>{data.preferences.dark ? <Sun size={18} /> : <Moon size={18} />}</button></div>
            </header>
            <div className="page-content">{renderPage()}</div>
            {saveError && <p role="alert" className="storage-error">{saveError}</p>}
            <footer className="app-footer">A softer way to show up for yourself <span>·</span> Your data stays in this browser</footer>
          </main>
          <nav className="bottom-nav" aria-label="Mobile navigation">{navItems.map(({ id, label, icon: Icon }) => <button key={id} className={page === id ? 'active' : ''} onClick={() => setPage(id)}><Icon size={20} /><span>{label}</span></button>)}<button className={page === 'settings' ? 'active' : ''} onClick={() => setPage('settings')}><Settings size={20} /><span>Settings</span></button></nav>
        </>
      )}
      {showEditor && editor && <HabitEditor habit={editor} isNew={!data.habits.some((item) => item.id === editor.id)} onClose={() => setShowEditor(false)} onSave={saveHabit} />}
      {entryEditor && <EntryEditor habit={data.habits.find((habit) => habit.id === entryEditor.habitId)!} date={entryEditor.date} onClose={() => setEntryEditor(null)} onSave={saveEntry} />}
      {notice && <div role="status" className="toast"><Check size={16} />{notice}</div>}
    </div>
  )
}

function WelcomePage({ onEnter, onCreate }: { onEnter: () => void; onCreate: () => void }) {
  return <main className="welcome-page">
    <header className="welcome-header"><a className="brand" href="#"><span className="brand-mark"><span /></span><span>daymark</span></a><span className="welcome-private"><span /> Private by nature</span></header>
    <section className="welcome-hero">
      <div className="welcome-copy">
        <div className="eyebrow"><span className="eyebrow-line" /> A LITTLE MORE YOU, EVERY DAY</div>
        <h1>Small steps.<br /><em>Kept gently.</em></h1>
        <p className="welcome-description">A quiet place to build the habits that make a life feel like yours. No streaks to protect. No guilt to carry. Just room to begin again.</p>
        <div className="welcome-buttons"><button className="primary-button" onClick={onEnter}>Open your space <ArrowRight size={17} /></button><button className="text-button" onClick={onCreate}><Plus size={16} /> Start with one habit</button></div>
        <div className="welcome-assurances"><span><Check size={14} /> No account needed</span><span><Check size={14} /> Saved on your device</span></div>
      </div>
      <div className="welcome-visual" aria-label="A preview of today's habits">
        <div className="visual-orbit orbit-one" /><div className="visual-orbit orbit-two" />
        <div className="preview-card">
          <div className="preview-top"><span>YOUR TUESDAY</span><span className="preview-menu"><MoreHorizontal size={17} /></span></div>
          <div className="preview-title">A day, at your pace.</div>
          <div className="preview-progress"><span className="progress-ring">2<span>/4</span></span><div><strong>You're finding your rhythm</strong><small>Two small moments, already yours.</small></div></div>
          <div className="preview-habit"><span className="habit-emoji blue">💧</span><div><strong>Drink some water</strong><small>Health · 2 glasses</small></div><span className="preview-check checked"><Check size={15} /></span></div>
          <div className="preview-habit"><span className="habit-emoji gold">📖</span><div><strong>Read a few pages</strong><small>Learning · 10 pages</small></div><span className="preview-check checked"><Check size={15} /></span></div>
          <div className="preview-habit"><span className="habit-emoji peach">☀️</span><div><strong>Step outside</strong><small>Personal care · a little fresh air</small></div><span className="preview-check"><Circle size={16} /></span></div>
          <div className="preview-note"><Sparkles size={14} /> Progress over perfection.</div>
        </div>
        <div className="visual-caption"><span className="caption-mark">✳</span> Your life, not another to-do list</div>
      </div>
    </section>
    <section className="welcome-principles"><div><span>01</span><strong>Make it yours</strong><p>Habits shaped around the way you actually live.</p></div><div><span>02</span><strong>Begin again, anytime</strong><p>A missed day is just a day. Your progress stays.</p></div><div><span>03</span><strong>Keep it private</strong><p>Your habits stay right here, on your device.</p></div></section>
    <div className="welcome-footer"><span>DAYMARK · PRIVATE DEMO MODE</span><span>Made for the days you show up—and the days you don't.</span></div>
  </main>
}

function PageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description?: string; action?: React.ReactNode }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>
}

type HabitActionProps = { habit: Habit; onEdit: (habit: Habit) => void; onMenu: (id: string | null) => void; menuHabit: string | null; onPin: (habit: Habit) => void; onStatus: (habit: Habit, status: Habit['status']) => void; onDelete: (id: string) => void }
function HabitActions({ habit, onEdit, onMenu, menuHabit, onPin, onStatus, onDelete }: HabitActionProps) {
  return <div className="habit-actions"><button className="icon-button small-action" aria-label={`Actions for ${habit.name}`} onClick={() => onMenu(menuHabit === habit.id ? null : habit.id)}><Ellipsis size={18} /></button>
    {menuHabit === habit.id && <><button className="click-away" aria-label="Close menu" onClick={() => onMenu(null)} /><div className="action-menu" role="menu">
      <button onClick={() => onEdit(habit)} role="menuitem">Edit habit</button><button onClick={() => onPin(habit)} role="menuitem">{habit.pinned ? 'Unpin habit' : 'Pin to top'}</button>
      {habit.status === 'archived' ? <button onClick={() => onStatus(habit, 'active')} role="menuitem">Restore habit</button> : <button onClick={() => onStatus(habit, habit.status === 'paused' ? 'active' : 'paused')} role="menuitem">{habit.status === 'paused' ? 'Resume habit' : 'Pause habit'}</button>}
      {habit.status !== 'archived' && <button onClick={() => onStatus(habit, 'archived')} role="menuitem">Archive habit</button>}
      <button className="danger-menu-item" onClick={() => { if (window.confirm(`Permanently delete "${habit.name}" and its history?`)) onDelete(habit.id) }} role="menuitem"><Trash2 size={14} /> Delete habit</button>
    </div></>}
  </div>
}

function TodayPage({ greeting, due, activeCount, completed, percentage, encouragement, weekStartsMonday, onAdd, onToggle, onEdit, onMenu, menuHabit, onPin, onStatus, onDelete }: {
  greeting: string; due: Habit[]; activeCount: number; completed: number; percentage: number; encouragement: boolean; weekStartsMonday: boolean; onAdd: () => void; onToggle: (habit: Habit, date: string) => void; onEdit: (habit: Habit) => void; onMenu: (id: string | null) => void; menuHabit: string | null; onPin: (habit: Habit) => void; onStatus: (habit: Habit, status: Habit['status']) => void; onDelete: (id: string) => void
}) {
  const completedHabits = due.filter((habit) => getEntry(habit, today())?.status === 'done')
  const pending = due.filter((habit) => getEntry(habit, today())?.status !== 'done')
  const title = due.length === 0 ? 'A little room to breathe.' : completed === due.length ? 'You showed up for yourself.' : completed > 0 ? 'You’re finding your rhythm.' : 'A day, at your pace.'
  const note = completed === 0 ? 'Small is still meaningful. Start wherever you are.' : completed === due.length ? 'You made space for what matters today.' : `${completed} ${completed === 1 ? 'small moment' : 'small moments'}, already yours.`
  return <div className="today-page">
    <PageHeading eyebrow={dateLabel(today(), { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase()} title={`${greeting}, friend.`} description="A fresh day to meet yourself where you are." action={<button className="primary-button add-button" onClick={onAdd}><Plus size={17} /> New habit</button>} />
    <section className="today-overview">
      <div className="overview-copy"><span className="overview-kicker">TODAY, IN YOUR OWN TIME</span><h2>{title}</h2><p>{encouragement ? note : 'Your day, your pace. Pick up any habit when it feels right.'}</p></div>
      <div className="overview-score"><div className="score-ring" style={{ '--progress': `${percentage}%` } as React.CSSProperties}><div><strong>{completed}<span>/{due.length}</span></strong><small>done</small></div></div><span className="score-caption">{completed === due.length && due.length > 0 ? 'All your moments' : due.length === 0 ? 'No habits due' : 'of today’s habits'}</span></div>
      <div className="overview-bottom"><div className="overview-bar"><span style={{ width: `${percentage}%` }} /></div><span>{percentage}%</span><span className="overview-divider" /><span>{activeCount} active {activeCount === 1 ? 'habit' : 'habits'}</span></div>
    </section>
    <section className="today-list-section">
      <div className="section-title-row"><div><h2>Your habits</h2><span>{due.length === 0 ? 'Nothing scheduled for today' : `${due.length} ${due.length === 1 ? 'habit' : 'habits'} for today`}</span></div><button className="subtle-button" onClick={onAdd}><Plus size={15} /> Add a habit</button></div>
      {due.length === 0 ? <div className="empty-card"><div className="empty-illustration"><Lightbulb size={24} /></div><h3>A gentle start</h3><p>You don’t have anything scheduled for today. Add a habit when you’re ready, or enjoy the breathing room.</p><button className="secondary-button" onClick={onAdd}><Plus size={16} /> Create a habit</button></div> : <div className="habit-list">
        {pending.length > 0 && <div className="list-label">WHENEVER YOU’RE READY <span>{pending.length}</span></div>}
        {pending.map((habit) => <HabitCard key={habit.id} habit={habit} date={today()} completed={false} weekStartsMonday={weekStartsMonday} onToggle={onToggle} onEdit={onEdit} onMenu={onMenu} menuHabit={menuHabit} onPin={onPin} onStatus={onStatus} onDelete={onDelete} />)}
        {completedHabits.length > 0 && <div className="list-label completed-label">ALREADY YOURS <span>{completedHabits.length}</span></div>}
        {completedHabits.map((habit) => <HabitCard key={habit.id} habit={habit} date={today()} completed weekStartsMonday={weekStartsMonday} onToggle={onToggle} onEdit={onEdit} onMenu={onMenu} menuHabit={menuHabit} onPin={onPin} onStatus={onStatus} onDelete={onDelete} />)}
      </div>}
    </section>
    {encouragement && due.length > 0 && <div className="gentle-note"><span className="gentle-note-icon"><Heart size={15} /></span><p>{completed === 0 ? 'No rush. There’s no wrong way to begin.' : 'Progress isn’t a straight line. You’re doing just fine.'}</p><span className="note-flower">✳</span></div>}
  </div>
}

function HabitCard({ habit, date, completed, weekStartsMonday = true, onToggle, onEdit, onMenu, menuHabit, onPin, onStatus, onDelete }: HabitActionProps & { date: string; completed: boolean; weekStartsMonday?: boolean; onToggle: (habit: Habit, date: string) => void }) {
  const progress = (habit.frequency === 'weekly' || habit.frequency === 'monthly') ? periodProgress(habit, date, weekStartsMonday) : null
  const frequencyLabel = habit.frequency === 'weekdays' ? 'Selected days' : habit.frequency === 'weekly' ? `${progress?.done ?? 0} of ${habit.targetCount} this week` : habit.frequency === 'monthly' ? `${progress?.done ?? 0} of ${habit.targetCount} this month` : habit.frequency === 'interval' ? `Every ${habit.intervalDays} days` : 'Daily'
  return <article className={`habit-card${completed ? ' is-completed' : ''}`}>
    <button className={`completion-button${completed ? ' checked' : ''}`} aria-label={completed ? `Undo ${habit.name}` : `Mark ${habit.name} complete`} disabled={habit.status !== 'active'} onClick={() => onToggle(habit, date)}>{completed ? <Check size={17} strokeWidth={2.5} /> : <span />}</button>
    <div className="habit-emoji" style={{ backgroundColor: `${habit.color}1f` }}>{habit.icon}</div>
    <div className="habit-details"><div className="habit-name-line"><h3>{habit.name}</h3>{habit.pinned && <span className="pin-label"><Flag size={11} /> Pinned</span>}</div><p>{habit.description || habit.category}</p><div className="habit-meta"><span className="category-chip" style={{ '--category-color': habit.color } as React.CSSProperties}>{habit.category}</span><span>{frequencyLabel}</span>{habit.target !== null && <span>· {habit.target} {habit.unit}</span>}{habit.reminder && <span className="reminder-meta"><Clock3 size={11} /> {habit.reminder}</span>}</div></div>
    {progress && <div className="weekly-mini" aria-label={`${progress.done} of ${progress.target} this period`}><div className="mini-dots">{Array.from({ length: progress.target }, (_, index) => <span key={index} className={index < progress.done ? 'filled' : ''} />)}</div><small>{progress.done}/{progress.target}</small></div>}
    <HabitActions habit={habit} onEdit={onEdit} onMenu={onMenu} menuHabit={menuHabit} onPin={onPin} onStatus={onStatus} onDelete={onDelete} />
  </article>
}

function HabitsPage({ habits, search, setSearch, category, setCategory, status, setStatus, weekStartsMonday, onAdd, onToggle, onEdit, onMenu, menuHabit, onPin, onStatus, onDelete }: {
  habits: Habit[]; search: string; setSearch: (value: string) => void; category: string; setCategory: (value: string) => void; status: string; setStatus: (value: string) => void; weekStartsMonday: boolean; onAdd: () => void; onToggle: (habit: Habit, date: string) => void; onEdit: (habit: Habit) => void; onMenu: (id: string | null) => void; menuHabit: string | null; onPin: (habit: Habit) => void; onStatus: (habit: Habit, status: Habit['status']) => void; onDelete: (id: string) => void
}) {
  return <div className="habits-page">
    <PageHeading eyebrow="YOUR PRACTICE" title="Habits" description="A collection of small promises, made your own." action={<button className="primary-button add-button" onClick={onAdd}><Plus size={17} /> New habit</button>} />
    <div className="habit-toolbar"><label className="search-field"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a habit" aria-label="Search habits" />{search && <button aria-label="Clear search" onClick={() => setSearch('')}><X size={14} /></button>}</label>
      <label className="select-field"><ListFilter size={15} /><select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter by category"><option>All categories</option>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={14} /></label>
      <label className="select-field"><Filter size={15} /><select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter by status"><option value="active">Active</option><option value="paused">Paused</option><option value="archived">Archived</option><option value="all">All habits</option></select><ChevronDown size={14} /></label>
    </div>
    {habits.length === 0 ? <div className="empty-card habits-empty"><div className="empty-illustration"><Search size={23} /></div><h3>{search || category !== 'All categories' ? 'Nothing found this time' : 'A blank page, full of possibility'}</h3><p>{search || category !== 'All categories' ? 'Try another search or clear a filter.' : 'Your next small promise can start right here.'}</p><button className="secondary-button" onClick={onAdd}><Plus size={16} /> Create a habit</button></div> :
      <div className="habit-list">{habits.map((habit) => <div key={habit.id} className={habit.status !== 'active' ? 'inactive-habit' : ''}><HabitCard habit={habit} date={today()} completed={getEntry(habit, today())?.status === 'done'} weekStartsMonday={weekStartsMonday} onToggle={onToggle} onEdit={onEdit} onMenu={onMenu} menuHabit={menuHabit} onPin={onPin} onStatus={onStatus} onDelete={onDelete} />{habit.status !== 'active' && <span className="status-label">{habit.status}</span>}</div>)}</div>}
  </div>
}

function CalendarPage({ habits, month, setMonth, selectedDate, setSelectedDate, onToggle, onEditEntry, weekStartsMonday }: {
  habits: Habit[]; month: Date; setMonth: (date: Date) => void; selectedDate: string; setSelectedDate: (date: string) => void; onToggle: (habit: Habit, date: string) => void; onEditEntry: (entry: { habitId: string; date: string }) => void; weekStartsMonday: boolean
}) {
  const year = month.getFullYear(), monthIndex = month.getMonth()
  const offset = new Date(year, monthIndex, 1).getDay()
  const padding = weekStartsMonday ? (offset + 6) % 7 : offset
  const days = new Date(year, monthIndex + 1, 0).getDate()
  const slots = Math.ceil((padding + days) / 7) * 7
  const headers = weekStartsMonday ? [...weekdays.slice(1), weekdays[0]] : weekdays
  const monthLabel = month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  const dayHabits = habits.filter((habit) => getEntry(habit, selectedDate))
  const doneOnDay = dayHabits.filter((habit) => getEntry(habit, selectedDate)?.status === 'done').length
  const scheduledOnDay = habits.filter((habit) => isDueToday(habit, selectedDate, weekStartsMonday) || getEntry(habit, selectedDate))
  const dayPercent = scheduledOnDay.length ? Math.round(doneOnDay / scheduledOnDay.length * 100) : 0
  const prev = () => setMonth(new Date(year, monthIndex - 1, 1))
  const next = () => setMonth(new Date(year, monthIndex + 1, 1))
  return <div className="calendar-page"><PageHeading eyebrow="YOUR HISTORY" title="Calendar" description="Look back with kindness. Every mark is a moment you showed up." action={<button className="text-button calendar-today-button" onClick={() => { setSelectedDate(today()); setMonth(new Date()) }}>Jump to today</button>} />
    <div className="calendar-layout"><section className="calendar-panel"><div className="calendar-month-heading"><div><span className="eyebrow">YOUR MONTH</span><h2>{monthLabel}</h2></div><div className="calendar-arrows"><button aria-label="Previous month" onClick={prev}><ChevronLeft size={18} /></button><button aria-label="Next month" onClick={next}><ChevronRight size={18} /></button></div></div>
      <div className="calendar-grid" role="grid" aria-label={monthLabel}>{headers.map((day) => <div className="calendar-weekday" key={day}>{day.slice(0, 1)}<span>{day.slice(1)}</span></div>)}{Array.from({ length: slots }, (_, index) => {
        const day = index - padding + 1
        if (day < 1 || day > days) return <div key={`empty-${index}`} className="calendar-cell empty-cell" />
        const key = localDateKey(new Date(year, monthIndex, day, 12))
        const due = habits.filter((habit) => isDueToday(habit, key, weekStartsMonday))
        const done = habits.filter((habit) => getEntry(habit, key)?.status === 'done')
        const skipped = habits.filter((habit) => getEntry(habit, key)?.status === 'skipped')
        const isToday = key === today()
        return <button key={key} role="gridcell" aria-label={`${dateLabel(key)}${done.length ? `, ${done.length} completed` : ''}${isToday ? ', today' : ''}`} aria-pressed={selectedDate === key} className={`calendar-cell${selectedDate === key ? ' selected-day' : ''}${isToday ? ' is-today' : ''}`} onClick={() => setSelectedDate(key)}>
          <span className="cell-day">{day}</span>{(due.length > 0 || done.length > 0 || skipped.length > 0) && <span className="cell-dots">{done.length > 0 ? <i className="done-dot" /> : due.length > 0 ? <i className="empty-dot" /> : null}{skipped.length > 0 && <i className="skipped-dot" />}</span>}
        </button>
      })}</div>
      <div className="calendar-legend"><span><i className="done-dot" /> Completed</span><span><i className="empty-dot" /> Scheduled</span><span><i className="skipped-dot" /> Skipped</span></div>
    </section>
    <aside className="day-detail"><div className="day-detail-top"><span className="eyebrow">DAY AT A GLANCE</span><button className="text-button" onClick={() => setSelectedDate(today())}>Today</button></div><h2>{dateLabel(selectedDate, { weekday: 'long', month: 'long', day: 'numeric' })}</h2>
      <div className="day-summary"><div className="day-summary-count"><strong>{doneOnDay}</strong><span>of {scheduledOnDay.length} habits completed</span></div><div className="day-summary-bar"><span style={{ width: `${dayPercent}%` }} /></div><span className="day-summary-percent">{dayPercent}% complete</span></div>
      <div className="day-entries">{scheduledOnDay.length === 0 ? <div className="calendar-empty">A day to rest, reset, or begin again.</div> : scheduledOnDay.map((habit) => {
        const entry = getEntry(habit, selectedDate)
        const completed = entry?.status === 'done'
        return <div className="day-entry" key={habit.id}><span className="day-entry-icon" style={{ backgroundColor: `${habit.color}20` }}>{habit.icon}</span><div className="day-entry-copy"><strong>{habit.name}</strong><small>{completed ? 'Completed' : entry?.status === 'skipped' ? 'Skipped, and that’s okay' : 'Not recorded'}</small></div><button className={`day-entry-action${completed ? ' done' : ''}`} aria-label={completed ? `Undo ${habit.name} on ${selectedDate}` : `Complete ${habit.name} on ${selectedDate}`} onClick={() => onToggle(habit, selectedDate)}>{completed ? <Check size={15} /> : <Plus size={15} />}</button><button className="icon-button day-edit" title="Edit record" onClick={() => onEditEntry({ habitId: habit.id, date: selectedDate })}><Ellipsis size={16} /></button></div>
      })}</div>
      {selectedDate <= today() && <p className="calendar-footnote">You can add or change a record here, even for an earlier day.</p>}
    </aside></div>
  </div>
}

function InsightsPage({ habits, weekStartsMonday }: { habits: Habit[]; weekStartsMonday: boolean }) {
  const todayKey = today()
  const [weekStart, weekEnd] = periodBounds(todayKey, 'week', weekStartsMonday)
  const monthStart = `${todayKey.slice(0, 7)}-01`
  const dailyScheduled = habits.filter((habit) => isDueToday(habit, todayKey, weekStartsMonday))
  const dailyDone = dailyScheduled.filter((habit) => getEntry(habit, todayKey)?.status === 'done').length
  const thisWeekDates = scheduledDates({ ...newHabit(), frequency: 'daily', startDate: weekStart }, weekStart, todayKey)
  const weeklyExpected = habits.filter((habit) => habit.status === 'active').reduce((total, habit) => {
    if (habit.frequency === 'weekly') return total + habit.targetCount
    if (habit.frequency === 'monthly') return total
    return total + scheduledDates(habit, weekStart, todayKey).length
  }, 0)
  const weeklyDone = habits.reduce((total, habit) => total + habit.entries.filter((entry) => entry.status === 'done' && entry.date >= weekStart && entry.date <= todayKey).length, 0)
  const monthlyExpected = habits.filter((habit) => habit.status === 'active').reduce((total, habit) => {
    if (habit.frequency === 'monthly') return total + habit.targetCount
    if (habit.frequency === 'weekly') return total + Math.ceil(new Date(todayKey).getDate() / 7) * habit.targetCount
    return total + scheduledDates(habit, monthStart, todayKey).length
  }, 0)
  const monthlyDone = habits.reduce((total, habit) => total + habit.entries.filter((entry) => entry.status === 'done' && entry.date >= monthStart && entry.date <= todayKey).length, 0)
  const totalDone = habits.reduce((total, habit) => total + habit.entries.filter((entry) => entry.status === 'done').length, 0)
  const weekRate = weeklyExpected ? Math.min(100, Math.round(weeklyDone / weeklyExpected * 100)) : 0
  const monthRate = monthlyExpected ? Math.min(100, Math.round(monthlyDone / monthlyExpected * 100)) : 0
  const byDay = weekdays.map((label, weekday) => {
    const count = habits.reduce((sum, habit) => sum + habit.entries.filter((entry) => entry.status === 'done' && dateFromKey(entry.date).getDay() === weekday).length, 0)
    return { label, count }
  })
  const bestDay = byDay.reduce((best, item) => item.count > best.count ? item : best, byDay[0])
  const maxDay = Math.max(1, ...byDay.map((day) => day.count))
  const recent = habits.filter((habit) => habit.status === 'active').map((habit) => ({ habit, streak: streakFor(habit, todayKey, weekStartsMonday) })).sort((a, b) => b.streak - a.streak)
  const hasData = totalDone > 0
  return <div className="insights-page"><PageHeading eyebrow="THE LONG VIEW" title="Insights" description="Notice what’s working. Leave room for what’s still taking shape." />
    {!hasData ? <div className="empty-card insights-empty"><div className="empty-illustration"><Sparkles size={23} /></div><h3>Your story is just beginning</h3><p>As you check in with your habits, you’ll see your gentle patterns take shape here.</p><div className="empty-insight-preview"><span>01</span><span>A week at a glance</span><span>—</span></div></div> : <>
      <div className="insight-stat-grid"><InsightStat title="Today" amount={`${dailyDone}/${dailyScheduled.length}`} subtitle={dailyScheduled.length ? `${Math.round(dailyDone / dailyScheduled.length * 100)}% of scheduled habits` : 'Nothing scheduled'} icon={<Sun size={17} />} /><InsightStat title="This week" amount={`${weekRate}%`} subtitle={`${weeklyDone} of ${weeklyExpected} moments`} icon={<CalendarDays size={17} />} /><InsightStat title="This month" amount={`${monthRate}%`} subtitle={`${monthlyDone} of ${monthlyExpected} moments`} icon={<BarChart3 size={17} />} /><InsightStat title="All-time moments" amount={String(totalDone)} subtitle="Every check-in counts" icon={<Heart size={17} />} /></div>
      <div className="insight-columns"><section className="insight-panel"><div className="panel-heading"><div><span className="eyebrow">CONSISTENCY, NOT PERFECTION</span><h2>Your week</h2></div><span className="week-range">{dateFromKey(weekStart).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – {dateFromKey(weekEnd).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span></div>
          <div className="week-visual">{thisWeekDates.map((key) => { const date = dateFromKey(key); const dayDone = habits.reduce((sum, habit) => sum + (getEntry(habit, key)?.status === 'done' ? 1 : 0), 0); const dayDue = habits.filter((habit) => isDueToday(habit, key, weekStartsMonday)).length; const ratio = dayDue ? dayDone / dayDue : 0; return <div className="week-day" key={key}><span className="week-day-label">{weekdays[date.getDay()].slice(0, 1)}</span><div className={`week-column${key === todayKey ? ' current' : ''}`}><span style={{ height: `${Math.max(4, Math.round(ratio * 100))}%` }} /></div><span className="week-day-date">{date.getDate()}</span></div> })}</div>
          <div className="chart-caption"><span><i /> Daily completion</span><span>Each day is its own fresh start.</span></div>
        </section><section className="insight-panel weekday-panel"><div className="panel-heading"><div><span className="eyebrow">A GENTLE PATTERN</span><h2>Days you showed up</h2></div></div>
          <div className="weekday-bars">{byDay.map((item) => <div className="weekday-row" key={item.label}><span>{item.label.slice(0, 3)}</span><div className="weekday-track"><i style={{ width: `${Math.round(item.count / maxDay * 100)}%` }} /></div><strong>{item.count}</strong></div>)}</div>
          {totalDone > 0 && bestDay.count > 0 && <p className="pattern-note"><span>✳</span> So far, {bestDay.label}s have been a good day for you.</p>}
        </section></div>
      <section className="streak-section"><div className="section-title-row"><div><h2>Habits, in their own time</h2><span>Streaks count scheduled check-ins only—not rest days.</span></div><span className="streak-explainer"><Lightbulb size={14} /> Missed days never erase your history.</span></div>
        <div className="streak-list">{recent.map(({ habit, streak }) => <div className="streak-item" key={habit.id}><span className="streak-icon" style={{ backgroundColor: `${habit.color}20` }}>{habit.icon}</span><div className="streak-name"><strong>{habit.name}</strong><small>{habit.frequency === 'weekly' ? `${habit.targetCount} times a week` : habit.frequency === 'monthly' ? `${habit.targetCount} times a month` : habit.frequency === 'weekdays' ? 'Selected days' : habit.frequency === 'interval' ? `Every ${habit.intervalDays} days` : 'Daily'}</small></div><span className="streak-count"><span>✳</span> {streak} <small>{streak === 1 ? 'scheduled check-in' : 'scheduled check-ins'}</small></span></div>)}</div>
      </section>
    </>}
  </div>
}

function InsightStat({ title, amount, subtitle, icon }: { title: string; amount: string; subtitle: string; icon: React.ReactNode }) {
  return <div className="insight-stat"><div className="stat-top"><span>{title}</span><span>{icon}</span></div><strong>{amount}</strong><small>{subtitle}</small></div>
}

function SettingsPage({ preferences, setPreference, onExport, onImport, onReset, error }: {
  preferences: AppData['preferences']; setPreference: (key: keyof AppData['preferences'], value: boolean) => void; onExport: () => void; onImport: (file: File) => void; onReset: () => void; error: string
}) {
  const [reminderMessage, setReminderMessage] = useState('')
  const askNotificationPermission = async () => {
    if (!('Notification' in window)) { setReminderMessage('This browser does not support notifications. Your habit reminders remain visible in the app.'); return }
    if (Notification.permission === 'granted') { setReminderMessage('Notifications are already allowed.'); return }
    const permission = await Notification.requestPermission()
    setReminderMessage(permission === 'granted' ? 'Notifications allowed while Daymark is open. Browser-closed reminders need a delivery service.' : 'Notifications are off. You can change this in your browser settings.')
  }
  return <div className="settings-page"><PageHeading eyebrow="MAKE IT YOURS" title="Settings" description="A few small choices to make this space feel like yours." />
    <div className="settings-layout"><div className="settings-main">
      <section className="settings-section"><div className="settings-section-heading"><span className="settings-icon"><Sun size={18} /></span><div><h2>Your experience</h2><p>Set the tone for your daily check-ins.</p></div></div>
        <PreferenceRow icon={<Moon size={16} />} title="Dark appearance" description="A softer view for the evening." checked={preferences.dark} onChange={(checked) => setPreference('dark', checked)} />
        <PreferenceRow icon={<Heart size={16} />} title="Gentle encouragement" description="Small, kind messages along the way." checked={preferences.encouragement} onChange={(checked) => setPreference('encouragement', checked)} />
        <PreferenceRow icon={<CalendarDays size={16} />} title="Week starts on Monday" description="Set the first day for weekly goals." checked={preferences.weekStartsMonday} onChange={(checked) => setPreference('weekStartsMonday', checked)} />
      </section>
      <section className="settings-section"><div className="settings-section-heading"><span className="settings-icon"><Clock3 size={18} /></span><div><h2>Reminders</h2><p>Keep a gentle nudge close at hand.</p></div></div>
        <div className="reminder-settings"><div><strong>Browser notifications</strong><p>Only sent while Daymark is open. Reminders won’t reliably fire after closing this tab.</p></div><button className="secondary-button compact" onClick={askNotificationPermission}>{'Notification' in window && Notification.permission === 'granted' ? 'Allowed' : 'Enable'}</button></div>
        {reminderMessage && <p role="status" className="inline-message">{reminderMessage}</p>}
      </section>
      <section className="settings-section"><div className="settings-section-heading"><span className="settings-icon"><Download size={18} /></span><div><h2>Your data</h2><p>Your habits live in this browser. You’re always in control.</p></div></div>
        <div className="data-actions"><div><strong>Download a backup</strong><p>Save a copy of your habits and history as JSON.</p></div><button className="secondary-button compact" onClick={onExport}><ArrowDownToLine size={15} /> Export</button></div>
        <div className="data-actions"><div><strong>Restore a backup</strong><p>Bring your Daymark data back from a saved file.</p></div><label className="secondary-button compact file-button"><Upload size={15} /> Import<input type="file" accept="application/json,.json" onChange={(event) => { const file = event.target.files?.[0]; if (file) onImport(file); event.target.value = '' }} /></label></div>
        {error && <p role="alert" className="error-message">{error}</p>}
        <div className="data-actions danger-action"><div><strong>Delete all local data</strong><p>Permanently remove every habit and check-in from this device.</p></div><button className="danger-button" onClick={onReset}><Trash2 size={15} /> Delete data</button></div>
      </section>
    </div><aside className="privacy-card"><span className="privacy-mark"><Heart size={19} /></span><span className="eyebrow">YOUR DATA, YOURS</span><h3>A private little corner.</h3><p>Daymark saves your habits only in this browser. No account, server, or sync is involved in this demo.</p><div className="privacy-divider" /><div className="privacy-status"><span /> Local storage is on</div><small>Clearing browser data will remove your habits. Export a backup anytime.</small></aside></div>
  </div>
}

function PreferenceRow({ icon, title, description, checked, onChange }: { icon: React.ReactNode; title: string; description: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <div className="preference-row"><span className="preference-icon">{icon}</span><div className="preference-copy"><strong>{title}</strong><span>{description}</span></div><button role="switch" aria-checked={checked} aria-label={title} className={`switch${checked ? ' on' : ''}`} onClick={() => onChange(!checked)}><span /></button></div>
}

function HabitEditor({ habit, isNew, onClose, onSave }: { habit: Habit; isNew: boolean; onClose: () => void; onSave: (habit: Habit) => void }) {
  const [draft, setDraft] = useState(habit)
  const [showAdvanced, setShowAdvanced] = useState(!isNew && Boolean(habit.endDate || habit.reminder || habit.minimum))
  const [error, setError] = useState('')
  const set = <K extends keyof Habit>(key: K, value: Habit[K]) => setDraft((current) => ({ ...current, [key]: value }))
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!draft.name.trim()) { setError('Give your habit a name to get started.'); return }
    if (!draft.startDate || (draft.endDate && draft.endDate < draft.startDate)) { setError('Choose an end date on or after the start date.'); return }
    if (draft.frequency === 'weekdays' && draft.weekdays.length === 0) { setError('Choose at least one day for this habit.'); return }
    if (draft.frequency === 'weekly' && (draft.targetCount < 1 || draft.targetCount > 7)) { setError('Choose between one and seven check-ins per week.'); return }
    if (draft.frequency === 'monthly' && (draft.targetCount < 1 || draft.targetCount > 31)) { setError('Choose between one and 31 check-ins per month.'); return }
    setError('')
    onSave({ ...draft, name: draft.name.trim(), description: draft.description.trim(), target: draft.target && draft.target > 0 ? draft.target : null })
  }
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="habit-modal" role="dialog" aria-modal="true" aria-labelledby="habit-editor-title">
    <div className="modal-header"><div><span className="eyebrow">{isNew ? 'A PROMISE TO YOURSELF' : 'MAKE IT YOURS'}</span><h2 id="habit-editor-title">{isNew ? 'A new habit' : 'Edit habit'}</h2></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={19} /></button></div>
    <form onSubmit={submit}><label className="form-label">What would you like to do?<input autoFocus value={draft.name} onChange={(event) => set('name', event.target.value)} placeholder="e.g. Read a few pages" maxLength={70} /></label>
      <label className="form-label">A little context <span className="optional">OPTIONAL</span><input value={draft.description} onChange={(event) => set('description', event.target.value)} placeholder="Why does this matter to you?" maxLength={120} /></label>
      <div className="form-two-col"><label className="form-label">Category<select value={draft.category} onChange={(event) => set('category', event.target.value)}>{CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></label><div className="form-label">Pick an icon<div className="icon-picker">{icons.slice(0, 8).map((icon) => <button type="button" className={draft.icon === icon ? 'picked' : ''} key={icon} aria-label={`Choose ${icon} icon`} onClick={() => set('icon', icon)}>{icon}</button>)}</div></div></div>
      <div className="form-label">When would you like to do it?<div className="frequency-options">{(['daily', 'weekdays', 'weekly', 'monthly', 'interval'] as const).map((frequency) => <button type="button" className={draft.frequency === frequency ? 'selected' : ''} key={frequency} onClick={() => { set('frequency', frequency); if (frequency === 'monthly') set('targetCount', 1) }}>{frequency === 'weekdays' ? 'Days' : frequency === 'interval' ? 'Custom' : frequency[0].toUpperCase() + frequency.slice(1)}</button>)}</div></div>
      {draft.frequency === 'weekdays' && <div className="weekday-picker" aria-label="Choose days of the week">{weekdays.map((day, index) => <button type="button" key={day} aria-pressed={draft.weekdays.includes(index)} className={draft.weekdays.includes(index) ? 'selected' : ''} onClick={() => set('weekdays', draft.weekdays.includes(index) ? draft.weekdays.filter((value) => value !== index) : [...draft.weekdays, index].sort())}>{day.slice(0, 1)}</button>)}</div>}
      {draft.frequency === 'weekly' && <label className="form-label inline-target">How many times per week?<input type="number" min="1" max="7" value={draft.targetCount} onChange={(event) => set('targetCount', Number(event.target.value))} /></label>}
      {draft.frequency === 'interval' && <label className="form-label inline-target">Repeat every <input type="number" min="1" max="365" value={draft.intervalDays} onChange={(event) => set('intervalDays', Math.max(1, Number(event.target.value)))} /> days</label>}
      {draft.frequency === 'monthly' && <label className="form-label inline-target">How many times per month?<input type="number" min="1" max="31" value={draft.targetCount} onChange={(event) => set('targetCount', Number(event.target.value))} /></label>}
      <div className="form-two-col target-row"><label className="form-label">Optional target<input type="number" min="0" step="any" value={draft.target ?? ''} onChange={(event) => set('target', event.target.value ? Number(event.target.value) : null)} placeholder="e.g. 20" /></label><label className="form-label">Unit<input value={draft.unit} onChange={(event) => set('unit', event.target.value)} placeholder="pages, minutes…" maxLength={20} /></label></div>
      <button className="advanced-toggle" type="button" aria-expanded={showAdvanced} onClick={() => setShowAdvanced(!showAdvanced)}>{showAdvanced ? 'Hide' : 'More'} options <ChevronDown size={15} className={showAdvanced ? 'turned' : ''} /></button>
      {showAdvanced && <div className="advanced-fields"><div className="form-two-col"><label className="form-label">Start date<input type="date" value={draft.startDate} onChange={(event) => set('startDate', event.target.value)} /></label><label className="form-label">End date <span className="optional">OPTIONAL</span><input type="date" value={draft.endDate} onChange={(event) => set('endDate', event.target.value)} /></label></div><div className="form-two-col"><label className="form-label">Reminder <span className="optional">OPTIONAL</span><input type="time" value={draft.reminder} onChange={(event) => set('reminder', event.target.value)} /></label><label className="form-label">Minimum version <span className="optional">OPTIONAL</span><input value={draft.minimum} onChange={(event) => set('minimum', event.target.value)} placeholder="One page is enough" maxLength={80} /></label></div><label className="form-label color-label">A little color<div className="color-picker">{COLORS.map((color) => <button key={color} type="button" aria-label={`Choose color ${color}`} aria-pressed={draft.color === color} className={draft.color === color ? 'chosen' : ''} style={{ background: color }} onClick={() => set('color', color)} />)}</div></label></div>}
      {error && <p role="alert" className="error-message">{error}</p>}
      <div className="modal-actions"><button className="text-button" type="button" onClick={onClose}>Cancel</button><button className="primary-button" type="submit">{isNew ? 'Create habit' : 'Save changes'} <ArrowRight size={16} /></button></div>
    </form>
  </section></div>
}

function EntryEditor({ habit, date, onClose, onSave }: { habit: Habit; date: string; onClose: () => void; onSave: (habitId: string, entry: Entry | null) => void }) {
  const existing = getEntry(habit, date)
  const [status, setStatus] = useState<Entry['status']>(existing?.status ?? 'done')
  const [quantity, setQuantity] = useState(existing?.quantity?.toString() ?? '')
  const [note, setNote] = useState(existing?.note ?? '')
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="entry-modal" role="dialog" aria-modal="true" aria-labelledby="entry-editor-title"><div className="modal-header"><div><span className="eyebrow">A SMALL MOMENT</span><h2 id="entry-editor-title">{dateLabel(date)}</h2></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={19} /></button></div>
    <div className="entry-habit-title"><span style={{ background: `${habit.color}20` }}>{habit.icon}</span><strong>{habit.name}</strong></div>
    <label className="form-label">How did it go?<select value={status} onChange={(event) => setStatus(event.target.value as Entry['status'])}><option value="done">Completed</option><option value="skipped">Skipped, and that’s okay</option></select></label>
    {habit.target !== null && <label className="form-label">Amount {habit.unit && <span className="optional">{habit.unit.toUpperCase()}</span>}<input type="number" min="0" step="any" value={quantity} onChange={(event) => setQuantity(event.target.value)} placeholder={String(habit.target)} /></label>}
    <label className="form-label">A note <span className="optional">OPTIONAL</span><textarea rows={3} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Anything you’d like to remember?" maxLength={240} /></label>
    <div className="modal-actions">{existing && <button className="danger-text-button" onClick={() => onSave(habit.id, null)} type="button">Remove record</button>}<span className="modal-spacer" /><button className="text-button" onClick={onClose} type="button">Cancel</button><button className="primary-button" onClick={() => onSave(habit.id, { date, status, quantity: quantity ? Number(quantity) : undefined, note: note.trim() || undefined })}>Save day <Check size={16} /></button></div>
  </section></div>
}

export default App
