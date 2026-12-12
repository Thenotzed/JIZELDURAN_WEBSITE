import { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';

function formatDate(timestamp) {
  if (!timestamp?.toDate) return 'Just now';
  return timestamp.toDate().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export default function TeacherDashboard({ user, profile }) {
  const [students, setStudents] = useState([]);
  const [grades, setGrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  // Form state
  const [editingId, setEditingId] = useState(null);
  const [studentId, setStudentId] = useState('');
  const [subject, setSubject] = useState('');
  const [term, setTerm] = useState('');
  const [score, setScore] = useState('');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  // Filter state
  const [search, setSearch] = useState('');

  useEffect(() => {
    const studentsQuery = query(
      collection(db, 'users'),
      where('role', '==', 'student')
    );

    const unsubStudents = onSnapshot(
      studentsQuery,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        setStudents(list);
      },
      (err) => setError(err.message || 'Could not load students.')
    );

    const unsubGrades = onSnapshot(
      collection(db, 'grades'),
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => {
          const aMs = a.updatedAt?.toMillis?.() ?? 0;
          const bMs = b.updatedAt?.toMillis?.() ?? 0;
          return bMs - aMs;
        });
        setGrades(list);
        setLoading(false);
      },
      (err) => {
        setError(err.message || 'Could not load grades.');
        setLoading(false);
      }
    );

    return () => {
      unsubStudents();
      unsubGrades();
    };
  }, []);

  const filteredGrades = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return grades;
    return grades.filter(
      (g) =>
        (g.studentName || '').toLowerCase().includes(q) ||
        (g.subject || '').toLowerCase().includes(q) ||
        (g.term || '').toLowerCase().includes(q)
    );
  }, [grades, search]);

  function resetForm() {
    setEditingId(null);
    setSubject('');
    setTerm('');
    setScore('');
    setRemarks('');
  }

  function startEdit(grade) {
    setEditingId(grade.id);
    setStudentId(grade.studentId);
    setSubject(grade.subject);
    setTerm(grade.term || '');
    setScore(grade.score);
    setRemarks(grade.remarks || '');
    setStatusMessage('');
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setStatusMessage('');

    const selectedStudent = students.find((s) => s.id === studentId);
    if (!selectedStudent) {
      setError('Please select a student.');
      return;
    }

    const payload = {
      studentId: selectedStudent.id,
      studentName: selectedStudent.name,
      subject: subject.trim(),
      term: term.trim(),
      score: score.trim(),
      remarks: remarks.trim(),
      teacherId: user.uid,
      updatedAt: serverTimestamp(),
    };

    if (!payload.subject || !payload.score) {
      setError('Subject and grade/score are required.');
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await updateDoc(doc(db, 'grades', editingId), payload);
        setStatusMessage(`Updated grade for ${selectedStudent.name}.`);
      } else {
        await addDoc(collection(db, 'grades'), payload);
        setStatusMessage(`Posted grade for ${selectedStudent.name}.`);
      }
      resetForm();
    } catch (err) {
      setError(err.message || 'Could not save grade.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(grade) {
    const confirmed = window.confirm(
      `Delete ${grade.subject} (${grade.score}) for ${grade.studentName}?`
    );
    if (!confirmed) return;

    setError('');
    setStatusMessage('');
    try {
      await deleteDoc(doc(db, 'grades', grade.id));
      if (editingId === grade.id) resetForm();
      setStatusMessage(`Deleted grade for ${grade.studentName}.`);
    } catch (err) {
      setError(err.message || 'Could not delete grade.');
    }
  }

  return (
    <div className="section-stack">
      <section className="dashboard-hero">
        <div>
          <span className="hero-pill">
            <span className="hero-pill-dot" aria-hidden="true" />
            Teacher Dashboard
          </span>
          <h1 className="dashboard-title">
            Hello, {profile?.name || 'Teacher'}
          </h1>
          <p className="dashboard-sub">
            Post, update, or filter student grades — changes appear on their
            accounts immediately.
          </p>
        </div>
      </section>

      <div className="stats-row">
        <div className="stat-card">
          <div className="stat-label">Registered Students</div>
          <div className="stat-value">{students.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Grades Posted</div>
          <div className="stat-value">{grades.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Latest Activity</div>
          <div className="stat-value stat-value-sm">
            {grades[0] ? formatDate(grades[0].updatedAt) : '—'}
          </div>
        </div>
      </div>

      <section className="card" aria-labelledby="post-grade-heading">
        <div className="card-header">
          <h2 id="post-grade-heading">
            {editingId ? 'Edit Posted Grade' : 'Post a Grade'}
          </h2>
          <p className="muted">
            Choose a student and enter their score. It will appear on their
            account right away.
          </p>
        </div>

        {students.length === 0 && (
          <div className="alert alert-info" style={{ marginBottom: '1rem' }}>
            No students have signed up yet. Share the website link with students
            so they can create an account — they will appear in the dropdown
            below automatically.
          </div>
        )}

        {error && (
          <div
            className="alert alert-error"
            role="alert"
            style={{ marginBottom: '1rem' }}
          >
            {error}
          </div>
        )}

        {statusMessage && (
          <div
            className="alert alert-success"
            role="status"
            style={{ marginBottom: '1rem' }}
          >
            {statusMessage}
          </div>
        )}

        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="student-select">Student</label>
            <select
              id="student-select"
              required
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
            >
              <option value="">Select a student...</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.email})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="subject-input">Subject / Activity</label>
            <input
              id="subject-input"
              type="text"
              required
              maxLength={120}
              placeholder="e.g. Mathematics, Quiz 1"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="term-input">Quarter / Term (optional)</label>
            <input
              id="term-input"
              type="text"
              maxLength={60}
              placeholder="e.g. 1st Quarter, Midterm"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="score-input">Grade / Score</label>
            <input
              id="score-input"
              type="text"
              required
              maxLength={40}
              placeholder="e.g. 95, A-, 48/50"
              value={score}
              onChange={(e) => setScore(e.target.value)}
            />
          </div>

          <div className="field field-full">
            <label htmlFor="remarks-input">Remarks (optional)</label>
            <input
              id="remarks-input"
              type="text"
              maxLength={500}
              placeholder="e.g. Great job on the exam!"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </div>

          <div className="field-full btn-row">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={saving || students.length === 0}
            >
              {saving
                ? 'Saving...'
                : editingId
                  ? 'Save Changes'
                  : 'Post Grade'}
            </button>
            {editingId && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={resetForm}
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="card" aria-labelledby="posted-grades-heading">
        <div className="toolbar">
          <div>
            <h2 id="posted-grades-heading" style={{ margin: 0 }}>
              Posted Grades
            </h2>
            <p className="muted">
              Showing {filteredGrades.length} of {grades.length} entries
            </p>
          </div>
          <input
            type="search"
            className="search-input"
            aria-label="Filter grades by student, subject, or term"
            placeholder="Filter by student or subject..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <p className="muted">Loading grades...</p>
        ) : filteredGrades.length === 0 ? (
          <div className="empty-state">
            {grades.length === 0
              ? 'No grades posted yet. Use the form above to post your first grade.'
              : 'No grades match your search.'}
          </div>
        ) : (
          <div
            className="table-wrapper"
            tabIndex={0}
            role="region"
            aria-labelledby="teacher-table-caption"
          >
            <table className="grades-table">
              <caption id="teacher-table-caption">
                All posted student grades
              </caption>
              <thead>
                <tr>
                  <th scope="col">Student</th>
                  <th scope="col">Subject</th>
                  <th scope="col">Term</th>
                  <th scope="col">Grade</th>
                  <th scope="col">Remarks</th>
                  <th scope="col">Updated</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredGrades.map((grade) => (
                  <tr key={grade.id}>
                    <th scope="row">{grade.studentName}</th>
                    <td data-label="Subject">{grade.subject}</td>
                    <td data-label="Term">{grade.term || '—'}</td>
                    <td data-label="Grade">
                      <span className="score-pill">{grade.score}</span>
                    </td>
                    <td data-label="Remarks">{grade.remarks || '—'}</td>
                    <td data-label="Updated">{formatDate(grade.updatedAt)}</td>
                    <td data-label="Actions">
                      <div className="btn-row">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => startEdit(grade)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDelete(grade)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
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
