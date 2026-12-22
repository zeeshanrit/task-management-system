
import { useEffect, useState } from 'react';
import './App.css';

const API_URL = 'http://localhost:5000/api/tasks';
const TASK_STATUSES = ['Pending', 'In Progress', 'Completed'];

async function requestTasks(path = '', options = {}) {
  const response = await fetch(`${API_URL}${path}`, options);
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
    throw new Error(result?.message || `Request failed (${response.status}).`);
  }

  return result;
}

function normalizeTask(task) {
  if (!task?._id || typeof task.title !== 'string') {
    throw new Error('The server returned a task with invalid data.');
  }

  return {
    _id: task._id,
    title: task.title,
    status: TASK_STATUSES.includes(task.status) ? task.status : 'Pending',
  };
}

function App() {
  const [tasks, setTasks] = useState([]);
  const [newTask, setNewTask] = useState('');
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let isMounted = true;

    requestTasks('?page=1&limit=100')
      .then((result) => {
        if (!Array.isArray(result.tasks)) {
          throw new Error('The server returned an invalid task list.');
        }
        if (isMounted) {
          setTasks(result.tasks.map(normalizeTask));
        }
      })
      .catch((requestError) => {
        if (isMounted) {
          setError(requestError.message || 'Unable to load tasks.');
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
  }, []);

  const addTask = async (e) => {
    e.preventDefault();

    if (!newTask.trim()) {
      alert('Please enter a task name');
      return;
    }

    setError('');
    try {
      const createdTask = await requestTasks('', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newTask.trim() }),
      });
      setTasks((currentTasks) => [...currentTasks, normalizeTask(createdTask)]);
      setNewTask('');
    } catch (requestError) {
      setError(requestError.message || 'Unable to create task.');
    }
  };

  const updateStatus = async (id, status) => {
    setError('');
    try {
      const updatedTask = normalizeTask(await requestTasks(`/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      }));
      setTasks((currentTasks) => currentTasks.map((task) =>
        task._id === id ? updatedTask : task
      ));
    } catch (requestError) {
      setError(requestError.message || 'Unable to update task.');
    }
  };

  const deleteTask = async (id) => {
    setError('');
    try {
      await requestTasks(`/${id}`, { method: 'DELETE' });
      setTasks((currentTasks) => currentTasks.filter((task) => task._id !== id));
    } catch (requestError) {
      setError(requestError.message || 'Unable to delete task.');
    }
  };

  const filteredTasks = filter === 'All'
    ? tasks
    : tasks.filter(task => task.status === filter);

  const completed = tasks.filter(t => t.status === 'Completed').length;

  return (
    <div className="app">
      <header className="header">
        <h1>Task Manager</h1>
        <p>Organize your work. Achieve your goals.</p>
      </header>

      <main className="container">
        <section className="stats">
          <div className="stat-card">
            <h3>Total Tasks</h3>
            <h2>{tasks.length}</h2>
          </div>
          <div className="stat-card">
            <h3>Pending</h3>
            <h2>{tasks.filter(t => t.status === 'Pending').length}</h2>
          </div>
          <div className="stat-card">
            <h3>Completed</h3>
            <h2>{completed}</h2>
          </div>
        </section>

        <section className="task-panel">
          <h2>Add a New Task</h2>
          {error && <p className="error" role="alert">{error}</p>}

          <form onSubmit={addTask} className="task-form">
            <input
              type="text"
              placeholder="Enter your task..."
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
            />
            <button type="submit">Add Task</button>
          </form>

          <div className="task-heading">
            <h2>My Tasks</h2>
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option>All</option>
              <option>Pending</option>
              <option>In Progress</option>
              <option>Completed</option>
            </select>
          </div>

          {loading ? (
            <p className="empty" role="status">Loading tasks...</p>
          ) : filteredTasks.length === 0 ? (
            <p className="empty">No tasks found.</p>
          ) : (
            filteredTasks.map(task => (
              <div className="task-item" key={task._id}>
                <div>
                  <h3>{task.title}</h3>
                  <span className={`status ${task.status.toLowerCase().replace(' ', '-')}`}>
                    {task.status}
                  </span>
                </div>

                <div className="actions">
                  <select
                    value={task.status}
                    onChange={(e) => updateStatus(task._id, e.target.value)}
                  >
                    <option>Pending</option>
                    <option>In Progress</option>
                    <option>Completed</option>
                  </select>

                  <button
                    className="delete-btn"
                    onClick={() => deleteTask(task._id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </section>
      </main>
    </div>
  );
}

export default App;
