import { useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import useAuth from "../hooks/useAuth.js";
import StateNotice from "../../../shared/components/StateNotice.jsx";

export function LoginPage() {
  const { hasAdmin, statusError, login, bootstrap, refreshSession } = useAuth();
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [bootstrapSecret, setBootstrapSecret] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const isBootstrapMode = !hasAdmin;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (isBootstrapMode && password !== confirmPassword) {
      setError("Password and Confirm Password do not match.");
      return;
    }

    setSubmitting(true);
    try {
      if (isBootstrapMode) {
        await bootstrap({
          username,
          name,
          email: identifier,
          password,
          confirmPassword,
          bootstrapSecret,
        });
      } else {
        await login({ identifier, password });
      }
    } catch (err) {
      setError(
        err.message || "Authentication failed. Please check your credentials."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-screen">
      <section className="auth-card" aria-labelledby="admin-auth-title">
        <div className="row" style={{ marginBottom: 16 }}>
          <img
            src="/shabadsetu-logo.png"
            alt="ShabadSetu"
            className="brand-logo-img"
          />
          <div>
            <h1 id="admin-auth-title" style={{ fontSize: 21 }}>
              ShabadSetu Admin
            </h1>
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
              Mobile Control & Operations Portal
            </p>
          </div>
        </div>

        <p
          style={{
            marginTop: 0,
            marginBottom: 18,
            fontSize: 13.5,
            lineHeight: 1.55,
            color: "var(--text-secondary)",
          }}
        >
          {isBootstrapMode
            ? "No administrator account exists yet. Initialize the primary Super Admin account using your deployment bootstrap secret."
            : "Sign in with your administrator username or email to access your authorized ShabadSetu modules."}
        </p>

        {statusError ? (
          <div style={{ marginBottom: 14 }}>
            <StateNotice
              type="error"
              message={statusError}
              onRetry={refreshSession}
            />
          </div>
        ) : null}

        {error ? (
          <div style={{ marginBottom: 14 }}>
            <StateNotice
              type="error"
              message={error}
              onDismiss={() => setError("")}
            />
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="stack">
          {isBootstrapMode ? (
            <>
              <div className="field">
                <label htmlFor="admin-username">Username</label>
                <input
                  id="admin-username"
                  name="username"
                  className="input"
                  type="text"
                  required
                  minLength={3}
                  maxLength={40}
                  pattern="[a-zA-Z0-9][a-zA-Z0-9._-]{2,39}"
                  placeholder="e.g., superadmin"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                />
              </div>

              <div className="field">
                <label htmlFor="admin-name">Full Name</label>
                <input
                  id="admin-name"
                  name="name"
                  className="input"
                  type="text"
                  required
                  placeholder="e.g., Anish Singh"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                />
              </div>
            </>
          ) : null}

          <div className="field">
            <label htmlFor="admin-identifier">
              {isBootstrapMode
                ? "Administrator Email"
                : "Username or Email"}
            </label>
            <input
              id="admin-identifier"
              name="identifier"
              className="input"
              type={isBootstrapMode ? "email" : "text"}
              required
              placeholder={
                isBootstrapMode
                  ? "admin@shabadsetu.org"
                  : "Enter username or email"
              }
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              autoComplete="username"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
            />
          </div>

          <div className="field">
            <label htmlFor="admin-password">Password</label>
            <div className="password-input-wrap">
              <input
                id="admin-password"
                name="password"
                className="input"
                type={showPassword ? "text" : "password"}
                required
                minLength={isBootstrapMode ? 10 : 6}
                placeholder={
                  isBootstrapMode
                    ? "10+ characters with letters & numbers"
                    : "Enter password"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={
                  isBootstrapMode ? "new-password" : "current-password"
                }
              />
              <button
                type="button"
                className="password-toggle-btn"
                aria-pressed={showPassword}
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {isBootstrapMode ? (
            <>
              <div className="field">
                <label htmlFor="admin-confirm-password">Confirm Password</label>
                <input
                  id="admin-confirm-password"
                  name="confirmPassword"
                  className="input"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={10}
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </div>

              <div className="field">
                <label htmlFor="bootstrap-secret">Bootstrap Secret</label>
                <input
                  id="bootstrap-secret"
                  name="bootstrapSecret"
                  className="input"
                  type="password"
                  placeholder="Required ADMIN_BOOTSTRAP_SECRET"
                  value={bootstrapSecret}
                  onChange={(e) => setBootstrapSecret(e.target.value)}
                  autoComplete="off"
                />
                <span className="field-hint">
                  Required in production environments before creating the initial Super Admin.
                </span>
              </div>
            </>
          ) : null}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting}
            style={{ width: "100%", paddingBlock: 11 }}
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

        {!isBootstrapMode ? (
          <div
            style={{
              marginTop: 14,
              paddingTop: 12,
              borderTop: "1px solid var(--border)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: 12.5,
              color: "var(--text-muted)",
            }}
          >
            <span>Have a one-time setup or reset link?</span>
            <Link
              to="/reset-password"
              style={{ color: "var(--forest)", fontWeight: 600, textDecoration: "none" }}
            >
              Reset Password
            </Link>
          </div>
        ) : null}
      </section>
    </main>
  );
}

export default LoginPage;
