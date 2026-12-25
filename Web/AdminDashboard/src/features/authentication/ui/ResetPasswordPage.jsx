import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, KeyRound } from "lucide-react";
import authService from "../services/authService.js";
import StateNotice from "../../../shared/components/StateNotice.jsx";

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState(searchParams.get("token") || "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ type: "", text: "" });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setNotice({ type: "", text: "" });

    if (password !== confirmPassword) {
      setNotice({
        type: "error",
        text: "Password and Confirm Password do not match.",
      });
      return;
    }

    setBusy(true);
    try {
      const res = await authService.resetPassword({
        token: token.trim(),
        password,
        confirmPassword,
      });
      setNotice({
        type: "success",
        text: `Password updated for ${res?.email || "your account"}. You can now sign in cleanly.`,
      });
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setNotice({
        type: "error",
        text: err.message || "Unable to complete password reset.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-screen">
      <section className="auth-card" aria-labelledby="reset-pass-title">
        <div className="row" style={{ marginBottom: 14 }}>
          <img
            src="/shabadsetu-logo.png"
            alt="ShabadSetu"
            className="brand-logo-img"
          />
          <div>
            <h1 id="reset-pass-title" style={{ fontSize: 20 }}>
              Set Administrator Password
            </h1>
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
              One-Time Secure Account Setup / Reset
            </p>
          </div>
        </div>

        {notice.text ? (
          <div style={{ marginBottom: 14 }}>
            <StateNotice
              type={notice.type}
              message={notice.text}
              onDismiss={() => setNotice({ type: "", text: "" })}
            />
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="stack">
          <div className="field">
            <label htmlFor="reset-token">One-Time Reset Token</label>
            <input
              id="reset-token"
              name="token"
              className="input"
              required
              placeholder="Paste token from Super Admin"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              autoComplete="off"
            />
          </div>

          <div className="field">
            <label htmlFor="reset-new-password">New Password</label>
            <div className="password-input-wrap">
              <input
                id="reset-new-password"
                name="password"
                className="input"
                type={showPassword ? "text" : "password"}
                required
                minLength={10}
                placeholder="10+ characters with letters & numbers"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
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

          <div className="field">
            <label htmlFor="reset-confirm-password">Confirm Password</label>
            <input
              id="reset-confirm-password"
              name="confirmPassword"
              className="input"
              type={showPassword ? "text" : "password"}
              required
              minLength={10}
              placeholder="Re-enter new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={busy}
            style={{ width: "100%", paddingBlock: 11 }}
          >
            <KeyRound size={16} />
            <span>{busy ? "Updating Password..." : "Update Password"}</span>
          </button>
        </form>

        <div style={{ marginTop: 14, textAlign: "center" }}>
          <Link
            to="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 13,
              fontWeight: 600,
              color: "var(--forest)",
              textDecoration: "none",
            }}
          >
            <ArrowLeft size={14} />
            Back to Sign In
          </Link>
        </div>
      </section>
    </main>
  );
}

export default ResetPasswordPage;
