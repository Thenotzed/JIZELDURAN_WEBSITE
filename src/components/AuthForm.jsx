import { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, pendingSignupNames } from '../firebase';

function formatAuthError(code) {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    default:
      return 'Something went wrong. Please try again.';
  }
}

export default function AuthForm() {
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const isSignUp = mode === 'signup';

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    setSubmitting(true);

    const cleanEmail = email.trim();
    const emailKey = cleanEmail.toLowerCase();

    try {
      if (isSignUp) {
        const cleanName = name.trim();
        if (!cleanName) {
          setError('Please enter your full name.');
          setSubmitting(false);
          return;
        }

        // Register the real name BEFORE createUserWithEmailAndPassword so
        // App.jsx's auth listener never races ahead with an email-prefix fallback.
        pendingSignupNames.set(emailKey, cleanName);

        const cred = await createUserWithEmailAndPassword(
          auth,
          cleanEmail,
          password
        );
        await updateProfile(cred.user, { displayName: cleanName });
        await setDoc(doc(db, 'users', cred.user.uid), {
          name: cleanName,
          email: cred.user.email || cleanEmail,
          role: 'student',
          createdAt: serverTimestamp(),
        });
      } else {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
      }
    } catch (err) {
      setError(formatAuthError(err.code));
    } finally {
      pendingSignupNames.delete(emailKey);
      setSubmitting(false);
    }
  }

  async function handleResetPassword() {
    setError('');
    setInfo('');
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Enter your email address first, then click Forgot password.');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setInfo('Password reset email sent! Check your inbox.');
    } catch (err) {
      setError(formatAuthError(err.code));
    }
  }

  function switchMode() {
    setMode(isSignUp ? 'signin' : 'signup');
    setError('');
    setInfo('');
  }

  return (
    <main className="auth-shell">
      <div className="auth-stack">
        <header className="auth-header">
          <span className="hero-pill">
            <span className="hero-pill-dot" aria-hidden="true" />
            Ms. Jizel Duran&apos;s Class · Instant Grades
          </span>
          <h1 className="auth-brand-title">Class Grade Portal</h1>
        </header>

        <section className="card auth-card" aria-labelledby="auth-heading">
          <div className="card-header">
            <h2 id="auth-heading">
              {isSignUp
                ? 'Create your student account'
                : 'Sign in to your account'}
            </h2>
            <p className="muted">
              {isSignUp
                ? 'Enter your real name so your teacher can match your grades.'
                : 'Check your latest scores, quarters, and teacher notes.'}
            </p>
          </div>

          <form className="form-stack" onSubmit={handleSubmit}>
            {error && (
              <div className="alert alert-error" role="alert">
                {error}
              </div>
            )}
            {info && (
              <div className="alert alert-success" role="status">
                {info}
              </div>
            )}

            {isSignUp && (
              <div className="field">
                <label htmlFor="full-name">Full name</label>
                <input
                  id="full-name"
                  name="full-name"
                  type="text"
                  autoComplete="name"
                  enterKeyHint="next"
                  required
                  maxLength={100}
                  placeholder="e.g. Maria Santos"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="email">Email address</label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                spellCheck={false}
                enterKeyHint="next"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="password">Password</label>
              {isSignUp && (
                <span id="password-hint" className="hint">
                  Must be at least 6 characters.
                </span>
              )}
              <div className="password-wrap">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  enterKeyHint="done"
                  required
                  minLength={6}
                  placeholder={isSignUp ? 'At least 6 characters' : 'Your password'}
                  aria-describedby={isSignUp ? 'password-hint' : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-pressed={showPassword}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting
                ? isSignUp
                  ? 'Creating account...'
                  : 'Signing in...'
                : isSignUp
                  ? 'Create account'
                  : 'Sign in'}
            </button>
          </form>

          <div className="auth-footer">
            <button type="button" className="btn-link" onClick={switchMode}>
              {isSignUp
                ? 'Already have an account? Sign in'
                : 'New student? Create account'}
            </button>
            {!isSignUp && (
              <button
                type="button"
                className="btn-link"
                onClick={handleResetPassword}
              >
                Forgot password?
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
