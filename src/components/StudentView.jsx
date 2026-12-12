import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase';

function formatDate(timestamp) {
  if (!timestamp?.toDate) return 'Just now';
  return timestamp.toDate().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export default function StudentView({ user, profile }) {
  const [grades, setGrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const q = query(
      collection(db, 'grades'),
      where('studentId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        items.sort((a, b) => {
          const aMs = a.updatedAt?.toMillis?.() ?? 0;
          const bMs = b.updatedAt?.toMillis?.() ?? 0;
          return bMs - aMs;
        });
        setGrades(items);
        setLoading(false);
      },
      (err) => {
        setError(err.message || 'Could not load your grades.');
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [user.uid]);

  return (
    <div className="section-stack">
      <section className="dashboard-hero">
        <div>
          <span className="hero-pill">
            <span className="hero-pill-dot" aria-hidden="true" />
            Student Grade Sheet
          </span>
          <h1 className="dashboard-title">Welcome, {profile.name}</h1>
          <p className="dashboard-sub">
            Your posted grades and teacher remarks update here in real time.
          </p>
        </div>
      </section>

      <div className="stats-row">
        <div className="stat-card">
          <div className="stat-label">Student</div>
          <div className="stat-value stat-value-sm">{profile.name}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Posted Grades</div>
          <div className="stat-value">{grades.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Latest Update</div>
          <div className="stat-value stat-value-sm">
            {grades[0] ? formatDate(grades[0].updatedAt) : '—'}
          </div>
        </div>
      </div>

      <section className="card" aria-labelledby="student-grades-heading">
        <div className="card-header">
          <h2 id="student-grades-heading">My Grades</h2>
          <p className="muted">
            Grades posted by your teacher appear here automatically.
          </p>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <p className="muted">Loading your grades...</p>
        ) : grades.length === 0 ? (
          <div className="empty-state">
            <p style={{ margin: 0, fontWeight: 700, color: 'var(--text)' }}>
              No grades posted yet
            </p>
            <p className="muted" style={{ marginTop: '0.35rem' }}>
              Once your teacher posts a grade for your account, it will show up
              right here.
            </p>
          </div>
        ) : (
          <div
            className="table-wrapper"
            tabIndex={0}
            role="region"
            aria-labelledby="student-table-caption"
          >
            <table className="grades-table">
              <caption id="student-table-caption">
                Your posted grades by subject and term
              </caption>
              <thead>
                <tr>
                  <th scope="col">Subject / Activity</th>
                  <th scope="col">Term</th>
                  <th scope="col">Grade</th>
                  <th scope="col">Remarks</th>
                  <th scope="col">Posted</th>
                </tr>
              </thead>
              <tbody>
                {grades.map((grade) => (
                  <tr key={grade.id}>
                    <th scope="row">{grade.subject}</th>
                    <td data-label="Term">{grade.term || '—'}</td>
                    <td data-label="Grade">
                      <span className="score-pill">{grade.score}</span>
                    </td>
                    <td data-label="Remarks">{grade.remarks || '—'}</td>
                    <td data-label="Posted">{formatDate(grade.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
