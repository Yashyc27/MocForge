import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import { api } from '../api';
import { formatDateTime, statusClass } from '../utils';

export default function Logs() {
  const { id } = useParams();
  const [project, setProject] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadLogs = useCallback(async () => {
    setError('');
    try {
      const data = await api.listLogs(id);
      setLogs(data.logs);
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    setLoading(true);

    Promise.allSettled([api.getProject(id), api.listLogs(id)])
      .then(([projectResult, logsResult]) => {
        if (!active) return;

        const errors = [];
        if (projectResult.status === 'fulfilled') {
          setProject(projectResult.value.project);
        } else {
          errors.push(projectResult.reason.message);
        }

        if (logsResult.status === 'fulfilled') {
          setLogs(logsResult.value.logs);
        } else {
          errors.push(logsResult.reason.message);
        }

        setError(errors.join(' '));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadLogs();
    setRefreshing(false);
  };

  const handleClear = async () => {
    if (!window.confirm('Clear all request logs of this project?')) return;
    setError('');
    try {
      await api.clearLogs(id);
      setLogs([]);
    } catch (err) {
      setError(err.message);
    }
  };

  const counts = logs.reduce((acc, log) => {
    const group = `${Math.floor(log.statusCode / 100)}xx`;
    acc[group] = (acc[group] || 0) + 1;
    return acc;
  }, {});

  if (loading) {
    return (
      <div className="app-shell">
        <Navbar />
        <div className="page-loader">Loading logs…</div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="app-shell">
        <Navbar />
        <main className="container">
          <div className="empty-state">
            <h2>Could not open these logs</h2>
            <p className="muted">{error || 'The project was not found.'}</p>
            <Link to="/" className="btn btn-primary">
              ← Back to projects
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <Navbar />

      <main className="container">
        <Link to={`/projects/${project._id}`} className="back-link">
          ← {project.name}
        </Link>

        <div className="page-head">
          <div>
            <h1>Request logs</h1>
            <p className="muted">
              Last 50 requests to <code>/mock/{project.publicKey}</code>, newest first.
            </p>
          </div>
          <div className="page-head-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleRefresh}
              disabled={refreshing}
            >
              {refreshing ? 'Refreshing…' : 'Refresh'}
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={handleClear}
              disabled={logs.length === 0}
            >
              Clear logs
            </button>
          </div>
        </div>

        {error && <div className="alert alert-error" role="alert">{error}</div>}

        <div className="status-counts">
          {['2xx', '3xx', '4xx', '5xx'].map((group) => (
            <span key={group} className={`count-chip status-${group}`}>
              {group.toUpperCase()} <strong>{counts[group] || 0}</strong>
            </span>
          ))}
          <span className="muted small">Showing {logs.length} of the last 50 requests</span>
        </div>

        {logs.length === 0 ? (
          <div className="empty-state">
            <h2>No requests yet</h2>
            <p className="muted">
              Call your mock URL, for example
              <code>curl {window.location.origin}/mock/{project.publicKey}/users</code>, then press Refresh.
            </p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="log-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Method</th>
                  <th>Path</th>
                  <th>Status</th>
                  <th className="num">Time (ms)</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log._id}>
                    <td className="nowrap">{formatDateTime(log.createdAt)}</td>
                    <td>
                      <span className={`method method-${log.method.toLowerCase()}`}>
                        {log.method}
                      </span>
                    </td>
                    <td>
                      <code>{log.path}</code>
                    </td>
                    <td>
                      <span className={`status-code ${statusClass(log.statusCode)}`}>
                        {log.statusCode}
                      </span>
                    </td>
                    <td className="num">{log.durationMs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
