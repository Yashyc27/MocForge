// Shared frame for the login and register pages: dark product panel + white form card.
export default function AuthShell({ children }) {
  return (
    <div className="auth-page">
      <div className="auth-shell">
        <aside className="auth-aside">
          <div className="auth-brand">
            <span className="brand-mark">MF</span>
            <span>MockForge</span>
          </div>
          <p className="auth-pitch">Mock APIs your frontend can call right away.</p>
          <pre className="auth-sample" aria-hidden="true">
{`$ curl -X POST localhost:5000/mock/demokey/orders

201 Created
{ "id": 9001, "status": "created", "total": 123.5 }`}
          </pre>
        </aside>
        <div className="auth-card">{children}</div>
      </div>
    </div>
  );
}
