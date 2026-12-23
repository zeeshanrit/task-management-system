
import { useEffect, useState } from 'react';
import './App.css';

const API_BASE_URL = import.meta.env.VITE_API_URL;

if (!API_BASE_URL) {
  throw new Error('VITE_API_URL is required');
}

const API_URL = `${API_BASE_URL.replace(/\/$/, '')}/api`;
const TASK_STATUSES = ['Pending', 'In Progress', 'Completed'];
const PAGE_SIZE = 10;
const TOKEN_KEY = 'task_session_token';

async function requestApi(path, options = {}) {
  let response;

  try {
    const token = sessionStorage.getItem(TOKEN_KEY);
    const headers = new Headers(options.headers || {});

    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
      credentials: 'omit',
    });
  } catch {
    throw new Error(
      'Cannot reach the API. Check that the backend is running and its CORS origin matches this app.'
    );
  }

  const responseText = await response.text();
  let result = null;

  if (responseText) {
    try {
      result = JSON.parse(responseText);
    } catch {
      throw new Error('The server returned an invalid response.');
    }
  }

  if (!response.ok) {
    const error = new Error(
      result?.message || `Request failed (${response.status}).`
    );

    error.status = response.status;
    throw error;
  }

  return result;
}

function normalizeTask(task) {
  if (
    !task?._id ||
    typeof task.title !== 'string' ||
    !TASK_STATUSES.includes(task.status)
  ) {
    throw new Error('The server returned a task with invalid data.');
  }

  return {
    _id: task._id,
    title: task.title,
    status: task.status,
  };
}

