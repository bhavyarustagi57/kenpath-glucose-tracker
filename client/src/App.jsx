import { useCallback, useEffect, useMemo, useState } from 'react';
import { createReading, deleteReading, getMe, getReports, listReadings, logout, updateReading } from './api.js';
import AuthPanel from './components/AuthPanel.jsx';
import ReadingChart from './components/ReadingChart.jsx';
import ReadingForm from './components/ReadingForm.jsx';
import ReadingList from './components/ReadingList.jsx';

function localDateString(date = new Date()) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

function dateLabel(value, options = { month: 'long', day: 'numeric', year: 'numeric' }) {
  return new Date(`${value}T12:00:00`).toLocaleDateString(undefined, options);
}

function SummaryCard({ title, range, stats, featured = false }) {
  return (
    <article className={`report-card${featured ? ' featured' : ''}`}>
      <div className="report-heading"><div><p className="report-kicker">{title}</p><p className="report-range">{range}</p></div><span className="report-count">{stats?.count ?? 0} <small>readings</small></span></div>
      {stats?.count ? <div className="report-metrics"><div><span>Average</span><strong>{Number(stats.average).toFixed(1)} <small>mg/dL</small></strong></div><div><span>Lowest</span><strong>{stats.min} <small>mg/dL</small></strong></div><div><span>Highest</span><strong>{stats.max} <small>mg/dL</small></strong></div></div> : <p className="report-empty">No readings in this period yet.</p>}
    </article>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [selectedDate, setSelectedDate] = useState(localDateString());
  const [reports, setReports] = useState(null);
  const [readings, setReadings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getMe().then(({ user: current }) => setUser(current)).catch((error) => {
      if (error.status !== 401) setAuthError(error.message);
    }).finally(() => setAuthLoading(false));
  }, []);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setLoadError('');
    try {
      const [reportData, listData] = await Promise.all([getReports(selectedDate), listReadings({ limit: 100 })]);
      setReports(reportData);
      setReadings(listData.readings);
    } catch (error) {
      setLoadError(error.message);
      if (error.status === 401) setUser(null);
    } finally { setLoading(false); }
  }, [user, selectedDate]);

  useEffect(() => { load(); }, [load]);

  const chartReadings = useMemo(() => [...readings].sort((a, b) => new Date(a.measuredAt) - new Date(b.measuredAt)), [readings]);

  async function handleSubmit(input) {
    setSaving(true);
    setActionError('');
    try {
      if (editing) { await updateReading(editing.id, input); setEditing(null); }
      else await createReading(input);
      if (selectedDate !== input.date) {
        setSelectedDate(input.date);
        setReports(null);
      }
      const [reportData, listData] = await Promise.all([getReports(input.date), listReadings({ limit: 100 })]);
      setReports(reportData);
      setReadings(listData.readings);
      return true;
    } catch (error) { setActionError(error.message); throw error; }
    finally { setSaving(false); }
  }

  async function handleDelete(reading) {
    if (!window.confirm(`Delete the ${reading.slot} reading of ${reading.value} mg/dL?`)) return;
    setActionError('');
    try {
      await deleteReading(reading.id);
      if (editing?.id === reading.id) setEditing(null);
      await load();
    } catch (error) { setActionError(error.message); }
  }

  async function handleLogout() {
    try { await logout(); } finally { setUser(null); setReports(null); setReadings([]); setEditing(null); }
  }

  if (authLoading) return <main className="auth-page"><div className="loading-card">Opening your tracker…</div></main>;
  if (!user) return <><AuthPanel onAuthenticated={(authenticatedUser) => { setAuthError(''); setUser(authenticatedUser); }} />{authError && <p className="auth-error" role="alert">{authError}</p>}</>;

  const today = localDateString();
  const monthLabel = reports ? `${dateLabel(reports.monthToDate.startDate, { month: 'short', day: 'numeric' })} – ${dateLabel(reports.monthToDate.endDate, { month: 'short', day: 'numeric' })}` : 'This month';
  const previousLabel = reports ? `${dateLabel(reports.previousMonth.startDate, { month: 'short' })} 1 – ${dateLabel(reports.previousMonth.endDate, { month: 'short', day: 'numeric' })}` : 'Previous month';

  return (
    <main className="page">
      <header className="topbar">
        <a className="brand" href="#home" aria-label="Sweety home"><span className="brand-mark small">S</span><span><strong>Sweety</strong><small>Glucose tracker</small></span></a>
        <div className="account-menu"><span className="welcome">Hi, {user.name.split(' ')[0]}</span><button type="button" className="link-button" onClick={handleLogout}>Log out</button></div>
      </header>
      <section className="welcome-panel">
        <div><p className="eyebrow">YOUR HEALTH JOURNAL</p><h1>Small steps, clearer patterns.</h1><p>Log a reading and see how your numbers change over time.</p></div>
        <div className="date-control"><label htmlFor="report-date">Report date</label><input id="report-date" type="date" value={selectedDate} max={today} onChange={(event) => { setSelectedDate(event.target.value); setEditing(null); }} /></div>
      </section>
      {loadError && <p className="alert" role="alert">{loadError}</p>}
      <section className="report-grid" aria-label="Glucose reports">
        <SummaryCard title="Daily report" range={reports ? dateLabel(reports.date) : 'Selected date'} stats={reports?.daily} featured />
        <SummaryCard title="Month to date" range={monthLabel} stats={reports?.monthToDate} />
        <SummaryCard title="Previous month" range={previousLabel} stats={reports?.previousMonth} />
      </section>
      {loading && !reports && <p className="muted">Loading your reports…</p>}
      <section className="layout">
        <section className="card">
          <div className="card-heading"><div><p className="eyebrow">DAILY LOG</p><h2>{editing ? 'Edit reading' : 'Add a reading'}</h2></div><span className="count-badge">{reports?.daily.count ?? 0}/4</span></div>
          {actionError && <p className="alert" role="alert">{actionError}</p>}
          <ReadingForm key={editing ? `edit-${editing.id}` : `create-${selectedDate}`} initialReading={editing} defaultDate={selectedDate} submitting={saving} onSubmit={handleSubmit} onCancel={editing ? () => setEditing(null) : null} />
          <p className="form-hint">One reading per meal slot, up to four each day.</p>
        </section>
        <section className="card chart-card"><div className="card-heading"><div><p className="eyebrow">RECENT TREND</p><h2>Your readings</h2></div><span className="muted">{readings.length} recent</span></div><ReadingChart readings={chartReadings} /></section>
      </section>
      <section className="card daily-card">
        <div className="card-heading"><div><p className="eyebrow">READINGS FOR {reports ? dateLabel(reports.date, { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase() : 'SELECTED DATE'}</p><h2>Daily readings</h2></div><span className="muted">{reports?.daily.count ?? 0} recorded</span></div>
        {actionError && <p className="alert" role="alert">{actionError}</p>}
        <ReadingList readings={reports?.daily.readings ?? []} onEdit={setEditing} onDelete={handleDelete} editingId={editing?.id ?? null} />
      </section>
      <footer className="page-footer"><span>Values in mg/dL · Demo data only, not medical advice.</span></footer>
    </main>
  );
}
