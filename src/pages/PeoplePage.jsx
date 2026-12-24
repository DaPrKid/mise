import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Check, CircleAlert, Copy, Trash2, UserPlus, Users } from 'lucide-react';
import Modal from '../components/Modal.jsx';
import { api } from '../api.js';
import { copyText } from '../lib/format.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function joinedDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function PeoplePage() {
  const { data, notify } = useOutletContext();
  const isAdmin = data.user?.role === 'admin';
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'user' });
  const [addBusy, setAddBusy] = useState(false);
  const [addError, setAddError] = useState('');

  const [created, setCreated] = useState(null);
  const [copied, setCopied] = useState(false);

  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

  const loadPeople = async () => {
    try {
      const response = await api.listUsers();
      setPeople(response.users || []);
      setLoadError('');
    } catch (error) {
      setLoadError(error.message || 'Could not load the people on this server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) loadPeople();
    else setLoading(false);
  }, [isAdmin]);

  const submitNewPerson = async (event) => {
    event.preventDefault();
    if (addBusy) return;
    setAddError('');
    if (form.name.trim().length < 2) {
      setAddError('Enter the person’s name (at least 2 characters).');
      return;
    }
    if (!EMAIL_RE.test(form.email.trim())) {
      setAddError('Enter a valid email address.');
      return;
    }
    if (form.password.length < 8) {
      setAddError('Use a password with at least 8 characters.');
      return;
    }
    setAddBusy(true);
    try {
      const response = await api.createUser({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role
      });
      setCreated({ name: response.user.name, code: response.recoveryCode });
      setCopied(false);
      setForm({ name: '', email: '', password: '', role: 'user' });
      await loadPeople();
      notify(`${response.user.name} now has an account.`);
    } catch (error) {
      setAddError(error.message || 'Could not add this person.');
    } finally {
      setAddBusy(false);
    }
  };

  const confirmRemove = async () => {
    if (!removeTarget || removing) return;
    setRemoving(true);
    try {
      await api.deleteUser(removeTarget.id);
      setPeople((list) => list.filter((person) => person.id !== removeTarget.id));
      notify(`${removeTarget.name} was removed.`);
      setRemoveTarget(null);
    } catch (error) {
      notify(error.message || 'Could not remove this person.', 'error');
      setRemoveTarget(null);
    } finally {
      setRemoving(false);
    }
  };

  const copyCode = async () => {
    if (!created?.code) return;
    const ok = await copyText(created.code);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  if (!isAdmin) {
    return (
      <div className="page">
        <div className="empty-state tall">
          <span className="empty-icon"><Users size={30} /></span>
          <p className="eyebrow">Admin only</p>
          <h1>Only an admin can manage people.</h1>
          <p>Ask the admin of this server if you need a new account.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page people-page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Admin</p>
          <h1>People on this <em>server.</em></h1>
          <p className="lede">Add people and remove them. Each person gets a private kitchen with their own recipes and plans.</p>
        </div>
      </header>

      <div className="settings-grid">
        <section className="settings-card people-add-card">
          <div className="settings-card-head">
            <span className="settings-icon"><UserPlus size={19} aria-hidden="true" /></span>
            <div>
              <p className="eyebrow">Add a person</p>
              <h2>New account</h2>
            </div>
          </div>
          <form className="settings-form" onSubmit={submitNewPerson} noValidate>
            <label className="field">
              <span className="field-label">Name</span>
              <input
                className="input"
                value={form.name}
                onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                placeholder="e.g. Sam"
                autoComplete="off"
                maxLength={60}
              />
            </label>
            <label className="field">
              <span className="field-label">Email</span>
              <input
                className="input"
                type="email"
                value={form.email}
                onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))}
                placeholder="sam@example.com"
                autoComplete="off"
                maxLength={200}
              />
              <span className="field-hint">This is the login name for the account.</span>
            </label>
            <label className="field">
              <span className="field-label">Temporary password</span>
              <input
                className="input"
                type="text"
                value={form.password}
                onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
                placeholder="At least 8 characters"
                autoComplete="off"
                maxLength={200}
              />
              <span className="field-hint">Share this password with the person after you add them.</span>
            </label>
            <label className="field">
              <span className="field-label">Role</span>
              <select
                className="input select"
                value={form.role}
                onChange={(event) => setForm((prev) => ({ ...prev, role: event.target.value }))}
              >
                <option value="user">User — own kitchen only</option>
                <option value="admin">Admin — can add and remove people</option>
              </select>
            </label>
            {addError ? (
              <div className="form-error-banner" role="alert">
                <CircleAlert size={17} aria-hidden="true" />
                {addError}
              </div>
            ) : null}
            <button type="submit" className="btn btn-primary" disabled={addBusy}>
              <UserPlus size={16} aria-hidden="true" />
              {addBusy ? 'Adding…' : 'Add person'}
            </button>
          </form>
        </section>

        <section className="settings-card people-list-card">
          <div className="settings-card-head">
            <span className="settings-icon"><Users size={19} aria-hidden="true" /></span>
            <div>
              <p className="eyebrow">{people.length} {people.length === 1 ? 'account' : 'accounts'}</p>
              <h2>People</h2>
            </div>
          </div>
          {loading ? (
            <p className="settings-note">Loading people…</p>
          ) : loadError ? (
            <p className="form-error" role="alert">{loadError}</p>
          ) : people.length === 0 ? (
            <p className="settings-note">No accounts yet.</p>
          ) : (
            <ul className="people-list">
              {people.map((person) => {
                const initial = (person.name || '?').trim().charAt(0).toUpperCase() || '?';
                return (
                  <li key={person.id} className="person-row">
                    <span className="person-avatar" aria-hidden="true">{initial}</span>
                    <div className="person-info">
                      <strong>
                        {person.name}
                        {person.isSelf ? <span className="person-you"> (you)</span> : null}
                      </strong>
                      <span>{person.email}</span>
                    </div>
                    <span className={`person-role ${person.role === 'admin' ? 'is-admin' : ''}`}>
                      {person.role === 'admin' ? 'Admin' : 'User'}
                    </span>
                    {person.isSelf ? (
                      <span className="person-joined">{joinedDate(person.createdAt)}</span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm person-remove"
                        onClick={() => setRemoveTarget(person)}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                        Remove
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="settings-note subtle">
            Removing a person deletes their account, sessions and kitchen. This cannot be undone.
          </p>
        </section>
      </div>

      <Modal
        open={Boolean(created)}
        onClose={() => !addBusy && setCreated(null)}
        className="confirm-modal"
        label="Account created"
      >
        <span className="modal-icon"><Check size={21} aria-hidden="true" /></span>
        <h2>{created?.name} is ready.</h2>
        <p>Share the password with them. Give them this recovery code too. They need it if they forget the password.</p>
        <div className="recovery-code" aria-label="Recovery code">{created?.code}</div>
        <div className="modal-actions">
          <button type="button" className="btn btn-soft" onClick={copyCode}>
            {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy code'}
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setCreated(null)}>
            Done
          </button>
        </div>
      </Modal>

      <Modal
        open={Boolean(removeTarget)}
        onClose={() => !removing && setRemoveTarget(null)}
        className="confirm-modal"
        label="Remove person"
      >
        <span className="modal-icon danger"><Trash2 size={21} aria-hidden="true" /></span>
        <h2>Remove {removeTarget?.name}?</h2>
        <p>
          The account for {removeTarget?.email} will be deleted. Their recipes, cookbooks, meal plan and shopping list
          will be removed too. This cannot be undone.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setRemoveTarget(null)} disabled={removing}>
            Keep account
          </button>
          <button type="button" className="btn btn-danger" onClick={confirmRemove} disabled={removing}>
            {removing ? 'Removing…' : 'Remove person'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
