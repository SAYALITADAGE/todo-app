import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

async function api(path, method = 'GET', body) {
  const token = localStorage.getItem('token');
  const res = await fetch('/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const data = res.status === 204 ? null : await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) { localStorage.removeItem('token'); location.reload(); }
    throw new Error(data.message || 'Cannot reach the server');
  }
  return data;
}
const values = e => { e.preventDefault(); return Object.fromEntries(new FormData(e.target)); };

function Auth({ onLogin }) {
  const [isNew, setNew] = useState(false);
  const [error, setError] = useState('');
  const submit = async e => {
    const body = values(e);
    try {
      const { token, user } = await api(`/auth/${isNew ? 'register' : 'login'}`, 'POST', body);
      localStorage.setItem('token', token);
      onLogin(user);
    } catch (err) { setError(err.message); }
  };
  return <main className="narrow">
    <h1>{isNew ? 'Create your account' : 'Log in to your tasks'}</h1>
    <form onSubmit={submit}>
      {isNew && <label>Name<input name="name" required /></label>}
      <label>Email<input name="email" type="email" required /></label>
      <label>Password<input name="password" type="password" minLength={isNew ? 8 : undefined} required /></label>
      {error && <p role="alert">{error}</p>}
      <button>{isNew ? 'Register' : 'Log in'}</button>
    </form>
    <button className="link" onClick={() => { setNew(!isNew); setError(''); }}>
      {isNew ? 'I already have an account' : 'Create an account'}
    </button>
  </main>;
}

// datetime-local needs local time without a timezone
const toInput = d => d ? new Date(new Date(d) - new Date(d).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
const isOverdue = t => !t.completed && new Date(t.due) < new Date();
const views = {
  All: () => true,
  Pending: t => !t.completed,
  Upcoming: t => !t.completed && !isOverdue(t),
  Overdue: isOverdue,
  Completed: t => t.completed,
};

function Tasks() {
  const [tasks, setTasks] = useState([]);
  const [view, setView] = useState('Pending');
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState('');
  const [editing, setEditing] = useState(null); // null, {} for new, or a task
  const [error, setError] = useState('');

  const load = () => api('/tasks').then(setTasks);
  const run = async action => {
    setError('');
    try { await action(); await load(); return true; }
    catch (err) { setError(err.message); return false; }
  };
  useEffect(() => { run(async () => {}); }, []);

  const save = async e => {
    const body = values(e);
    body.due = new Date(body.due).toISOString();
    if (await run(() => editing._id ? api(`/tasks/${editing._id}`, 'PATCH', body) : api('/tasks', 'POST', body))) setEditing(null);
  };
  const shown = tasks.filter(t => views[view](t)
    && (!priority || t.priority === priority)
    && `${t.title} ${t.description}`.toLowerCase().includes(search.toLowerCase()));

  return <main>
    <nav className="tabs">{Object.keys(views).map(v =>
      <button key={v} aria-pressed={v === view} onClick={() => setView(v)}>
        <b>{tasks.filter(views[v]).length}</b>{v}
      </button>)}</nav>
    <div className="row">
      <input aria-label="Search tasks" placeholder="Search tasks" value={search} onChange={e => setSearch(e.target.value)} />
      <select aria-label="Filter by priority" value={priority} onChange={e => setPriority(e.target.value)}>
        <option value="">Any priority</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
      </select>
      <button onClick={() => setEditing({})}>Add task</button>
    </div>
    {error && <p role="alert">{error}</p>}
    {editing && <form key={editing._id || 'new'} onSubmit={save}>
      <label>Title<input name="title" maxLength="120" defaultValue={editing.title} required /></label>
      <label>Description<textarea name="description" maxLength="2000" defaultValue={editing.description} /></label>
      <label>Priority<select name="priority" defaultValue={editing.priority || 'medium'}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
      <label>Due date and time<input name="due" type="datetime-local" defaultValue={toInput(editing.due)} required /></label>
      <div className="row"><button>Save task</button><button type="button" className="link" onClick={() => setEditing(null)}>Cancel</button></div>
    </form>}
    <ul>{shown.map(t => <li key={t._id} className={`${t.priority} ${t.completed ? 'done' : ''}`}>
      <input type="checkbox" checked={t.completed} aria-label={`Complete ${t.title}`}
        onChange={() => run(() => api(`/tasks/${t._id}`, 'PATCH', { completed: !t.completed }))} />
      <div>
        <h2>{t.title}</h2>
        {t.description && <p>{t.description}</p>}
        <small>{t.priority} priority, due {new Date(t.due).toLocaleString()}{isOverdue(t) && <strong> (overdue)</strong>}</small>
      </div>
      <button className="link" onClick={() => setEditing(t)}>Edit</button>
      <button className="link" onClick={() => confirm('Delete this task?') && run(() => api(`/tasks/${t._id}`, 'DELETE'))}>Delete</button>
    </li>)}</ul>
    {!shown.length && <p>No tasks here. Add one or change the filters.</p>}
  </main>;
}

function Profile({ user, setUser }) {
  const [message, setMessage] = useState('');
  const submit = action => async e => {
    const form = e.target, body = values(e);
    try { setMessage(await action(body)); if (body.password) form.reset(); }
    catch (err) { setMessage(err.message); }
  };
  return <main className="narrow">
    <h1>Profile</h1>
    <p role="status">{message}</p>
    <form onSubmit={submit(async b => { setUser(await api('/profile', 'PUT', b)); return 'Profile saved'; })}>
      <label>Name<input name="name" defaultValue={user.name} required /></label>
      <label>Email<input name="email" type="email" defaultValue={user.email} required /></label>
      <button>Save profile</button>
    </form>
    <form onSubmit={submit(async b => { const r = await api('/profile/password', 'PUT', b); localStorage.setItem('token', r.token); return 'Password changed'; })}>
      <label>Current password<input name="current" type="password" required /></label>
      <label>New password<input name="password" type="password" minLength="8" required /></label>
      <button>Change password</button>
    </form>
  </main>;
}

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem('token'));
  const [page, setPage] = useState('Tasks');
  useEffect(() => { if (loading) api('/profile').then(setUser).catch(() => {}).finally(() => setLoading(false)); }, []);
  if (loading) return <main>Loading…</main>;
  if (!user) return <Auth onLogin={u => { setPage('Tasks'); setUser(u); }} />;
  return <>
    <header>
      <span>{user.name}’s tasks</span>
      {['Tasks', 'Profile'].map(p => <button key={p} className="link" onClick={() => setPage(p)}>{p}</button>)}
      <button className="link" onClick={() => { localStorage.removeItem('token'); setUser(null); }}>Log out</button>
    </header>
    {page === 'Tasks' ? <Tasks /> : <Profile user={user} setUser={setUser} />}
  </>;
}
createRoot(document.getElementById('root')).render(<App />);
