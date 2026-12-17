import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import Modal from '../components/Modal.jsx';
import { api } from '../api';

export default function Dashboard() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', description: '' });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .listProjects()
      .then((data) => setProjects(data.projects))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const openCreate = () => {
    setForm({ name: '', description: '' });
    setFormError('');
    setShowCreate(true);
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    setFormError('');

    if (form.name.trim().length < 2) {
      setFormError('Project name must be at least 2 characters');
      return;
    }

    setSaving(true);
    try {
      const data = await api.createProject({
        name: form.name.trim(),
        description: form.description.trim(),
      });
      setProjects((prev) => [{ ...data.project, endpointCount: 0 }, ...prev]);
      setShowCreate(false);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (project) => {
    const ok = window.confirm(
      `Delete "${project.name}"? Its endpoints and request logs will be deleted too.`
    );
    if (!ok) return;

    setError('');
    try {
      await api.deleteProject(project._id);
      setProjects((prev) => prev.filter((p) => p._id !== project._id));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="app-shell">
      <Navbar />

      <main className="container">
        <div className="page-head">
          <div>
            <h1>Your mock projects</h1>
            <p className="muted">Create endpoints, call their URL, and watch the request logs.</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            + New project
          </button>
        </div>

        {error && <div className="alert alert-error" role="alert">{error}</div>}

        {loading ? (
          <div className="page-loader">Loading projects…</div>
        ) : projects.length === 0 ? (
          <div className="empty-state">
            <h2>No projects yet</h2>
            <p className="muted">Create your first mock API project to get a public URL.</p>
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              + New project
            </button>
          </div>
        ) : (
          <div className="project-grid">
            {projects.map((project) => (
              <article key={project._id} className="project-card">
                <div className="project-card-head">
                  <h2>{project.name}</h2>
                  <button
                    type="button"
                    className="link-btn danger-text"
                    onClick={() => handleDelete(project)}
                  >
                    Delete
                  </button>
                </div>

                <p className="project-desc">{project.description || 'No description.'}</p>

                <div className="url-line">
                  <code>/mock/{project.publicKey}</code>
                </div>

                <div className="project-card-foot">
                  <span className="muted">
                    {project.endpointCount} {project.endpointCount === 1 ? 'endpoint' : 'endpoints'}
                  </span>
                  <Link to={`/projects/${project._id}/logs`} className="link-btn">
                    Request logs
                  </Link>
                </div>

                <Link to={`/projects/${project._id}`} className="btn btn-secondary btn-block">
                  Open project →
                </Link>
              </article>
            ))}
          </div>
        )}
      </main>

      {showCreate && (
        <Modal title="New project" onClose={() => setShowCreate(false)}>
          <form className="form" onSubmit={handleCreate}>
            {formError && <div className="alert alert-error" role="alert">{formError}</div>}

            <label className="field">
              <span>Project name</span>
              <input
                type="text"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="e.g. Demo Shop API"
                maxLength={80}
                autoFocus
                required
              />
            </label>

            <label className="field">
              <span>Description (optional)</span>
              <textarea
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                placeholder="What is this mock API for?"
                rows={3}
                maxLength={500}
              />
            </label>

            <div className="form-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setShowCreate(false)}
                disabled={saving}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Creating…' : 'Create project'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
