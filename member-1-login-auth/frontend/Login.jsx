import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { saveStoredSession } from '../../client/src/shared/apiClient.js';
import { loginWithTracker } from './authApi.js';

export default function Login({ onLoginSuccess }) {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [otpRedirectEmail, setOtpRedirectEmail] = useState('');
  const [loading, setLoading] = useState(false);

  function validate() {
    const errors = {};
    if (!identifier.trim()) {
      errors.identifier = 'Enter your university email, username, or student ID.';
    }
    if (!password) {
      errors.password = 'Password is required.';
    } else if (password.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError('');
    setOtpRedirectEmail('');
    if (!validate()) return;

    setLoading(true);
    try {
      const result = await loginWithTracker({
        identifier: identifier.trim(),
        password,
      });
      saveStoredSession({ token: result.token, user: result.user });
      if (onLoginSuccess) onLoginSuccess(result);
      navigate(result.redirectTo || '/profile', { replace: true });
    } catch (err) {
      setServerError(err.message);
      if (err.code === 'OTP_VERIFICATION_REQUIRED' && err.data?.email) {
        setOtpRedirectEmail(err.data.email);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-layout">
      <section className="auth-hero">
        <div className="brand brand-light">
          <div className="brand-mark">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 16V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10" />
              <path d="M2 16h20v2a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-2Z" />
              <circle cx="7" cy="20" r="1.5" />
              <circle cx="17" cy="20" r="1.5" />
            </svg>
          </div>
          <div>
            <strong>Comilla University</strong>
            <span>Bus Seat Allocation Portal</span>
          </div>
        </div>

        <div className="hero-copy">
          <h1>Campus Bus Transit &amp; Seat Reservation</h1>
          <p>
            Sign in with your Comilla University Bus Tracker account to manage
            daily boarding preferences, monitor seat bookings, and coordinate
            verified campus travel.
          </p>
        </div>

        <div className="hero-feature-grid">
          <div className="hero-feature">
            <strong>Unified University Access</strong>
            <span>Single account across Bus Tracker and Seat Allocation.</span>
          </div>
          <div className="hero-feature">
            <strong>Live Trip Verification</strong>
            <span>Role-secured boarding checks and schedule management.</span>
          </div>
          <div className="hero-feature">
            <strong>Rider Trust Standing</strong>
            <span>Transparent booking history and penalty protection.</span>
          </div>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <div className="card-eyebrow">University Transport Portal</div>
          <h2>Sign In</h2>
          <p className="muted">Access your account using your university credentials.</p>

          {serverError && (
            <div className="alert alert-error" role="alert">
              <div>{serverError}</div>
              {otpRedirectEmail && (
                <Link
                  to="/verify-otp"
                  state={{ email: otpRedirectEmail, fromRegistration: true }}
                  className="inline-link"
                >
                  Complete verification for {otpRedirectEmail} &rarr;
                </Link>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="form-stack">
            <div className="form-group">
              <label htmlFor="identifier">Email, Username, or Student ID</label>
              <input
                id="identifier"
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                disabled={loading}
              />
              {fieldErrors.identifier && (
                <span className="field-error">{fieldErrors.identifier}</span>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="password">Password</label>
              <div className="input-row">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                />
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowPassword((prev) => !prev)}
                  disabled={loading}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              {fieldErrors.password && (
                <span className="field-error">{fieldErrors.password}</span>
              )}
            </div>

            <button type="submit" className="btn-primary btn-lg" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="auth-footer-links center-link">
            <span>New to the portal?</span>
            <Link to="/register">Create New Account</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
