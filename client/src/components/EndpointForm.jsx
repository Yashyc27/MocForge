import { useState } from 'react';
import { formatJson } from '../utils';

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

// Shared form for creating and editing a mock endpoint.
// onSubmit receives a payload and may throw an error with a message.
export default function EndpointForm({ initial, onSubmit, onCancel, submitLabel }) {
  const [method, setMethod] = useState(initial?.method || 'GET');
  const [path, setPath] = useState(initial?.path || '/');
  const [statusCode, setStatusCode] = useState(String(initial?.statusCode ?? 200));
  const [bodyText, setBodyText] = useState(
    initial ? formatJson(initial.responseBody) : '{\n  "message": "ok"\n}'
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!path.trim().startsWith('/')) {
      setError('Path must start with /');
      return;
    }
    if (/\s/.test(path.trim())) {
      setError('Path must not contain spaces');
      return;
    }

    const code = Number(statusCode);
    if (!Number.isInteger(code) || code < 100 || code > 599) {
      setError('Status code must be a whole number between 100 and 599');
      return;
    }

    let responseBody = {};
    if (bodyText.trim() !== '') {
      try {
        responseBody = JSON.parse(bodyText);
      } catch {
        setError('Response body must be valid JSON');
        return;
      }
    }

    setSaving(true);
    try {
      await onSubmit({
        method,
        path: path.trim(),
        statusCode: code,
        responseBody,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="form" onSubmit={handleSubmit}>
      {error && <div className="alert alert-error" role="alert">{error}</div>}

      <div className="field-row">
        <label className="field field-narrow">
          <span>Method</span>
          <select value={method} onChange={(event) => setMethod(event.target.value)}>
            {METHODS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Path</span>
          <input
            type="text"
            value={path}
            onChange={(event) => setPath(event.target.value)}
            placeholder="/users"
            maxLength={200}
            autoFocus
            required
          />
        </label>
      </div>

      <label className="field field-narrow">
        <span>Status code</span>
        <input
          type="number"
          value={statusCode}
          onChange={(event) => setStatusCode(event.target.value)}
          min={100}
          max={599}
          required
        />
      </label>

      <label className="field">
        <span>Response body (JSON)</span>
        <textarea
          className="code-input"
          value={bodyText}
          onChange={(event) => setBodyText(event.target.value)}
          rows={9}
          spellCheck={false}
        />
      </label>

      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
