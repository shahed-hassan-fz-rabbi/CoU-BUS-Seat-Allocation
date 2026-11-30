import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { sendOtp, verifyOtp } from './otpApi.js';

export default function VerifyOTP() {
  const location = useLocation();
  const navigate = useNavigate();
  const registrationEmail = location.state?.email || '';
  const initialMeta = location.state?.otpMeta || null;

  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [cooldown, setCooldown] = useState(initialMeta?.resendCooldownSeconds || 0);
  const [expiry, setExpiry] = useState(initialMeta?.expiresInSeconds || 300);
  const [loadingSend, setLoadingSend] = useState(false);
  const [loadingVerify, setLoadingVerify] = useState(false);
  const [statusMessage, setStatusMessage] = useState(
    registrationEmail
      ? initialMeta?.deliveryProvider === 'smtp-unconfigured'
        ? `Account saved for ${registrationEmail}. Configure SMTP_HOST, SMTP_USER, and SMTP_PASS in server/.env to deliver OTP emails.`
        : `A 6-digit verification code has been sent to ${registrationEmail}.`
      : ''
  );
  const [errorMessage, setErrorMessage] = useState('');
  const inputsRef = useRef([]);

  useEffect(() => {
    if (!registrationEmail) return undefined;
    if (cooldown <= 0 && expiry <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      setExpiry((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [registrationEmail, cooldown, expiry]);

  // Verification is only part of the registration/onboarding flow
  if (!registrationEmail) {
    return <Navigate to="/register" replace />;
  }

  function formatTimer(sec) {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  async function handleResendOtp() {
    setErrorMessage('');
    setStatusMessage('');
    setLoadingSend(true);
    try {
      const res = await sendOtp(registrationEmail);
      setStatusMessage(res.message);
      setCooldown(res.data?.resendCooldownSeconds || 60);
      setExpiry(res.data?.expiresInSeconds || 300);
      setDigits(['', '', '', '', '', '']);
    } catch (err) {
      setErrorMessage(err.message);
      if (err.data?.retryAfterSeconds) {
        setCooldown(err.data.retryAfterSeconds);
      }
    } finally {
      setLoadingSend(false);
    }
  }

  function handleDigitChange(index, value) {
    const clean = value.replace(/\D/g, '');
    if (!clean) {
      setDigits((prev) => prev.map((d, i) => (i === index ? '' : d)));
      return;
    }

    if (clean.length > 1) {
      const next = clean.slice(0, 6).split('');
      setDigits((prev) => prev.map((_, i) => next[i] || ''));
      const focusIdx = Math.min(clean.length, 5);
      inputsRef.current[focusIdx]?.focus();
      return;
    }

    setDigits((prev) => prev.map((d, i) => (i === index ? clean : d)));
    if (index < 5) {
      inputsRef.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index, event) {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    } else if (event.key === 'ArrowLeft' && index > 0) {
      inputsRef.current[index - 1]?.focus();
    } else if (event.key === 'ArrowRight' && index < 5) {
      inputsRef.current[index + 1]?.focus();
    }
  }

  function handlePaste(event) {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    event.preventDefault();
    const chars = pasted.split('');
    setDigits((prev) => prev.map((_, i) => chars[i] || ''));
    const focusIdx = Math.min(chars.length, 5);
    inputsRef.current[focusIdx]?.focus();
  }

  async function handleVerify(event) {
    event.preventDefault();
    setErrorMessage('');
    setStatusMessage('');

    const otpCode = digits.join('');
    if (!/^\d{6}$/.test(otpCode)) {
      setErrorMessage('Enter all 6 numeric digits of your verification code.');
      return;
    }

    setLoadingVerify(true);
    try {
      const res = await verifyOtp({ email: registrationEmail, otp: otpCode });
      setStatusMessage(res.message);
      setTimeout(() => {
        navigate('/login', { replace: true });
      }, 900);
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoadingVerify(false);
    }
  }

  const otpJoined = digits.join('');

  return (
    <div className="auth-layout single-center">
      <div className="auth-card wide-card">
        <div className="card-eyebrow">Account Activation</div>
        <h2>Verify Your Email</h2>
        <p className="muted">
          Confirming registration for <strong>{registrationEmail}</strong>
        </p>

        {errorMessage && (
          <div className="alert alert-error" role="alert">
            {errorMessage}
          </div>
        )}
        {statusMessage && (
          <div className="alert alert-success" role="status">
            {statusMessage}
          </div>
        )}

        <form onSubmit={handleVerify} className="otp-verify-block">
          <div className="timer-row">
            <span>Verification Code</span>
            <span className={expiry === 0 ? 'expired-text' : 'timer-text'}>
              {expiry > 0 ? `Expires in ${formatTimer(expiry)}` : 'Expired'}
            </span>
          </div>

          <div className="otp-boxes" onPaste={handlePaste}>
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(el) => {
                  inputsRef.current[index] = el;
                }}
                type="text"
                inputMode="numeric"
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                maxLength={1}
                size={1}
                autoFocus={index === 0}
                aria-label={`OTP digit ${index + 1}`}
                value={digit}
                onFocus={(e) => e.target.select()}
                onChange={(e) => handleDigitChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                disabled={loadingVerify}
                className="otp-box"
              />
            ))}
          </div>

          <button
            type="submit"
            className="btn-primary btn-lg"
            disabled={loadingVerify || otpJoined.length !== 6}
          >
            {loadingVerify ? 'Verifying...' : 'Verify & Activate Account'}
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={handleResendOtp}
            disabled={loadingSend || cooldown > 0}
          >
            {loadingSend
              ? 'Sending new code...'
              : cooldown > 0
                ? `Resend Code in ${cooldown}s`
                : 'Resend Verification Code'}
          </button>
        </form>

        <div className="auth-footer-links center-link">
          <span>Wrong email address?</span>
          <Link to="/register">Back to Registration</Link>
        </div>
      </div>
    </div>
  );
}
