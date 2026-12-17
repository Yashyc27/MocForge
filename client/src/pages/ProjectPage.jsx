import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import Modal from '../components/Modal.jsx';
import EndpointForm from '../components/EndpointForm.jsx';
import { api } from '../api';
import { statusClass } from '../utils';

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be blocked by the browser; the URL is still visible to copy by hand.
    }
  };

  return (
    <button type="button" className="btn btn-ghost" onClick={copy}>
      {copied ? 'Copied!' : 'Copy URL'}
    </button>
  );
}

export default function ProjectPage() {
  const { id } = useParams();
  const [project, setProject] = useState(null);
  const [endpoints, setEndpoints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([api.getProject(id), api.listEndpoints(id)])
      .then(([projectData, endpointData]) => {
        if (!active) return;
        setProject(projectData.project);
        setEndpoints(endpointData.endpoints);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const handleCreate = async (payload) => {
    const data = await api.createEndpoint(id, payload);
    setEndpoints((prev) => [...prev, data.endpoint]);
    setShowCreate(false);
  };

  const handleEdit = async (payload) => {
    const data = await api.updateEndpoint(editing._id, payload);
    setEndpoints((prev) => prev.map((item) => (item._id === data.endpoint._id ? data.endpoint : item)));
    setEditing(null);
  };

  const handleDelete = async (endpoint) => {
    const ok = window.confirm(`Delete ${endpoint.method} ${endpoint.path}?`);
    if (!ok) return;

    setError('');
    try {
      await api.deleteEndpoint(endpoint._id);
      setEndpoints((prev) => prev.filter((item) => item._id !== endpoint._id));
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) {
    return (
      <div className="app-shell">
        <Navbar />
        <div className="page-loader">Loading project…</div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="app-shell">
        <Navbar />
        <main className="container">
          <div className="empty-state">
            <h2>Could not open this project</h2>
            <p className="muted">{error || 'The project was not found.'}</p>
            <Link to="/" className="btn btn-primary">
              ← Back to projects
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const baseUrl = `${window.location.origin}/mock/${project.publicKey}`;
  const exampleEndpoint = endpoints[0];
  const exampleCurl = exampleEndpoint
    ? `curl ${exampleEndpoint.method === 'GET' ? '' : `-X ${exampleEndpoint.method} `}${baseUrl}${exampleEndpoint.path}`
    : `curl ${baseUrl}/users`;

  return (
    <div className="app-shell">
      <Navbar />

      <main className="container">
        <Link to="/" className="back-link">
          ← Projects
        </Link>

        <div className="page-head">
          <div>
            <h1>{project.name}</h1>
            {project.description && <p className="muted">{project.description}</p>}
          </div>
          <div className="page-head-actions">
            <Link to={`/projects/${project._id}/logs`} className="btn btn-ghost">
              Request logs
            </Link>
            <button type="button" className="btn btn-primary" onClick={() => setShowCreate(true)}>
              + New endpoint
            </button>
          </div>
        </div>

        {error && <div className="alert alert-error" role="alert">{error}</div>}

        <section className="panel">
          <h2 className="panel-title">Public base URL</h2>
          <p className="muted small">
            Anyone can call this URL without logging in. Add an endpoint path to the end.
          </p>
          <div className="url-row">
            <code className="url-box">{baseUrl}</code>
            <CopyButton text={baseUrl} />
          </div>
          <div className="curl-box">
            <span className="muted small">Try it with curl:</span>
            <code>{exampleCurl}</code>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2 className="panel-title">
              Endpoints <span className="count-pill">{endpoints.length}</span>
            </h2>
          </div>

          {endpoints.length === 0 ? (
            <div className="empty-inline">
              <p className="muted">No endpoints yet. Add one to make your mock API respond.</p>
              <button type="button" className="btn btn-primary" onClick={() => setShowCreate(true)}>
                + New endpoint
              </button>
            </div>
          ) : (
            <ul className="endpoint-list">
              {endpoints.map((endpoint) => (
                <li key={endpoint._id} className="endpoint-item">
                  <div className="endpoint-main">
                    <div className="endpoint-line">
                      <span className={`method method-${endpoint.method.toLowerCase()}`}>
                        {endpoint.method}
                      </span>
                      <code className="endpoint-path">{endpoint.path}</code>
                      <span className={`status-code ${statusClass(endpoint.statusCode)}`}>
                        {endpoint.statusCode}
                      </span>
                    </div>
                    <pre className="response-preview">{JSON.stringify(endpoint.responseBody)}</pre>
                  </div>
                  <div className="endpoint-actions">
                    <button
                      type="button"
                      className="link-btn"
                      onClick={() => setEditing(endpoint)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="link-btn danger-text"
                      onClick={() => handleDelete(endpoint)}
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      {showCreate && (
        <Modal title="New endpoint" onClose={() => setShowCreate(false)} wide>
          <EndpointForm
            onSubmit={handleCreate}
            onCancel={() => setShowCreate(false)}
            submitLabel="Create endpoint"
          />
        </Modal>
      )}

      {editing && (
        <Modal title="Edit endpoint" onClose={() => setEditing(null)} wide>
          <EndpointForm
            initial={editing}
            onSubmit={handleEdit}
            onCancel={() => setEditing(null)}
            submitLabel="Save changes"
          />
        </Modal>
      )}
    </div>
  );
}
