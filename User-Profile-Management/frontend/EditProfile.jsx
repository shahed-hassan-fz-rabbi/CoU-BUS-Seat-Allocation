import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { saveStoredSession } from '../../client/src/shared/apiClient.js';
import { isValidBdPhone } from '../../client/src/shared/validators.js';
import { fetchMyProfile, updateMyProfile } from './userApi.js';

export default function EditProfile({ onUserUpdated }) {
  const [boardingPoints, setBoardingPoints] = useState([]);
  const [seatTypes, setSeatTypes] = useState([]);
  const [form, setForm] = useState({
    defaultBoardingPoint: '',
    preferredSeatType: '',
    phone: '',
    emergencyContact: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let mounted = true;
    fetchMyProfile()
      .then((data) => {
        if (!mounted) return;
        setBoardingPoints(data.meta.officialBoardingPoints || []);
        setSeatTypes(data.meta.seatPreferences || []);
        setForm({
          defaultBoardingPoint: data.user.profile.defaultBoardingPoint || '',
          preferredSeatType: data.user.profile.preferredSeatType || '',
          phone: data.user.profile.phone || '',
          emergencyContact: data.user.profile.emergencyContact || '',
        });
      })
      .catch((err) => {
        if (mounted) setError(err.message);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  function validateClient() {
    if (!form.defaultBoardingPoint) return 'Select a default boarding point.';
    if (!form.preferredSeatType) return 'Select a preferred seat type.';
    if (!isValidBdPhone(form.phone)) {
      return 'Contact phone must be an 11-digit Bangladesh mobile number (01XXXXXXXXX).';
    }
    if (form.emergencyContact.trim() && !isValidBdPhone(form.emergencyContact)) {
      return 'Emergency contact must be an 11-digit Bangladesh mobile number (01XXXXXXXXX).';
    }
    return '';
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSuccess('');

    const validationError = validateClient();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    try {
      const res = await updateMyProfile({
        defaultBoardingPoint: form.defaultBoardingPoint,
        preferredSeatType: form.preferredSeatType,
        phone: form.phone.trim(),
        emergencyContact: form.emergencyContact.trim(),
      });
      saveStoredSession({ user: res.user });
      if (onUserUpdated) onUserUpdated(res.user);
      setSuccess('Travel preferences and emergency contact saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="panel">Loading preference editor...</div>;

  return (
    <section className="panel narrow-panel">
      <div className="panel-header">
        <div>
          <div className="card-eyebrow">Rider Settings</div>
          <h1>Edit Travel Preferences</h1>
        </div>
        <Link to="/profile" className="btn-secondary">
          Back to Profile
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <form onSubmit={handleSubmit} className="form-stack">
        <div className="form-group">
          <label htmlFor="defaultBoardingPoint">Default Boarding Point</label>
          <select
            id="defaultBoardingPoint"
            value={form.defaultBoardingPoint}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, defaultBoardingPoint: e.target.value }))
            }
          >
            {boardingPoints.map((stop) => (
              <option key={stop} value={stop}>
                {stop}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="preferredSeatType">Preferred Seat Type</label>
          <select
            id="preferredSeatType"
            value={form.preferredSeatType}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, preferredSeatType: e.target.value }))
            }
          >
            {seatTypes.map((seat) => (
              <option key={seat} value={seat}>
                {seat}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="phone">Contact Phone</label>
          <input
            id="phone"
            type="tel"
            value={form.phone}
            onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
          />
        </div>

        <div className="form-group">
          <label htmlFor="emergencyContact">Emergency Contact Number (Optional)</label>
          <input
            id="emergencyContact"
            type="tel"
            value={form.emergencyContact}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, emergencyContact: e.target.value }))
            }
          />
        </div>

        <button type="submit" className="btn-primary btn-lg" disabled={saving}>
          {saving ? 'Saving Preferences...' : 'Save Changes'}
        </button>
      </form>
    </section>
  );
}
