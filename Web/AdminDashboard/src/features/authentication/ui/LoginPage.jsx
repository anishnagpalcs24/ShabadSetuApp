import { useState } from "react";
import { ShieldCheck, Lock } from "lucide-react";
import useAuth from "../hooks/useAuth.js";
import StateNotice from "../../../shared/components/StateNotice.jsx";

export function LoginPage() {
  const { hasAdmin, statusError, login, bootstrap, refreshSession } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [bootstrapSecret, setBootstrapSecret] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const isBootstrapMode = !hasAdmin;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (isBootstrapMode) {
        await bootstrap({ name, email, password, bootstrapSecret });
      } else {
        await login({ email, password });
      }
    } catch (err) {
      setError(err.message || "Authentication failed. Please check credentials.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-screen">
      <section className="auth-card" aria-labelledby="admin-auth-title">
        <div className="row" style={{ marginBottom: 16 }}>
          <div className="sidebar-crest" aria-hidden="true">
            ੴ
          </div>
          <div>
            <h1 id="admin-auth-title" style={{ fontSize: 22 }}>
              ShabadSetu Admin
            </h1>
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
              Mobile Application Portal
            </p>
          </div>
        </div>

        <p
          style={{
            marginTop: 0,
            marginBottom: 18,
            fontSize: 13.5,
            lineHeight: 1.5,
            color: "var(--text-secondary)",
          }}
        >
          {isBootstrapMode
            ? "No administrator account exists yet. Initialize the first Super Admin account to secure this portal."
            : "Sign in with an authorized administrator account to manage Seva, notifications, app content and user support."}
        </p>

        {statusError ? (
          <div style={{ marginBottom: 14 }}>
            <StateNotice type="error" message={statusError} onRetry={refreshSession} />
          </div>
        ) : null}

        {error ? (
          <div style={{ marginBottom: 14 }}>
            <StateNotice type="error" message={error} onDismiss={() => setError("")} />
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="stack">
          {isBootstrapMode ? (
            <div className="field">
              <label htmlFor="admin-name">Full Name</label>
              <input
                id="admin-name"
                className="input"
                type="text"
                required
                placeholder="e.g., Anish Singh"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
              />
            </div>
          ) : null}

          <div className="field">
            <label htmlFor="admin-email">Administrator Email</label>
            <input
              id="admin-email"
              className="input"
              type="email"
              required
              placeholder="admin@shabadsetu.org"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </div>

          <div className="field">
            <label htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              className="input"
              type="password"
              required
              minLength={isBootstrapMode ? 10 : 6}
              placeholder={isBootstrapMode ? "Minimum 10 characters" : "Enter password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={isBootstrapMode ? "new-password" : "current-password"}
            />
          </div>

          {isBootstrapMode ? (
            <div className="field">
              <label htmlFor="bootstrap-secret">
                Bootstrap Secret (optional if configured on Backend)
              </label>
              <input
                id="bootstrap-secret"
                className="input"
                type="password"
                placeholder="ADMIN_BOOTSTRAP_SECRET if set"
                value={bootstrapSecret}
                onChange={(e) => setBootstrapSecret(e.target.value)}
              />
            </div>
          ) : null}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting}
            style={{ width: "100%", padding: "11px 16px", marginTop: 4 }}
          >
            {isBootstrapMode ? <ShieldCheck size={16} /> : <Lock size={16} />}
            <span>
              {submitting
                ? "Verifying..."
                : isBootstrapMode
                ? "Initialize Super Admin"
                : "Sign In"}
            </span>
          </button>
        </form>
      </section>
    </main>
  );
}

export default LoginPage;
