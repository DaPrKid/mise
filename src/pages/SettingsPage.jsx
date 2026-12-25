import { useEffect, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  Check,
  CircleAlert,
  Copy,
  Download,
  Globe,
  KeyRound,
  Laptop,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Mail,
  RefreshCw,
  Ruler,
  ShieldCheck,
  Smartphone,
  Upload,
  User,
  Users
} from 'lucide-react';
import Modal from '../components/Modal.jsx';
import StoreSettingsCard from '../components/StoreSettingsCard.jsx';
import { api } from '../api.js';
import { copyText } from '../lib/format.js';
import { dateKey, formatCookedDate } from '../lib/dates.js';

function groupSecret(secret) {
  return String(secret || '').replace(/\s+/g, '').match(/.{1,4}/g)?.join(' ') || '';
}

function describeDevice(ua = '') {
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua)
      ? 'Chrome'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'Browser';
  const os = /iPhone|iPad/.test(ua)
    ? 'iOS'
    : /Android/.test(ua)
      ? 'Android'
      : /Windows/.test(ua)
        ? 'Windows'
        : /Mac OS X/.test(ua)
          ? 'macOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : '';
  return os ? `${browser} on ${os}` : browser;
}

function sessionTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function CodeBlock({ codes, label = 'Recovery codes' }) {
  return (
    <div className="code-grid" aria-label={label}>
      {codes.map((code) => (
        <span key={code}>{code}</span>
      ))}
    </div>
  );
}

