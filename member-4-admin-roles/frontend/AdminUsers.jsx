import { useCallback, useEffect, useState } from 'react';
import {
  createStaffAccount,
  listAdminUsers,
  listAuditLogs,
  suspendUserAccount,
  unsuspendUserAccount,
  updateUserRole,
} from './adminApi.js';

const INITIAL_CREATE_FORM = {
  fullName: '',
  studentId: '',
  department: 'Transport Office',
  username: '',
  email: '',
  phone: '',
  emergencyContact: '',
  role: 'Checker',
  password: '',
};

export default function AdminUsers({ user: currentUser }) {
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [allowedRoles, setAllowedRoles] = useState([
    'Rider',
    'Checker',
    'Transport Admin',
    'Super Admin',
  ]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [pendingRoleChange, setPendingRoleChange] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(INITIAL_CREATE_FORM);
  const [createError, setCreateError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const isSuperAdmin = currentUser?.role === 'Super Admin';

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [usersData, logsData] = await Promise.all([
        listAdminUsers({ search, role: roleFilter }),
        listAuditLogs(),
      ]);
      setUsers(usersData.users || []);
      if (usersData.allowedRoles) setAllowedRoles(usersData.allowedRoles);
      setLogs(logsData.logs || []);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function confirmRoleUpdate() {
    if (!pendingRoleChange) return;
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await updateUserRole(
        pendingRoleChange.user.id,
        pendingRoleChange.newRole
      );
      setFeedback({ type: 'success', text: res.message });
      setPendingRoleChange(null);
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
      setPendingRoleChange(null);
    } finally {
      setSaving(false);
    }
  }

  async function handleSuspendToggle(user) {
    setFeedback({ type: '', text: '' });
    try {
      const res = user.isSuspended
        ? await unsuspendUserAccount(user.id)
        : await suspendUserAccount(user.id, 'Suspended by Transport Admin');
      setFeedback({ type: 'success', text: res.message });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function handleCreateSubmit(event) {
    event.preventDefault();
    setCreateError('');
    setSaving(true);
    try {
      const res = await createStaffAccount({
        ...createForm,
        fullName: createForm.fullName.trim(),
        studentId: createForm.studentId.trim(),
        department: createForm.department.trim() || 'Transport Office',
        username: createForm.username.trim().toLowerCase(),
        email: createForm.email.trim().toLowerCase(),
        phone: createForm.phone.trim(),
        emergencyContact: createForm.emergencyContact.trim(),
      });
      setFeedback({
        type: 'success',
        text: `${res.message} Share username "${res.data.user.username}" / email "${res.data.user.email}" and the assigned password so they can sign in.`,
      });
      setCreateForm(INITIAL_CREATE_FORM);
      setCreateOpen(false);
      await loadData();
    } catch (err) {
      setCreateError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const activeCount = users.filter((u) => !u.isSuspended).length;
  const suspendedCount = users.filter((u) => u.isSuspended).length;
  const checkerCount = users.filter((u) => u.role === 'Checker').length;

  return (
    <div className="stack">
      <div className="stats-grid">
        <div className="stat-card">
          <span>Listed Accounts</span>
          <strong>{users.length}</strong>
        </div>
        <div className="stat-card">
          <span>Active Users</span>
          <strong>{activeCount}</strong>
        </div>
        <div className="stat-card">
          <span>Active Checkers</span>
          <strong>{checkerCount}</strong>
        </div>
        <div className="stat-card">
          <span>Suspended</span>
          <strong>{suspendedCount}</strong>
        </div>
      </div>

      <section className="panel">
        <div className="panel-header wrap-header">
          <div>
            <div className="card-eyebrow">Directory &amp; Governance</div>
            <h1>User, Role &amp; Access Management</h1>
            <p className="muted">
              Search accounts, update role assignments, or suspend accounts to revoke
              active sessions immediately.
            </p>
          </div>
          {isSuperAdmin && (
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                setCreateError('');
                setCreateOpen(true);
              }}
            >
              + Create Staff / Admin Account
            </button>
          )}
        </div>

        {feedback.text && (
          <div
            className={`alert ${
              feedback.type === 'error' ? 'alert-error' : 'alert-success'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="filter-bar">
          <input
            type="search"
            aria-label="Search users"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="All">All Roles</option>
            {allowedRoles.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <p className="muted">Loading users...</p>
        ) : users.length === 0 ? (
          <div className="empty-state">
            <p className="muted">No user accounts match your current filter.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name &amp; Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Change Role</th>
                  <th>Access Control</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <code>{user.studentId}</code>
                    </td>
                    <td>
                      <strong>{user.profile.fullName}</strong>
                      <div className="sub-cell">{user.email}</div>
                    </td>
                    <td>
                      <span className="badge">{user.role}</span>
                    </td>
                    <td>
                      <span
                        className={`status-pill ${
                          user.isSuspended ? 'status-cancelled' : 'status-confirmed'
                        }`}
                      >
                        {user.isSuspended ? 'Suspended' : 'Active'}
                      </span>
                    </td>
                    <td>
                      <select
                        aria-label={`Role for ${user.profile.fullName}`}
                        value={user.role}
                        onChange={(e) => {
                          const newRole = e.target.value;
                          if (newRole !== user.role) {
                            setPendingRoleChange({ user, newRole });
                          }
                        }}
                      >
                        {allowedRoles.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={user.isSuspended ? 'btn-secondary' : 'btn-danger-sm'}
                        onClick={() => handleSuspendToggle(user)}
                      >
                        {user.isSuspended ? 'Restore' : 'Suspend & Revoke'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="card-eyebrow">Security Trail</div>
        <h2>Recent Admin Audit Logs</h2>
        {logs.length === 0 ? (
          <p className="muted">No audit events recorded yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Action</th>
                  <th>Actor Role</th>
                  <th>Target User</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {logs.slice(0, 8).map((log) => (
                  <tr key={log._id || log.id}>
                    <td>{new Date(log.createdAt || log.timestamp).toLocaleString()}</td>
                    <td>
                      <code>{log.action}</code>
                    </td>
                    <td>{log.actorRole}</td>
                    <td>{String(log.targetUserId)}</td>
                    <td>
                      <code>{JSON.stringify(log.details)}</code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {pendingRoleChange && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="card-eyebrow">Privilege Confirmation</div>
            <h2>Confirm Role Assignment</h2>
            <p className="muted">
              Update <strong>{pendingRoleChange.user.profile.fullName}</strong> from{' '}
              <code>{pendingRoleChange.user.role}</code> to{' '}
              <code>{pendingRoleChange.newRole}</code>?
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setPendingRoleChange(null)}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={confirmRoleUpdate}
                disabled={saving}
              >
                {saving ? 'Updating...' : 'Confirm Update'}
              </button>
            </div>
          </div>
        </div>
      )}

      {createOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-wide">
            <div className="card-eyebrow">Super Admin Provisioning</div>
            <h2>Create Staff or Admin Account</h2>
            <p className="muted">
              Accounts created here are pre-verified so the user can sign in
              directly using the credentials you assign.
            </p>

            {createError && <div className="alert alert-error">{createError}</div>}

            <form onSubmit={handleCreateSubmit} className="form-grid-two">
              <div className="form-group">
                <label htmlFor="create-role">Role</label>
                <select
                  id="create-role"
                  value={createForm.role}
                  onChange={(e) =>
                    setCreateForm((prev) => ({ ...prev, role: e.target.value }))
                  }
                >
                  <option value="Checker">Checker</option>
                  <option value="Transport Admin">Transport Admin</option>
                  <option value="Super Admin">Super Admin</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="create-id">Staff / Employee ID</label>
                <input
                  id="create-id"
                  value={createForm.studentId}
                  onChange={(e) =>
                    setCreateForm((prev) => ({ ...prev, studentId: e.target.value }))
                  }
                />
              </div>

              <div className="form-group">
                <label htmlFor="create-name">Full Name</label>
                <input
                  id="create-name"
                  value={createForm.fullName}
                  onChange={(e) =>
                    setCreateForm((prev) => ({ ...prev, fullName: e.target.value }))
                  }
                />
              </div>

              <div className="form-group">
                <label htmlFor="create-dept">Department / Office</label>
                <input
                  id="create-dept"
                  value={createForm.department}
                  onChange={(e) =>
                    setCreateForm((prev) => ({ ...prev, department: e.target.value }))
                  }
                />
              </div>

              <div className="form-group">
                <label htmlFor="create-username">Username</label>
                <input
                  id="create-username"
                  value={createForm.username}
                  onChange={(e) =>
                    setCreateForm((prev) => ({ ...prev, username: e.target.value }))
                  }
                />
              </div>

              <div className="form-group">
                <label htmlFor="create-email">Email</label>
                <input
                  id="create-email"
                  type="email"
                  value={createForm.email}
                  onChange={(e) =>
                    setCreateForm((prev) => ({ ...prev, email: e.target.value }))
                  }
                />
              </div>

              <div className="form-group">
                <label htmlFor="create-phone">Phone Number</label>
                <input
                  id="create-phone"
                  type="tel"
                  value={createForm.phone}
                  onChange={(e) =>
                    setCreateForm((prev) => ({ ...prev, phone: e.target.value }))
                  }
                />
              </div>

              <div className="form-group">
                <label htmlFor="create-emergency">Emergency Contact</label>
                <input
                  id="create-emergency"
                  type="tel"
                  value={createForm.emergencyContact}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      emergencyContact: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="form-group span-two">
                <label htmlFor="create-password">Initial Password</label>
                <input
                  id="create-password"
                  type="password"
                  value={createForm.password}
                  onChange={(e) =>
                    setCreateForm((prev) => ({ ...prev, password: e.target.value }))
                  }
                />
              </div>

              <div className="modal-actions span-two">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setCreateOpen(false)}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
