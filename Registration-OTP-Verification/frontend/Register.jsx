import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { isCouStudentEmail, isValidBdPhone } from '../../client/src/shared/validators.js';
import { registerAccount } from './otpApi.js';

const BOARDING_POINTS = [
  'Campus Gate',
  'Kotbari',
  'Kandirpar',
  'Tomsom Bridge',
  'Racecourse',
  'Shashongacha',
];

const SEAT_TYPES = ['Window', 'Aisle', 'Front', 'Any'];

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: '',
    studentId: '',
    department: '',
    username: '',
    email: '',
    phone: '',
    emergencyContact: '',
    defaultBoardingPoint: 'Kandirpar',
    preferredSeatType: 'Window',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function validateClient() {
    if (form.fullName.trim().length < 2) return 'Full name is required.';
    if (form.studentId.trim().length < 3) return 'Student or Staff ID is required.';
    if (!/^[a-zA-Z0-9._-]{3,30}$/.test(form.username.trim())) {
      return 'Username must be 3-30 characters (letters, numbers, ., _, -).';
    }
    if (!isCouStudentEmail(form.email)) {
      return 'Registration requires an official @stud.cou.ac.bd university email address.';
    }
    if (!isValidBdPhone(form.phone)) {
      return 'Phone must be a valid 11-digit BD mobile number (01XXXXXXXXX).';
    }
    if (form.emergencyContact.trim() && !isValidBdPhone(form.emergencyContact)) {
      return 'Emergency contact must be a valid 11-digit BD mobile number (01XXXXXXXXX).';
    }
    if (form.password.length < 6) {
      return 'Password must be at least 6 characters.';
    }
    if (form.password !== form.confirmPassword) {
      return 'Password and confirm password do not match.';
    }
    return '';
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    const clientError = validateClient();
    if (clientError) {
      setError(clientError);
      return;
    }

    setLoading(true);
    try {
      const res = await registerAccount({
        fullName: form.fullName.trim(),
        studentId: form.studentId.trim(),
        department: form.department.trim() || 'General',
        username: form.username.trim().toLowerCase(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        emergencyContact: form.emergencyContact.trim(),
        defaultBoardingPoint: form.defaultBoardingPoint,
        preferredSeatType: form.preferredSeatType,
        password: form.password,
      });

      navigate('/verify-otp', {
        replace: true,
        state: {
          email: res.data.user.email,
          otpMeta: res.data.otp,
          fromRegistration: true,
        },
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-layout single-center">
      <section className="auth-card register-card">
        <div className="card-eyebrow">Rider Account Registration</div>
        <h2>Create Your Rider Account</h2>
        <p className="muted">
          Only official <strong>@stud.cou.ac.bd</strong> email addresses can
          register as Riders. Checker and Admin accounts are issued by the Super
          Admin.
        </p>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-grid-two" noValidate>
          <div className="form-group">
            <label htmlFor="reg-fullName">Full Name</label>
            <input
              id="reg-fullName"
              value={form.fullName}
              onChange={(e) => updateField('fullName', e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="reg-studentId">Student / Staff ID</label>
            <input
              id="reg-studentId"
              value={form.studentId}
              onChange={(e) => updateField('studentId', e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="reg-department">Department / Office</label>
            <input
              id="reg-department"
              value={form.department}
              onChange={(e) => updateField('department', e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="reg-username">Username</label>
            <input
              id="reg-username"
              value={form.username}
              onChange={(e) => updateField('username', e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="form-group span-two">
            <label htmlFor="reg-email">University Email</label>
            <input
              id="reg-email"
              type="email"
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="reg-phone">Phone Number</label>
            <input
              id="reg-phone"
              type="tel"
              value={form.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="reg-emergency">Emergency Contact (Optional)</label>
            <input
              id="reg-emergency"
              type="tel"
              value={form.emergencyContact}
              onChange={(e) => updateField('emergencyContact', e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="reg-stop">Default Boarding Point</label>
            <select
              id="reg-stop"
              value={form.defaultBoardingPoint}
              onChange={(e) => updateField('defaultBoardingPoint', e.target.value)}
              disabled={loading}
            >
              {BOARDING_POINTS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="reg-seat">Preferred Seat Type</label>
            <select
              id="reg-seat"
              value={form.preferredSeatType}
              onChange={(e) => updateField('preferredSeatType', e.target.value)}
              disabled={loading}
            >
              {SEAT_TYPES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="reg-password">Password</label>
            <input
              id="reg-password"
              type="password"
              value={form.password}
              onChange={(e) => updateField('password', e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="reg-confirm">Confirm Password</label>
            <input
              id="reg-confirm"
              type="password"
              value={form.confirmPassword}
              onChange={(e) => updateField('confirmPassword', e.target.value)}
              disabled={loading}
            />
          </div>

          <button
            type="submit"
            className="btn-primary btn-lg span-two"
            disabled={loading}
          >
            {loading ? 'Creating Account...' : 'Create Account & Continue'}
          </button>
        </form>

        <div className="auth-footer-links center-link">
          <span>Already have an account?</span>
          <Link to="/login">Sign In</Link>
        </div>
      </section>
    </div>
  );
}