function App() {
  const [user, setUser] = useState(null);

  // Initialize loading based on whether this browser tab has a token.
  const [authLoading, setAuthLoading] = useState(
    () => Boolean(sessionStorage.getItem(TOKEN_KEY))
  );

  const [authMode, setAuthMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [tasks, setTasks] = useState([]);
  const [counts, setCounts] = useState({
    Total: 0,
    Pending: 0,
    'In Progress': 0,
    Completed: 0,
  });

  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 1,
    total: 0,
  });

  const [page, setPage] = useState(1);
  const [newTask, setNewTask] = useState('');
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState('');
  const [deletingId, setDeletingId] = useState('');

  // Check the session token belonging to this browser tab.
  useEffect(() => {
    let isMounted = true;

    const token = sessionStorage.getItem(TOKEN_KEY);

    // No token means the initial authLoading state is already false.
    if (!token) {
      return undefined;
    }

    requestApi('/auth/me')
      .then(({ user: currentUser }) => {
        if (isMounted) {
          setLoading(true);
          setUser(currentUser);
        }
      })
      .catch((requestError) => {
        if (isMounted) {
          sessionStorage.removeItem(TOKEN_KEY);

          if (requestError.status !== 401) {
            setError(
              requestError.message || 'Unable to verify your session.'
            );
          }
        }
      })
      .finally(() => {
        if (isMounted) {
          setAuthLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Fetch tasks whenever user, page, or filter changes.
  useEffect(() => {
    if (!user) {
      return undefined;
    }

    let isMounted = true;

    const query = new URLSearchParams({
      page: String(page),
      limit: String(PAGE_SIZE),
    });

    if (filter !== 'All') {
      query.set('status', filter);
    }

    requestApi(`/tasks?${query}`)
      .then((result) => {
        if (
          !Array.isArray(result.tasks) ||
          !result.pagination ||
          !result.counts
        ) {
          throw new Error('The server returned an invalid task list.');
        }

        const nextTasks = result.tasks.map(normalizeTask);

        if (isMounted) {
          setTasks(nextTasks);
          setCounts(result.counts);
          setPagination(result.pagination);
        }
      })
      .catch((requestError) => {
        if (isMounted) {
          if (requestError.status === 401) {
            sessionStorage.removeItem(TOKEN_KEY);
            setUser(null);
            setTasks([]);
            return;
          }

          setError(
            requestError.message || 'Unable to load tasks.'
          );
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [user, page, filter]);

  // Login and registration.
  const authenticate = async (event) => {
    event.preventDefault();
    setError('');
    setAuthSubmitting(true);

    try {
      const result = await requestApi(`/auth/${authMode}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      if (
        typeof result?.token !== 'string' ||
        !result.token ||
        !result.user
      ) {
        throw new Error('The server did not return a valid login session.');
      }

      // Store this user's token only in this browser tab.
      sessionStorage.setItem(TOKEN_KEY, result.token);

      setLoading(true);
      setPage(1);
      setFilter('All');
      setTasks([]);
      setUser(result.user);
      setPassword('');
    } catch (requestError) {
      setError(
        requestError.message || 'Unable to authenticate.'
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  // Logout from this tab only.
  const logout = async () => {
    setError('');

    try {
      await requestApi('/auth/logout', {
        method: 'POST',
      });
    } catch (requestError) {
      setError(
        requestError.message || 'Unable to contact the server during sign out.'
      );
    } finally {
      // Remove this tab's token even if the server cannot be reached.
      sessionStorage.removeItem(TOKEN_KEY);

      setUser(null);
      setPassword('');
      setTasks([]);
      setCounts({
        Total: 0,
        Pending: 0,
        'In Progress': 0,
        Completed: 0,
      });
      setPagination({
        page: 1,
        totalPages: 1,
        total: 0,
      });
      setPage(1);
    }
  };

  // Add a new task.
  const addTask = async (event) => {
    event.preventDefault();

    const title = newTask.trim();

    if (!title) {
      setError('Please enter a task name.');
      return;
    }

    if (title.length > 200) {
      setError('Task title cannot exceed 200 characters.');
      return;
    }

    setError('');
    setSubmitting(true);
    setLoading(true);

    try {
      await requestApi('/tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ title }),
      });

      setNewTask('');

      if (page === 1) {
        const query = new URLSearchParams({
          page: '1',
          limit: String(PAGE_SIZE),
        });

        if (filter !== 'All') {
          query.set('status', filter);
        }

        const result = await requestApi(`/tasks?${query}`);

        setTasks(result.tasks.map(normalizeTask));
        setCounts(result.counts);
        setPagination(result.pagination);
      } else {
        setPage(1);
      }
    } catch (requestError) {
      setError(
        requestError.message || 'Unable to create task.'
      );
    } finally {
      setSubmitting(false);
      setLoading(false);
    }
  };

  // Update task status.
  const updateStatus = async (id, status) => {
    setError('');
    setLoading(true);
    setUpdatingId(id);

    try {
      await requestApi(`/tasks/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status }),
      });

      const nextPage =
        filter !== 'All' && filter !== status ? 1 : page;

      setPage(nextPage);

      const query = new URLSearchParams({
        page: String(nextPage),
        limit: String(PAGE_SIZE),
      });

      if (filter !== 'All') {
        query.set('status', filter);
      }

      const result = await requestApi(`/tasks?${query}`);

      setTasks(result.tasks.map(normalizeTask));
      setCounts(result.counts);
      setPagination(result.pagination);
    } catch (requestError) {
      setError(
        requestError.message || 'Unable to update task.'
      );
    } finally {
      setUpdatingId('');
      setLoading(false);
    }
  };

  // Delete a task.
  const deleteTask = async (id) => {
    if (!window.confirm('Delete this task?')) {
      return;
    }

    setError('');
    setLoading(true);
    setDeletingId(id);

    try {
      await requestApi(`/tasks/${id}`, {
        method: 'DELETE',
      });

      const nextPage =
        tasks.length === 1 && page > 1 ? page - 1 : page;

      setPage(nextPage);

      const query = new URLSearchParams({
        page: String(nextPage),
        limit: String(PAGE_SIZE),
      });

      if (filter !== 'All') {
        query.set('status', filter);
      }

      const result = await requestApi(`/tasks?${query}`);

      setTasks(result.tasks.map(normalizeTask));
      setCounts(result.counts);
      setPagination(result.pagination);
    } catch (requestError) {
      setError(
        requestError.message || 'Unable to delete task.'
      );
    } finally {
      setDeletingId('');
      setLoading(false);
    }
  };

  if (authLoading) {
    return (
      <main className="container">
        <p role="status">Checking your session...</p>
      </main>
    );
  }

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>Task Manager</h1>
          <p>Organize your work. Achieve your goals.</p>
        </div>

        {user && (
          <div className="account">
            <span>{user.email}</span>

            <button
              type="button"
              className="secondary-btn"
              onClick={logout}
            >
              Sign out
            </button>
          </div>
        )}
      </header>

      <main className="container">
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        {!user ? (
          <section className="auth-panel">
            <h2>
              {authMode === 'login'
                ? 'Sign in'
                : 'Create your account'}
            </h2>

            <form onSubmit={authenticate} className="auth-form">
              <label>
                Email

                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  maxLength={254}
                  required
                  onChange={(event) =>
                    setEmail(event.target.value)
                  }
                />
              </label>

              <label>
                Password

                <input
                  type="password"
                  autoComplete={
                    authMode === 'login'
                      ? 'current-password'
                      : 'new-password'
                  }
                  value={password}
                  minLength={12}
                  maxLength={128}
                  required
                  onChange={(event) =>
                    setPassword(event.target.value)
                  }
                />
              </label>

              {authMode === 'register' && (
                <p className="helper-text">
                  Use at least 12 characters.
                </p>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
              >
                {authSubmitting
                  ? 'Please wait...'
                  : authMode === 'login'
                    ? 'Sign in'
                    : 'Register'}
              </button>
            </form>

            <button
              type="button"
              className="auth-toggle"
              onClick={() => {
                setAuthMode(
                  authMode === 'login' ? 'register' : 'login'
                );
                setError('');
              }}
            >
              {authMode === 'login'
                ? 'Need an account? Register'
                : 'Already registered? Sign in'}
            </button>
          </section>
        ) : (
          <>
            <section className="stats" aria-label="Task summary">
              <div className="stat-card">
                <h3>Total Tasks</h3>
                <h2>{counts.Total}</h2>
              </div>

              <div className="stat-card">
                <h3>Pending</h3>
                <h2>{counts.Pending}</h2>
              </div>

              <div className="stat-card">
                <h3>Completed</h3>
                <h2>{counts.Completed}</h2>
              </div>
            </section>

            <section className="task-panel">
              <h2>Add a New Task</h2>

              <form onSubmit={addTask} className="task-form">
                <input
                  type="text"
                  placeholder="Enter your task..."
                  value={newTask}
                  maxLength={200}
                  aria-label="Task name"
                  disabled={submitting}
                  onChange={(event) =>
                    setNewTask(event.target.value)
                  }
                />

                <button type="submit" disabled={submitting}>
                  {submitting ? 'Adding...' : 'Add Task'}
                </button>
              </form>

              <div className="task-heading">
                <h2>My Tasks</h2>

                <label>
                  Filter

                  <select
                    value={filter}
                    onChange={(event) => {
                      setLoading(true);
                      setFilter(event.target.value);
                      setPage(1);
                    }}
                  >
                    <option>All</option>

                    {TASK_STATUSES.map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>
                </label>
              </div>

              {loading ? (
                <p className="empty" role="status">
                  Loading tasks...
                </p>
              ) : tasks.length === 0 ? (
                <p className="empty">No tasks found.</p>
              ) : (
                tasks.map((task) => (
                  <div className="task-item" key={task._id}>
                    <div>
                      <h3>{task.title}</h3>

                      <span
                        className={`status ${task.status
                          .toLowerCase()
                          .replace(' ', '-')}`}
                      >
                        {task.status}
                      </span>
                    </div>

                    <div className="actions">
                      <select
                        value={task.status}
                        aria-label={`Status for ${task.title}`}
                        disabled={updatingId === task._id}
                        onChange={(event) =>
                          updateStatus(
                            task._id,
                            event.target.value
                          )
                        }
                      >
                        {TASK_STATUSES.map((status) => (
                          <option key={status}>{status}</option>
                        ))}
                      </select>

                      <button
                        className="delete-btn"
                        type="button"
                        disabled={deletingId === task._id}
                        onClick={() => deleteTask(task._id)}
                      >
                        {deletingId === task._id
                          ? 'Deleting...'
                          : 'Delete'}
                      </button>
                    </div>
                  </div>
                ))
              )}

              <div className="pagination" aria-label="Task pages">
                <button
                  type="button"
                  className="secondary-btn"
                  disabled={page <= 1 || loading}
                  onClick={() => {
                    setLoading(true);
                    setPage((current) => current - 1);
                  }}
                >
                  Previous
                </button>

                <span>
                  Page {pagination.page} of{' '}
                  {Math.max(pagination.totalPages, 1)}
                </span>

                <button
                  type="button"
                  className="secondary-btn"
                  disabled={
                    page >= pagination.totalPages || loading
                  }
                  onClick={() => {
                    setLoading(true);
                    setPage((current) => current + 1);
                  }}
                >
                  Next
                </button>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default App;