export default function SettingsPage() {
  const { data, refresh, notify, onLogout } = useOutletContext();
  const user = data.user;
  const units = data.settings?.units === 'metric' ? 'metric' : 'original';
  const reader = ['auto', 'off', 'custom'].includes(data.settings?.reader) ? data.settings.reader : 'auto';
  const readerUrl = data.settings?.readerUrl || '';
  const [unitsBusy, setUnitsBusy] = useState(false);
  const [readerBusy, setReaderBusy] = useState(false);
  const [readerDraft, setReaderDraft] = useState(readerUrl);
  const [readerError, setReaderError] = useState('');
  const [exportBusy, setExportBusy] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const [importError, setImportError] = useState('');
  const [pendingBackup, setPendingBackup] = useState(null);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const fileRef = useRef(null);

  // Recovery code
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryPassword, setRecoveryPassword] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [recoveryError, setRecoveryError] = useState('');
  const [recoveryCopied, setRecoveryCopied] = useState(false);

  // Email change
  const [emailOpen, setEmailOpen] = useState(false);
  const [emailForm, setEmailForm] = useState({ email: '', confirm: '', password: '' });
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailError, setEmailError] = useState('');

  // Two-factor sign-in
  const [twoFactorStage, setTwoFactorStage] = useState('idle'); // idle | setup | backup
  const [twoFactorData, setTwoFactorData] = useState(null);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [twoFactorBusy, setTwoFactorBusy] = useState(false);
  const [twoFactorError, setTwoFactorError] = useState('');
  const [backupCodes, setBackupCodes] = useState([]);
  const [backupCopied, setBackupCopied] = useState(false);
  const [disableForm, setDisableForm] = useState({ password: '', code: '' });

  // Sessions
  const [sessions, setSessions] = useState([]);
  const [sessionsBusy, setSessionsBusy] = useState(null);
  const [sessionsLoading, setSessionsLoading] = useState(true);

  // Cookbook source health (admin)
  const [healthBusy, setHealthBusy] = useState(false);
  const [health, setHealth] = useState(null);
  const [healthError, setHealthError] = useState('');

  // Install
  const [installEvent, setInstallEvent] = useState(null);
  const [installed, setInstalled] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(display-mode: standalone)')?.matches || window.navigator.standalone === true;
  });

  const runCookbookHealth = async () => {
    if (healthBusy) return;
    setHealthBusy(true);
    setHealthError('');
    try {
      const response = await api.publishedHealth();
      setHealth(response);
      notify(
        response.failed
          ? `Checked ${response.total} cookbook sources. ${response.failed} had a problem.`
          : `All ${response.total} cookbook sources answered.`
      );
    } catch (error) {
      setHealthError(error.message || 'Could not check the cookbook sources just now.');
    } finally {
      setHealthBusy(false);
    }
  };

  const initial = (user?.name || 'M').trim().charAt(0).toUpperCase() || 'M';
  const twoFactorOn = Boolean(user?.twoFactorEnabled);

  const loadSessions = async () => {
    try {
      const response = await api.getSessions();
      setSessions(response.sessions || []);
    } catch {
      // The session list is extra information; leave it empty if it cannot load.
    } finally {
      setSessionsLoading(false);
    }
  };

  useEffect(() => {
    loadSessions();
    const onPrompt = (event) => {
      event.preventDefault();
      setInstallEvent(event);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const changeUnits = async (next) => {
    if (next === units || unitsBusy) return;
    setUnitsBusy(true);
    try {
      await api.updateSettings({ units: next });
      await refresh();
      notify(next === 'metric' ? 'Ingredients will show in metric units.' : 'Ingredients will show in their original units.');
    } catch (error) {
      notify(error.message || 'Could not save your unit choice.', 'error');
    } finally {
      setUnitsBusy(false);
    }
  };

  const changeReader = async (next, url = '') => {
    if (readerBusy) return;
    if (next === reader && next !== 'custom') return;
    setReaderBusy(true);
    setReaderError('');
    try {
      await api.updateSettings({ reader: next, readerUrl: url });
      await refresh();
      notify(
        next === 'off'
          ? 'Blocked sites will use archived copies only. The plain-text reader is off.'
          : next === 'custom'
            ? 'Your own reader is saved for blocked sites.'
            : 'Blocked sites will use the plain-text reader again.'
      );
    } catch (error) {
      setReaderError(error.message || 'Could not save your reader choice.');
    } finally {
      setReaderBusy(false);
    }
  };

  const handleExport = async () => {
    if (exportBusy) return;
    setExportBusy(true);
    try {
      const backup = await api.getBackup();
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `mise-kitchen-backup-${dateKey()}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      notify('Backup downloaded. Keep the file somewhere safe.');
    } catch (error) {
      notify(error.message || 'Could not create your backup.', 'error');
    } finally {
      setExportBusy(false);
    }
  };

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImportError('');
    try {
      if (file.size > 24 * 1024 * 1024) throw new Error('That backup file is too large.');
      const text = await file.text();
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error('That file is not valid JSON. Choose a mise backup file.');
      }
      if (parsed?.app !== 'mise' || !parsed?.kitchen || !Array.isArray(parsed.kitchen.recipes)) {
        throw new Error('That file is not a mise backup. Choose a backup file made by mise.');
      }
      setPendingBackup({ backup: parsed, name: file.name });
    } catch (error) {
      setImportError(error.message || 'Could not read that backup file.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const confirmRestore = async () => {
    if (!pendingBackup || importBusy) return;
    setImportBusy(true);
    setImportError('');
    try {
      await api.restoreBackup(pendingBackup.backup);
      await refresh();
      notify('Your kitchen was restored from the backup.');
      setPendingBackup(null);
    } catch (error) {
      setImportError(error.message || 'Could not restore that backup.');
      setPendingBackup(null);
    } finally {
      setImportBusy(false);
    }
  };

  const handleLogout = async () => {
    if (logoutBusy) return;
    setLogoutBusy(true);
    await onLogout();
  };

  /* ------------------------------ Recovery code --------------------------- */

  const openRecovery = () => {
    setRecoveryOpen(true);
    setRecoveryPassword('');
    setRecoveryCode('');
    setRecoveryError('');
    setRecoveryCopied(false);
  };

  const submitRecovery = async (event) => {
    event.preventDefault();
    if (recoveryBusy) return;
    if (!recoveryPassword) {
      setRecoveryError('Enter your password to make a new recovery code.');
      return;
    }
    setRecoveryBusy(true);
    setRecoveryError('');
    try {
      const response = await api.getRecoveryCode(recoveryPassword);
      setRecoveryCode(response.recoveryCode);
      setRecoveryPassword('');
    } catch (error) {
      setRecoveryError(error.message || 'Could not make a new recovery code.');
    } finally {
      setRecoveryBusy(false);
    }
  };

  const copyRecovery = async () => {
    const ok = await copyText(recoveryCode);
    if (ok) {
      setRecoveryCopied(true);
      notify('Recovery code copied.');
      window.setTimeout(() => setRecoveryCopied(false), 2200);
    } else {
      notify('Could not copy the code. Select it and copy it by hand.', 'error');
    }
  };

  /* --------------------------------- Email -------------------------------- */

  const openEmail = () => {
    setEmailForm({ email: '', confirm: '', password: '' });
    setEmailError('');
    setEmailOpen(true);
  };

  const submitEmail = async (event) => {
    event.preventDefault();
    if (emailBusy) return;
    if (!emailForm.email.trim()) {
      setEmailError('Enter your new email address.');
      return;
    }
    if (emailForm.email.trim().toLowerCase() !== emailForm.confirm.trim().toLowerCase()) {
      setEmailError('The two email addresses do not match.');
      return;
    }
    if (!emailForm.password) {
      setEmailError('Enter your password to confirm this change.');
      return;
    }
    setEmailBusy(true);
    setEmailError('');
    try {
      await api.changeEmail({ email: emailForm.email.trim(), password: emailForm.password });
      await refresh();
      setEmailOpen(false);
      notify('Your email address was updated.');
    } catch (error) {
      setEmailError(error.message || 'Could not change your email.');
    } finally {
      setEmailBusy(false);
    }
  };

  /* ------------------------------- Two-factor ----------------------------- */

  const startTwoFactor = async () => {
    if (twoFactorBusy) return;
    setTwoFactorBusy(true);
    setTwoFactorError('');
    try {
      const response = await api.setupTwoFactor();
      setTwoFactorData(response);
      setTwoFactorCode('');
      setTwoFactorStage('setup');
    } catch (error) {
      notify(error.message || 'Could not start two-factor setup.', 'error');
    } finally {
      setTwoFactorBusy(false);
    }
  };

  const enableTwoFactor = async (event) => {
    event.preventDefault();
    if (twoFactorBusy) return;
    if (twoFactorCode.replace(/\D/g, '').length !== 6) {
      setTwoFactorError('Enter the 6-digit code from your authenticator app.');
      return;
    }
    setTwoFactorBusy(true);
    setTwoFactorError('');
    try {
      const response = await api.enableTwoFactor(twoFactorCode.trim());
      setBackupCodes(response.backupCodes || []);
      setBackupCopied(false);
      setTwoFactorStage('backup');
      await refresh();
      notify('Two-step sign-in is on.');
    } catch (error) {
      setTwoFactorError(error.message || 'Could not turn on two-step sign-in.');
    } finally {
      setTwoFactorBusy(false);
    }
  };

  const finishTwoFactorSetup = () => {
    setTwoFactorStage('idle');
    setTwoFactorData(null);
    setTwoFactorCode('');
    setBackupCodes([]);
    setTwoFactorError('');
  };

  const disableTwoFactor = async (event) => {
    event.preventDefault();
    if (twoFactorBusy) return;
    if (!disableForm.password || !disableForm.code.trim()) {
      setTwoFactorError('Enter your password and a current code.');
      return;
    }
    setTwoFactorBusy(true);
    setTwoFactorError('');
    try {
      await api.disableTwoFactor({ password: disableForm.password, code: disableForm.code.trim() });
      setDisableForm({ password: '', code: '' });
      await refresh();
      notify('Two-step sign-in is off.');
    } catch (error) {
      setTwoFactorError(error.message || 'Could not turn off two-step sign-in.');
    } finally {
      setTwoFactorBusy(false);
    }
  };

  /* -------------------------------- Sessions ------------------------------ */

  const signOutSession = async (session) => {
    if (sessionsBusy) return;
    setSessionsBusy(session.id);
    try {
      const response = await api.deleteSession(session.id);
      if (response.currentSignedOut) {
        await onLogout();
        return;
      }
      setSessions((previous) => previous.filter((item) => item.id !== session.id));
      notify('That device was signed out.');
    } catch (error) {
      notify(error.message || 'Could not sign out that device.', 'error');
    } finally {
      setSessionsBusy(null);
    }
  };

  const signOutOthers = async () => {
    if (sessionsBusy) return;
    setSessionsBusy('others');
    try {
      const response = await api.signOutOtherSessions();
      await loadSessions();
      notify(
        response.removed > 0
          ? `Signed out ${response.removed} other ${response.removed === 1 ? 'device' : 'devices'}.`
          : 'No other devices were signed in.'
      );
    } catch (error) {
      notify(error.message || 'Could not sign out other devices.', 'error');
    } finally {
      setSessionsBusy(null);
    }
  };

  /* --------------------------------- Install ------------------------------ */

  const handleInstall = async () => {
    if (!installEvent) return;
    installEvent.prompt();
    try {
      const choice = await installEvent.userChoice;
      if (choice?.outcome === 'accepted') {
        setInstalled(true);
        notify('mise is installing on this device.');
      }
    } catch {
      // The browser can dismiss the prompt; the instructions below still help.
    }
    setInstallEvent(null);
  };

  const counts = {
    recipes: data.recipes.length,
    cookbooks: data.cookbooks.length,
    planned: data.mealPlan?.length || 0,
    pantry: data.pantry?.length || 0
  };

  return (
    <div className="page settings-page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Account &amp; data</p>
          <h1>Your kitchen, <em>your rules.</em></h1>
          <p className="lede">Manage your account, keep it safe, choose how amounts are shown, and keep a copy of everything you have saved.</p>
        </div>
      </header>

      <div className="settings-grid">
        <section className="settings-card account-card">
          <div className="settings-card-head">
            <span className="settings-icon"><User size={19} aria-hidden="true" /></span>
            <div>
              <p className="eyebrow">Account</p>
              <h2>Signed in as</h2>
            </div>
          </div>
          <div className="account-row">
            <span className="account-avatar" aria-hidden="true">{initial}</span>
            <div>
              <strong>{user?.name}</strong>
              <span>{user?.email}</span>
            </div>
          </div>
          <p className="settings-note">
            Your recipes, cookbooks, ratings, notes, meal plan, pantry and shopping list belong to this account only.
          </p>
          <div className="settings-actions">
            <button type="button" className="btn btn-soft btn-sm" onClick={openEmail}>
              <Mail size={15} aria-hidden="true" />
              Change email
            </button>
            <button type="button" className="btn btn-soft btn-sm" onClick={openRecovery}>
              <KeyRound size={15} aria-hidden="true" />
              New recovery code
            </button>
            <button type="button" className="btn btn-soft btn-sm" onClick={handleLogout} disabled={logoutBusy}>
              <LogOut size={15} aria-hidden="true" />
              {logoutBusy ? 'Logging out…' : 'Log out'}
            </button>
          </div>
          <p className="settings-note subtle">
            mise does not send email. Your recovery code is the way to reset a forgotten password. Making a new code turns off the old one.
          </p>
        </section>

        <section className="settings-card twofactor-card">
          <div className="settings-card-head">
            <span className="settings-icon"><LockKeyhole size={19} aria-hidden="true" /></span>
            <div>
              <p className="eyebrow">Two-step sign-in</p>
              <h2>{twoFactorOn ? 'Extra lock is on.' : 'Add a second lock.'}</h2>
            </div>
          </div>

          {twoFactorOn && twoFactorStage === 'idle' ? (
            <>
              <p className="settings-note">
                When you log in, mise asks for a 6-digit code from your authenticator app. Backup codes work if you lose the app.
              </p>
              <form className="settings-form" onSubmit={disableTwoFactor} noValidate>
                <label className="field">
                  <span className="field-label">Password</span>
                  <input
                    className="input"
                    type="password"
                    value={disableForm.password}
                    onChange={(event) => setDisableForm((prev) => ({ ...prev, password: event.target.value }))}
                    autoComplete="current-password"
                    placeholder="Your password"
                  />
                </label>
                <label className="field">
                  <span className="field-label">Code from your app or a backup code</span>
                  <input
                    className="input code-input"
                    value={disableForm.code}
                    onChange={(event) => setDisableForm((prev) => ({ ...prev, code: event.target.value }))}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="123456"
                  />
                </label>
                {twoFactorError ? <p className="form-error" role="alert">{twoFactorError}</p> : null}
                <button type="submit" className="btn btn-soft" disabled={twoFactorBusy}>
                  {twoFactorBusy ? 'Checking…' : 'Turn off two-step sign-in'}
                </button>
              </form>
            </>
          ) : null}

          {!twoFactorOn && twoFactorStage === 'idle' ? (
            <>
              <p className="settings-note">
                Use any authenticator app. mise shows you a secret key to type into the app, then checks a 6-digit code. No phone number or email is needed.
              </p>
              <button type="button" className="btn btn-primary" onClick={startTwoFactor} disabled={twoFactorBusy}>
                <ShieldCheck size={16} aria-hidden="true" />
                {twoFactorBusy ? 'Preparing…' : 'Set up two-step sign-in'}
              </button>
            </>
          ) : null}

          {twoFactorStage === 'setup' && twoFactorData ? (
            <form className="settings-form" onSubmit={enableTwoFactor} noValidate>
              <p className="settings-note">
                In your authenticator app choose “Add account”, then “Enter a setup key”. Type this key:
              </p>
              <div className="recovery-code small" aria-label="Two-factor setup key">{groupSecret(twoFactorData.secret)}</div>
              <p className="field-hint">Time-based, 6 digits. You can also paste this link into the app if it accepts one: <code className="inline-code">{twoFactorData.otpauthUrl}</code></p>
              <label className="field">
                <span className="field-label">6-digit code from the app</span>
                <input
                  className="input code-input"
                  value={twoFactorCode}
                  onChange={(event) => setTwoFactorCode(event.target.value)}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="123456"
                  maxLength={10}
                  autoFocus
                />
              </label>
              {twoFactorError ? <p className="form-error" role="alert">{twoFactorError}</p> : null}
              <div className="settings-actions">
                <button type="submit" className="btn btn-primary" disabled={twoFactorBusy}>
                  {twoFactorBusy ? 'Checking…' : 'Turn on two-step sign-in'}
                </button>
                <button type="button" className="btn btn-ghost" onClick={finishTwoFactorSetup} disabled={twoFactorBusy}>
                  Cancel
                </button>
              </div>
            </form>
          ) : null}

          {twoFactorStage === 'backup' ? (
            <div className="settings-form">
              <p className="settings-note">
                Two-step sign-in is on. Save these backup codes now. Each one lets you sign in once if you lose your authenticator app. They will not be shown again.
              </p>
              <CodeBlock codes={backupCodes} label="Backup codes" />
              <div className="settings-actions">
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={async () => {
                    const ok = await copyText(backupCodes.join('\n'));
                    if (ok) {
                      setBackupCopied(true);
                      notify('Backup codes copied.');
                    } else {
                      notify('Could not copy the codes. Select them and copy by hand.', 'error');
                    }
                  }}
                >
                  {backupCopied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                  {backupCopied ? 'Copied' : 'Copy codes'}
                </button>
                <button type="button" className="btn btn-primary btn-sm" onClick={finishTwoFactorSetup}>
                  I saved these codes
                </button>
              </div>
            </div>
          ) : null}
        </section>

        <section className="settings-card sessions-card">
          <div className="settings-card-head">
            <span className="settings-icon"><Laptop size={19} aria-hidden="true" /></span>
            <div>
              <p className="eyebrow">Signed-in devices</p>
              <h2>Where you are logged in.</h2>
            </div>
          </div>
          <p className="settings-note">
            Each browser or device with an open session shows here. Sign out anything you do not recognise.
          </p>
          {sessionsLoading ? (
            <p className="side-empty">Loading your sessions…</p>
          ) : sessions.length === 0 ? (
            <p className="side-empty">No active sessions were found.</p>
          ) : (
            <ul className="session-list">
              {sessions.map((session) => {
                const phone = /iPhone|iPad|Android|Mobile/i.test(session.userAgent || '');
                const Icon = phone ? Smartphone : Laptop;
                return (
                  <li key={session.id} className={session.current ? 'is-current' : ''}>
                    <span className="session-icon" aria-hidden="true"><Icon size={17} /></span>
                    <div className="session-text">
                      <strong>
                        {describeDevice(session.userAgent)}
                        {session.current ? <em>This device</em> : null}
                      </strong>
                      <span>
                        Last active {sessionTime(session.lastSeenAt)}
                        {session.ip ? ` · ${session.ip}` : ''}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      onClick={() => signOutSession(session)}
                      disabled={Boolean(sessionsBusy)}
                    >
                      {sessionsBusy === session.id ? 'Signing out…' : 'Sign out'}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {sessions.length > 1 ? (
            <button type="button" className="btn btn-soft btn-sm" onClick={signOutOthers} disabled={Boolean(sessionsBusy)}>
              <LogOut size={15} aria-hidden="true" />
              {sessionsBusy === 'others' ? 'Signing out…' : 'Sign out all other devices'}
            </button>
          ) : null}
        </section>

        <section className="settings-card install-card">
          <div className="settings-card-head">
            <span className="settings-icon"><Download size={19} aria-hidden="true" /></span>
            <div>
              <p className="eyebrow">Install</p>
              <h2>Keep mise on your home screen.</h2>
            </div>
          </div>
          <p className="settings-note">
            Install mise as an app on your phone or computer. It opens without the browser bar, and your saved recipes, plan and last shopping list stay readable when you have no signal.
          </p>
          {installed ? (
            <p className="install-state"><Check size={16} aria-hidden="true" /> mise is already installed on this device.</p>
          ) : installEvent ? (
            <button type="button" className="btn btn-primary" onClick={handleInstall}>
              <Download size={16} aria-hidden="true" />
              Install mise
            </button>
          ) : (
            <ul className="install-steps">
              <li><strong>Android or computer:</strong> open the browser menu and choose “Install app” or “Install mise”.</li>
              <li><strong>iPhone or iPad:</strong> tap Share, then “Add to Home Screen”.</li>
            </ul>
          )}
          <p className="settings-note subtle">
            Offline mode is read-only. You can read recipes, your plan and your last shopping list. Adding or changing things needs a connection.
          </p>
        </section>

        <section className="settings-card units-card">
          <div className="settings-card-head">
            <span className="settings-icon"><Ruler size={19} aria-hidden="true" /></span>
            <div>
              <p className="eyebrow">Units</p>
              <h2>How should amounts read?</h2>
            </div>
          </div>
          <div className="unit-options" role="group" aria-label="Unit system">
            <button
              type="button"
              className={`unit-option ${units === 'original' ? 'is-active' : ''}`}
              aria-pressed={units === 'original'}
              onClick={() => changeUnits('original')}
              disabled={unitsBusy}
            >
              <strong>Original units</strong>
              <span>Keep cups, ounces and spoons as the recipe wrote them.</span>
              {units === 'original' ? <i><Check size={14} aria-hidden="true" /> In use</i> : null}
            </button>
            <button
              type="button"
              className={`unit-option ${units === 'metric' ? 'is-active' : ''}`}
              aria-pressed={units === 'metric'}
              onClick={() => changeUnits('metric')}
              disabled={unitsBusy}
            >
              <strong>Metric</strong>
              <span>Show millilitres, litres, grams and kilograms where possible.</span>
              {units === 'metric' ? <i><Check size={14} aria-hidden="true" /> In use</i> : null}
            </button>
          </div>
          <p className="settings-note">
            This changes recipe pages, cooking mode and your shopping list. Counts like cloves, cans and slices stay the same.
          </p>
        </section>

        <StoreSettingsCard />

        <section className="settings-card reader-card">
          <div className="settings-card-head">
            <span className="settings-icon"><Globe size={19} aria-hidden="true" /></span>
            <div>
              <p className="eyebrow">Blocked sites</p>
              <h2>Which plain-text reader should mise use?</h2>
            </div>
          </div>
          <p className="settings-note">
            When a site blocks direct reading and no archived copy has the recipe, mise can ask a plain-text reader for a copy of the page. You can also turn this off, or use your own reader.
          </p>
          <div className="unit-options reader-options" role="group" aria-label="Plain-text reader">
            <button
              type="button"
              className={`unit-option ${reader === 'auto' ? 'is-active' : ''}`}
              aria-pressed={reader === 'auto'}
              onClick={() => changeReader('auto')}
              disabled={readerBusy}
            >
              <strong>Jina Reader</strong>
              <span>Use the free public reader. Simple setup.</span>
              {reader === 'auto' ? <i><Check size={14} aria-hidden="true" /> In use</i> : null}
            </button>
            <button
              type="button"
              className={`unit-option ${reader === 'custom' ? 'is-active' : ''}`}
              aria-pressed={reader === 'custom'}
              onClick={() => setReaderDraft(readerUrl || 'https://')}
              disabled={readerBusy}
            >
              <strong>My own reader</strong>
              <span>Point mise at a reader you run or trust.</span>
              {reader === 'custom' ? <i><Check size={14} aria-hidden="true" /> In use</i> : null}
            </button>
            <button
              type="button"
              className={`unit-option ${reader === 'off' ? 'is-active' : ''}`}
              aria-pressed={reader === 'off'}
              onClick={() => changeReader('off')}
              disabled={readerBusy}
            >
              <strong>Off</strong>
              <span>Only try archived copies and browser tools.</span>
              {reader === 'off' ? <i><Check size={14} aria-hidden="true" /> In use</i> : null}
            </button>
          </div>
          {reader === 'custom' || readerDraft ? (
            <div className="reader-custom-row">
              <label className="field">
                <span className="field-label">Reader address</span>
                <input
                  className="input"
                  type="url"
                  value={readerDraft}
                  onChange={(event) => setReaderDraft(event.target.value)}
                  placeholder="https://reader.example/?url={url}"
                  spellCheck={false}
                  autoComplete="off"
                />
                <span className="field-hint">
                  Keep the {'{url}'} placeholder where the recipe page link goes. mise replaces it with the page link.
                </span>
              </label>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => changeReader('custom', readerDraft.trim())}
                disabled={readerBusy}
              >
                {readerBusy ? 'Saving…' : 'Use my reader'}
              </button>
            </div>
          ) : null}
          {readerError ? <p className="form-error" role="alert">{readerError}</p> : null}
        </section>

        <section className="settings-card backup-card">
          <div className="settings-card-head">
            <span className="settings-icon"><Download size={19} aria-hidden="true" /></span>
            <div>
              <p className="eyebrow">Backup</p>
              <h2>Keep a copy of your kitchen.</h2>
            </div>
          </div>
          <p className="settings-note">
            A backup file holds your recipes, cookbooks, ratings, notes, cooking history, meal plan, shopping list with prices, pantry, shared links and uploaded recipe photos. Keep it somewhere safe.
          </p>
          <div className="backup-actions">
            <button type="button" className="btn btn-primary" onClick={handleExport} disabled={exportBusy}>
              <Download size={16} aria-hidden="true" />
              {exportBusy ? 'Preparing backup…' : 'Download backup'}
            </button>
            <button
              type="button"
              className="btn btn-soft"
              onClick={() => fileRef.current?.click()}
              disabled={importBusy}
            >
              <Upload size={16} aria-hidden="true" />
              Restore from a backup
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={handleFile}
              aria-label="Choose a backup file"
            />
          </div>
          {importError ? (
            <div className="form-error-banner" role="alert">
              <CircleAlert size={17} aria-hidden="true" />
              {importError}
            </div>
          ) : null}
          <p className="settings-note subtle">
            Restoring replaces everything in your kitchen with the contents of the backup. Your account, password and two-step sign-in settings stay the same.
          </p>
        </section>

        <section className="settings-card about-card">
          <div className="settings-card-head">
            <span className="settings-icon"><ShieldCheck size={19} aria-hidden="true" /></span>
            <div>
              <p className="eyebrow">In your kitchen</p>
              <h2>At a glance</h2>
            </div>
          </div>
          <div className="settings-stats">
            <div><strong>{counts.recipes}</strong><span>Recipes</span></div>
            <div><strong>{counts.cookbooks}</strong><span>Cookbooks</span></div>
            <div><strong>{counts.planned}</strong><span>Planned meals</span></div>
            <div><strong>{counts.pantry}</strong><span>Pantry staples</span></div>
          </div>
          <p className="settings-note">
            Shared recipe, cookbook and meal plan links show only the recipes, ingredients, method and tools. Your notes, cooking history, ratings, prices and leftovers stay private.
          </p>
        </section>

        {user?.role === 'admin' ? (
          <>
            <section className="settings-card admin-card">
              <div className="settings-card-head">
                <span className="settings-icon"><Users size={19} aria-hidden="true" /></span>
                <div>
                  <p className="eyebrow">Admin</p>
                  <h2>People on this server</h2>
                </div>
              </div>
              <p className="settings-note">
                Add new people, give them a user or admin role, and remove accounts you no longer need.
              </p>
              <div className="settings-actions">
                <Link to="/people" className="btn btn-primary btn-sm">
                  <Users size={15} aria-hidden="true" />
                  Manage people
                </Link>
              </div>
            </section>

            <section className="settings-card cookbook-health-card">
              <div className="settings-card-head">
                <span className="settings-icon"><Globe size={19} aria-hidden="true" /></span>
                <div>
                  <p className="eyebrow">Admin</p>
                  <h2>Cookbook sources</h2>
                </div>
              </div>
              <p className="settings-note">
                Check that every published cookbook source answers and has recipes. The same check runs every week on GitHub.
              </p>
              {healthError ? (
                <p className="form-error" role="alert">{healthError}</p>
              ) : null}
              {health ? (
                <div className="health-results">
                  <p className={`health-summary ${health.failed ? 'has-failures' : ''}`}>
                    {health.failed
                      ? `${health.healthy} of ${health.total} sources answered. ${health.failed} had a problem.`
                      : `All ${health.total} sources answered with recipes.`}
                    <span className="health-time"> Checked {sessionTime(health.checkedAt)}.</span>
                  </p>
                  {health.results?.some((item) => !item.ok) ? (
                    <ul className="health-failed-list">
                      {health.results
                        .filter((item) => !item.ok)
                        .map((item) => (
                          <li key={item.id}>
                            <strong>{item.title || item.id}</strong>
                            <span>{item.error || 'No recipes found.'}</span>
                          </li>
                        ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}
              <div className="settings-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={runCookbookHealth}
                  disabled={healthBusy}
                >
                  {healthBusy ? (
                    <LoaderCircle size={15} className="spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw size={15} aria-hidden="true" />
                  )}
                  {healthBusy ? 'Checking sources…' : 'Check cookbook sources'}
                </button>
              </div>
            </section>
          </>
        ) : null}
      </div>

      <Modal
        open={Boolean(pendingBackup)}
        onClose={() => !importBusy && setPendingBackup(null)}
        className="confirm-modal"
        label="Restore backup"
      >
        <span className="modal-icon"><RefreshCw size={21} aria-hidden="true" /></span>
        <h2>Restore this backup?</h2>
        <p>
          <strong>{pendingBackup?.name}</strong> has {pendingBackup?.backup?.kitchen?.recipes?.length || 0}{' '}
          {(pendingBackup?.backup?.kitchen?.recipes?.length || 0) === 1 ? 'recipe' : 'recipes'} and{' '}
          {pendingBackup?.backup?.kitchen?.cookbooks?.length || 0}{' '}
          {(pendingBackup?.backup?.kitchen?.cookbooks?.length || 0) === 1 ? 'cookbook' : 'cookbooks'}.
          Restoring will replace your current recipes, cookbooks, meal plan, shopping list and pantry. This cannot be undone.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setPendingBackup(null)} disabled={importBusy}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={confirmRestore} disabled={importBusy}>
            {importBusy ? 'Restoring…' : 'Replace my kitchen'}
          </button>
        </div>
      </Modal>

      <Modal open={recoveryOpen} onClose={() => !recoveryBusy && setRecoveryOpen(false)} className="confirm-modal" label="New recovery code">
        <span className="modal-icon"><KeyRound size={21} aria-hidden="true" /></span>
        <h2>{recoveryCode ? 'Your new recovery code' : 'Make a new recovery code?'}</h2>
        {recoveryCode ? (
          <>
            <p>Save this code somewhere safe. Your old code no longer works, and you will not see this code again.</p>
            <div className="recovery-code" aria-label="New recovery code">{recoveryCode}</div>
            <div className="modal-actions">
              <button type="button" className="btn btn-soft" onClick={copyRecovery}>
                {recoveryCopied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                {recoveryCopied ? 'Copied' : 'Copy code'}
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setRecoveryOpen(false)}>
                Done
              </button>
            </div>
          </>
        ) : (
          <form className="settings-form" onSubmit={submitRecovery} noValidate>
            <p>This replaces your current recovery code. We ask for your password first.</p>
            <label className="field">
              <span className="field-label">Your password</span>
              <input
                className="input"
                type="password"
                value={recoveryPassword}
                onChange={(event) => setRecoveryPassword(event.target.value)}
                autoComplete="current-password"
                autoFocus
              />
            </label>
            {recoveryError ? <p className="form-error" role="alert">{recoveryError}</p> : null}
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setRecoveryOpen(false)} disabled={recoveryBusy}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={recoveryBusy}>
                {recoveryBusy ? 'Making code…' : 'Make new code'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={emailOpen} onClose={() => !emailBusy && setEmailOpen(false)} className="confirm-modal" label="Change email">
        <span className="modal-icon"><Mail size={21} aria-hidden="true" /></span>
        <h2>Change your email.</h2>
        <p>Your email is your login name. We ask for your password before changing it.</p>
        <form className="settings-form" onSubmit={submitEmail} noValidate>
          <label className="field">
            <span className="field-label">New email</span>
            <input
              className="input"
              type="email"
              value={emailForm.email}
              onChange={(event) => setEmailForm((prev) => ({ ...prev, email: event.target.value }))}
              placeholder={user?.email || 'you@example.com'}
              autoComplete="email"
              autoFocus
            />
          </label>
          <label className="field">
            <span className="field-label">Confirm new email</span>
            <input
              className="input"
              type="email"
              value={emailForm.confirm}
              onChange={(event) => setEmailForm((prev) => ({ ...prev, confirm: event.target.value }))}
              placeholder="Type it again"
              autoComplete="email"
            />
          </label>
          <label className="field">
            <span className="field-label">Your password</span>
            <input
              className="input"
              type="password"
              value={emailForm.password}
              onChange={(event) => setEmailForm((prev) => ({ ...prev, password: event.target.value }))}
              autoComplete="current-password"
            />
          </label>
          {emailError ? <p className="form-error" role="alert">{emailError}</p> : null}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setEmailOpen(false)} disabled={emailBusy}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={emailBusy}>
              {emailBusy ? 'Saving…' : 'Change email'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
