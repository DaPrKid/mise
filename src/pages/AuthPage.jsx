import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  CalendarDays,
  Camera,
  Check,
  ChefHat,
  CircleAlert,
  Copy,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { api } from '../api.js';
import { copyText } from '../lib/format.js';

const PERKS = [
  { icon: BookMarked, title: 'A kitchen of your own', text: 'Your recipes, cookbooks, ratings and notes stay private to your account.' },
  { icon: CalendarDays, title: 'Plan the week', text: 'Set meals on a weekly plan and move them to your shopping list in one tap.' },
  { icon: Camera, title: 'Bring recipes from anywhere', text: 'Import from a link, a video, a photo or pasted text.' }
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function AuthPage({ onAuthed }) {
  const [mode, setMode] = useState('login');
  const [checked, setChecked] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [confirmEmail, setConfirmEmail] = useState('');
  const [password, setPassword] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loginCode, setLoginCode] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');
  const [codeInfo, setCodeInfo] = useState(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .health()
      .then((info) => {
        if (active && info?.accounts === 0) setMode('signup');
      })
      .catch(() => {})
      .finally(() => {
        if (active) setChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const switchMode = (next) => {
    if (busy) return;
    setMode(next);
    setError('');
    setCopied(false);
    if (next !== 'twofactor') setLoginCode('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setError('');
    try {
      if (mode === 'signup') {
        if (name.trim().length < 2) throw new Error('Tell us your name so we can greet you.');
        if (!EMAIL_RE.test(email.trim())) throw new Error('Enter a valid email address.');
        if (confirmEmail.trim().toLowerCase() !== email.trim().toLowerCase()) {
          throw new Error('The two email addresses do not match.');
        }
        if (password.length < 8) throw new Error('Use a password with at least 8 characters.');
        setBusy(true);
        const response = await api.signup({
          name: name.trim(),
          email: email.trim(),
          confirmEmail: confirmEmail.trim(),
          password
        });
        setCodeInfo({
          title: 'Save your recovery code.',
          message:
            'mise does not send email. If you forget your password, this one-time code is the only way back into your kitchen. Copy it or download it, and keep it somewhere safe.',
          code: response.recoveryCode,
          action: 'enter'
        });
        setMode('code');
        setCopied(false);
        setBusy(false);
        return;
      }

      if (mode === 'login') {
        if (!email.trim()) throw new Error('Enter your email address.');
        if (!password) throw new Error('Enter your password.');
        setBusy(true);
        const response = await api.login({ email: email.trim(), password });
        if (response?.twoFactorRequired) {
          setPendingEmail(email.trim());
          setLoginCode('');
          setMode('twofactor');
          setBusy(false);
          return;
        }
        await onAuthed();
        return;
      }

      if (mode === 'twofactor') {
        if (loginCode.replace(/\D/g, '').length !== 6 && loginCode.trim().length < 8) {
          throw new Error('Enter the 6-digit code from your authenticator app, or a backup code.');
        }
        setBusy(true);
        await api.login({ email: pendingEmail, password, code: loginCode.trim() });
        await onAuthed();
        return;
      }

      if (mode === 'reset') {
        if (!email.trim()) throw new Error('Enter the email for your account.');
        if (!recoveryCode.trim()) throw new Error('Enter your recovery code.');
        if (newPassword.length < 8) throw new Error('Use a new password with at least 8 characters.');
        setBusy(true);
        const response = await api.resetPassword({
          email: email.trim(),
          recoveryCode: recoveryCode.trim(),
          newPassword
        });
        setCodeInfo({
          title: 'Password changed.',
          message:
            'Your old recovery code no longer works, and every device was signed out. Save this new recovery code in a safe place.',
          code: response.recoveryCode,
          action: 'login'
        });
        setPassword('');
        setNewPassword('');
        setRecoveryCode('');
        setMode('code');
        setCopied(false);
        setBusy(false);
      }
    } catch (err) {
      setError(err.message || 'Could not open your kitchen. Please try again.');
      setBusy(false);
    }
  };

  const handleCopyCode = async () => {
    if (!codeInfo?.code) return;
    const ok = await copyText(codeInfo.code);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } else {
      setError('Could not copy the code. Select it and copy it by hand.');
    }
  };

  const handleDownloadCode = () => {
    if (!codeInfo?.code) return;
    const text = [
      'mise recovery code',
      '',
      codeInfo.code,
      '',
      'Keep this code private. Anyone with it can reset your password.',
      'Each code works once. Request a new one from Settings if you use it.'
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'mise-recovery-code.txt';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const finishCodeStep = async () => {
    if (codeInfo?.action === 'enter') {
      setBusy(true);
      setError('');
      try {
        await onAuthed();
      } catch (err) {
        setError(err.message || 'Could not open your kitchen. Please try again.');
        setBusy(false);
      }
      return;
    }
    setBusy(false);
    setCodeInfo(null);
    setMode('login');
    setError('');
    setPassword('');
  };

  const title =
    mode === 'signup'
      ? 'Create your mise account.'
      : mode === 'reset'
        ? 'Reset your password.'
        : mode === 'twofactor'
          ? 'Two-step sign-in.'
          : mode === 'code'
            ? codeInfo?.title || 'Recovery code'
            : 'Log in to your kitchen.';

  const eyebrow =
    mode === 'signup'
      ? 'Open your kitchen'
      : mode === 'reset'
        ? 'Account recovery'
        : mode === 'twofactor'
          ? 'One more step'
          : mode === 'code'
            ? 'Important'
            : 'Welcome back';

  const intro =
    mode === 'signup'
      ? 'You will start with a few sample recipes and cookbooks. You can edit or remove anything later.'
      : mode === 'reset'
        ? 'Use the recovery code you saved when you created your account. We do not send email.'
        : mode === 'twofactor'
          ? `Enter the code from your authenticator app for ${pendingEmail}. You can also use one of your backup codes.`
          : mode === 'code'
            ? codeInfo?.message || ''
            : 'Your recipes, plans, notes and shopping list are waiting for you.';

  return (
    <div className="auth-page">
      <section className="auth-art" aria-label="About mise">
        <div className="auth-art-top">
          <span className="brand-mark" aria-hidden="true">m</span>
          <span className="brand-name auth-brand-name">mise<span>.</span></span>
        </div>
        <div className="auth-art-copy">
          <p className="eyebrow">Your everyday cookbook</p>
          <h1>Every recipe you love, in one quiet corner.</h1>
          <p>
            Keep your own kitchen, plan the week, cook with a clear step-by-step view and bring any recipe home from the web, a video or a photo.
          </p>
        </div>
        <ul className="auth-perks">
          {PERKS.map(({ icon: Icon, title: perkTitle, text }) => (
            <li key={perkTitle}>
              <span className="auth-perk-icon"><Icon size={19} aria-hidden="true" /></span>
              <div>
                <strong>{perkTitle}</strong>
                <span>{text}</span>
              </div>
            </li>
          ))}
        </ul>
        <div className="auth-art-foot">
          <ChefHat size={16} aria-hidden="true" />
          <span>Made for home cooks who like their recipes close by.</span>
        </div>
      </section>

      <section className="auth-panel">
        <div className={`auth-card ${checked ? 'is-ready' : ''}`}>
          <div className="auth-card-head">
            <span className="auth-lock" aria-hidden="true">
              {mode === 'signup' ? (
                <Sparkles size={21} />
              ) : mode === 'code' || mode === 'reset' ? (
                <KeyRound size={21} />
              ) : (
                <LockKeyhole size={21} />
              )}
            </span>
            <p className="eyebrow">{eyebrow}</p>
            <h2>{title}</h2>
            <p>{intro}</p>
          </div>

          {mode === 'code' ? (
            <div className="recovery-panel">
              <div className="recovery-code" aria-label="Your recovery code">{codeInfo?.code}</div>
              <div className="recovery-actions">
                <button type="button" className="btn btn-soft btn-sm" onClick={handleCopyCode}>
                  {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                  {copied ? 'Copied' : 'Copy code'}
                </button>
                <button type="button" className="btn btn-soft btn-sm" onClick={handleDownloadCode}>
                  Download as text
                </button>
              </div>
              <p className="field-hint">
                Each code works once. If you use it to reset your password, you will get a new one. You can also make a new code any time in Settings.
              </p>
              {error ? (
                <div className="form-error-banner" role="alert">
                  <CircleAlert size={17} aria-hidden="true" />
                  {error}
                </div>
              ) : null}
              <button type="button" className="btn btn-primary btn-lg btn-block auth-submit" onClick={finishCodeStep} disabled={busy}>
                {busy ? 'Opening your kitchen…' : codeInfo?.action === 'enter' ? 'I saved it — open my kitchen' : 'Go to log in'}
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <>
              {mode === 'login' || mode === 'signup' ? (
                <div className="auth-switch" role="tablist" aria-label="Account options">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'login'}
                    className={mode === 'login' ? 'is-active' : ''}
                    onClick={() => switchMode('login')}
                  >
                    Log in
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'signup'}
                    className={mode === 'signup' ? 'is-active' : ''}
                    onClick={() => switchMode('signup')}
                  >
                    Create account
                  </button>
                </div>
              ) : null}

              <form className="auth-form" onSubmit={handleSubmit} noValidate>
                {mode === 'signup' ? (
                  <label className="field">
                    <span className="field-label">Your name</span>
                    <input
                      className="input"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="e.g. Alex"
                      autoComplete="name"
                      maxLength={60}
                    />
                  </label>
                ) : null}

                {mode !== 'twofactor' ? (
                  <label className="field">
                    <span className="field-label">Email</span>
                    <input
                      className="input"
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      maxLength={200}
                    />
                  </label>
                ) : null}

                {mode === 'signup' ? (
                  <label className="field">
                    <span className="field-label">Confirm email</span>
                    <input
                      className="input"
                      type="email"
                      value={confirmEmail}
                      onChange={(event) => setConfirmEmail(event.target.value)}
                      placeholder="Type your email again"
                      autoComplete="email"
                      maxLength={200}
                    />
                    <span className="field-hint">This catches typos. mise does not send email, so your email is your login name.</span>
                  </label>
                ) : null}

                {mode === 'login' || mode === 'signup' ? (
                  <label className="field">
                    <span className="field-label">Password</span>
                    <input
                      className="input"
                      type="password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      maxLength={200}
                    />
                    {mode === 'signup' ? (
                      <span className="field-hint">Use at least 8 characters. A short phrase works well.</span>
                    ) : null}
                  </label>
                ) : null}

                {mode === 'reset' ? (
                  <>
                    <label className="field">
                      <span className="field-label">Recovery code</span>
                      <input
                        className="input code-input"
                        value={recoveryCode}
                        onChange={(event) => setRecoveryCode(event.target.value)}
                        placeholder="XXXX-XXXX-XXXX-XXXX-XXXX"
                        autoComplete="one-time-code"
                        maxLength={40}
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">New password</span>
                      <input
                        className="input"
                        type="password"
                        value={newPassword}
                        onChange={(event) => setNewPassword(event.target.value)}
                        placeholder="At least 8 characters"
                        autoComplete="new-password"
                        maxLength={200}
                      />
                    </label>
                  </>
                ) : null}

                {mode === 'twofactor' ? (
                  <label className="field">
                    <span className="field-label">Sign-in code</span>
                    <input
                      className="input code-input"
                      value={loginCode}
                      onChange={(event) => setLoginCode(event.target.value)}
                      placeholder="123456"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      autoFocus
                      maxLength={30}
                    />
                    <span className="field-hint">The code changes every 30 seconds. A backup code works too.</span>
                  </label>
                ) : null}

                {error ? (
                  <div className="form-error-banner" role="alert">
                    <CircleAlert size={17} aria-hidden="true" />
                    {error}
                  </div>
                ) : null}

                <button type="submit" className="btn btn-primary btn-lg btn-block auth-submit" disabled={busy}>
                  {busy ? (
                    'Checking your details…'
                  ) : (
                    <>
                      {mode === 'signup'
                        ? 'Create my kitchen'
                        : mode === 'reset'
                          ? 'Set new password'
                          : mode === 'twofactor'
                            ? 'Verify and log in'
                            : 'Log in'}
                      <ArrowRight size={18} aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>

              {mode === 'login' ? (
                <button type="button" className="auth-link" onClick={() => switchMode('reset')}>
                  Forgot your password? Use a recovery code
                </button>
              ) : null}

              {mode === 'reset' ? (
                <button type="button" className="auth-link" onClick={() => switchMode('login')}>
                  <ArrowLeft size={14} aria-hidden="true" />
                  Back to log in
                </button>
              ) : null}

              {mode === 'twofactor' ? (
                <button type="button" className="auth-link" onClick={() => switchMode('login')}>
                  <ArrowLeft size={14} aria-hidden="true" />
                  Use a different account
                </button>
              ) : null}
            </>
          )}

          <p className="auth-fineprint">
            <ShieldCheck size={15} aria-hidden="true" />
            <span>Each account has a private kitchen. Shared recipe links stay view-only.</span>
          </p>
          {mode === 'signup' ? (
            <p className="auth-points">
              <span><Check size={14} aria-hidden="true" /> Free to use</span>
              <span><Check size={14} aria-hidden="true" /> Recovery code included</span>
              <span><Check size={14} aria-hidden="true" /> Download a backup any time</span>
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
