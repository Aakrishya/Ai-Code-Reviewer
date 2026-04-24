import { useState } from 'react';
import { ArrowLeft, Sparkles, AlertTriangle, FileCode } from 'lucide-react';
import { Link } from 'react-router-dom';
import { reviewsApi } from '../utils/api';
import styles from './LocalReviewPage.module.css';

const DEFAULT_CODE = `function login(user, pass) {
  if (user == 'admin') {
    console.log('login attempt');
  }
  return true;
}`;

export default function LocalReviewPage() {
  const [filename, setFilename] = useState('snippet.js');
  const [code, setCode] = useState(DEFAULT_CODE);
  const [loading, setLoading] = useState(false);
  const [review, setReview] = useState(null);

  const runReview = async () => {
    if (!code.trim()) {
      alert('Please paste code first.');
      return;
    }

    setLoading(true);
    setReview(null);

    try {
      const res = await reviewsApi.generateLocal({ filename, code, focusAreas: ['bugs', 'security', 'performance', 'style', 'logic'] });
      setReview(res.data.review);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to run local review');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <div className={styles.headerRow}>
          <Link to="/" className="btn btn-ghost"><ArrowLeft size={14} /> Back</Link>
          <span className={styles.badge}>No GitHub required</span>
        </div>

        <h1 className={styles.title}>Quick Local Code Review</h1>
        <p className={styles.subtitle}>Paste any code snippet and get a free review instantly.</p>

        <div className={styles.formCard}>
          <label className={styles.label}>Filename</label>
          <input value={filename} onChange={(e) => setFilename(e.target.value)} placeholder="snippet.js" />

          <label className={styles.label}>Code</label>
          <textarea
            className={styles.editor}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Paste code here..."
          />

          <button className="btn btn-primary" onClick={runReview} disabled={loading}>
            <Sparkles size={14} /> {loading ? 'Reviewing...' : 'Run Local Review'}
          </button>
        </div>

        {review && (
          <div className={styles.resultCard}>
            <div className={styles.resultTop}>
              <h2>Review Result</h2>
              <span className={styles.score}>Score: {review.score}/100</span>
            </div>
            <p className={styles.summary}>{review.summary}</p>

            {(review.issues || []).length === 0 ? (
              <div className={styles.clean}><FileCode size={16} /> No issues found by local rules.</div>
            ) : (
              <div className={styles.issues}>
                {review.issues.map((issue) => (
                  <div key={issue.id} className={styles.issue}>
                    <div className={styles.issueTitle}><AlertTriangle size={14} /> {issue.title}</div>
                    <div className={styles.issueMeta}>{issue.category} | {issue.severity} | line {issue.line ?? '-'}</div>
                    <p>{issue.description}</p>
                    {issue.suggestion ? <p className={styles.suggestion}>Suggestion: {issue.suggestion}</p> : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
