import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured, pendingSignupNames } from './firebase';
import AuthForm from './components/AuthForm';
import StudentView from './components/StudentView';
import TeacherDashboard from './components/TeacherDashboard';

function getInitials(name) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

function SetupNotice() {
  return (
    <main className="auth-shell">
      <div className="auth-stack" style={{ maxWidth: '540px' }}>
        <header className="auth-header">
          <span className="hero-pill">
            <span className="hero-pill-dot" aria-hidden="true" />
            Quick Setup
          </span>
          <h1 className="auth-brand-title">Class Grade Portal</h1>
        </header>

        <section className="card">
          <div className="card-header">
            <h2>Connect Your Firebase Project</h2>
            <p className="muted">
              Add your Firebase Web App keys to start signing in and posting
              grades.
            </p>
          </div>
          <ol className="setup-list">
            <li>
              Create a project in the{' '}
              <a
                href="https://console.firebase.google.com/"
                target="_blank"
                rel="noreferrer"
              >
                Firebase Console
              </a>
              .
            </li>
            <li>
              Enable <strong>Authentication → Email/Password</strong> and create
              a <strong>Cloud Firestore</strong> database.
            </li>
            <li>
              Copy <code>.env.example</code> to <code>.env.local</code> and
              paste your Web App config values.
            </li>
            <li>
              Restart <code>npm run dev</code>.
            </li>
          </ol>
        </section>
      </div>
    </main>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured) return undefined;

    let unsubProfile = null;

    const unsubAuth = onAuthStateChanged(auth, (firebaseUser) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      setUser(firebaseUser);

      if (!firebaseUser) {
        setProfile(null);
        setAuthReady(true);
        return;
      }

      const userRef = doc(db, 'users', firebaseUser.uid);
      unsubProfile = onSnapshot(
        userRef,
        async (snap) => {
          if (snap.exists()) {
            setProfile(snap.data());
            setAuthReady(true);
            return;
          }

          // If AuthForm is mid-signup, wait for it to write the user's real name
          // instead of racing ahead with an email-prefix fallback.
          const emailKey = firebaseUser.email?.toLowerCase() || '';
          if (pendingSignupNames.has(emailKey)) {
            return;
          }

          // Backfill only for accounts created directly in Firebase Auth Console
          const fallbackProfile = {
            name:
              firebaseUser.displayName ||
              firebaseUser.email?.split('@')[0] ||
              'Student',
            email: firebaseUser.email || '',
            role: 'student',
            createdAt: serverTimestamp(),
          };
          try {
            await setDoc(userRef, fallbackProfile);
          } catch {
            setProfile(fallbackProfile);
            setAuthReady(true);
          }
        },
        () => {
          setAuthReady(true);
        }
      );
    });

    return () => {
      if (unsubProfile) unsubProfile();
      unsubAuth();
    };
  }, []);

  if (!isFirebaseConfigured) {
    return <SetupNotice />;
  }

  if (!authReady) {
    return (
      <main className="auth-shell">
        <p className="muted">Loading portal...</p>
      </main>
    );
  }

  if (!user || !profile) {
    return <AuthForm />;
  }

  const isTeacher = profile.role === 'teacher';

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              JD
            </span>
            <span>
              Class Grade Portal
              <span className="brand-sub">Ms. Jizel Duran&apos;s Class</span>
            </span>
          </div>

          <div className="topbar-user">
            <div className="user-chip">
              <span className="user-avatar" aria-hidden="true">
                {getInitials(profile.name)}
              </span>
              <span className="user-name">{profile.name}</span>
              <span
                className={`badge ${isTeacher ? 'badge-teacher' : 'badge-student'}`}
              >
                {isTeacher ? 'Teacher' : 'Student'}
              </span>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => signOut(auth)}
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="container">
        {isTeacher ? (
          <TeacherDashboard user={user} profile={profile} />
        ) : (
          <StudentView user={user} profile={profile} />
        )}
      </main>
    </>
  );
}
