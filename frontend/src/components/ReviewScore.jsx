import styles from './ReviewScore.module.css';

export default function ReviewScore({ score, verdict }) {
  const r = 36;
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (score / 100) * circumference;

  const color = score >= 80 ? 'var(--green)' : score >= 60 ? 'var(--yellow)' : 'var(--red)';
  const label = score >= 80 ? 'Excellent' : score >= 60 ? 'Good' : score >= 40 ? 'Needs Work' : 'Critical Issues';

  return (
    <div className={styles.card}>
      <h3 className={styles.title}>Quality Score</h3>
      <div className={styles.scoreWrap}>
        <svg width="100" height="100" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r={r} fill="none" stroke="var(--bg3)" strokeWidth="7" />
          <circle
            cx="50" cy="50" r={r} fill="none"
            stroke={color} strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            transform="rotate(-90 50 50)"
            style={{ transition: 'stroke-dashoffset 1s ease' }}
          />
          <text x="50" y="46" textAnchor="middle" fill={color} fontSize="20" fontWeight="700" fontFamily="'Syne', sans-serif">{score}</text>
          <text x="50" y="60" textAnchor="middle" fill="var(--text3)" fontSize="9" fontFamily="'DM Sans', sans-serif">/100</text>
        </svg>
        <div className={styles.scoreInfo}>
          <div className={styles.scoreLabel} style={{ color }}>{label}</div>
          <div className={styles.verdictLabel}>{verdict?.replace('_', ' ')}</div>
        </div>
      </div>
    </div>
  );
}
