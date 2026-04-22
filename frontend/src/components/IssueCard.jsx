import { useState } from 'react';
import { ChevronDown, ChevronRight, AlertTriangle, Shield, Zap, Code2, BookOpen, CheckCircle2, FileCode } from 'lucide-react';
import styles from './IssueCard.module.css';

const SEVERITY_CONFIG = {
  critical: { cls: styles.critical, badge: 'badge-red', label: 'Critical' },
  warning:  { cls: styles.warning,  badge: 'badge-yellow', label: 'Warning' },
  suggestion: { cls: styles.suggestion, badge: 'badge-blue', label: 'Suggestion' },
  praise:   { cls: styles.praise,   badge: 'badge-green', label: 'Praise' },
};

const CATEGORY_ICONS = {
  bug: <AlertTriangle size={13} />,
  security: <Shield size={13} />,
  performance: <Zap size={13} />,
  style: <Code2 size={13} />,
  logic: <BookOpen size={13} />,
  test: <CheckCircle2 size={13} />,
  docs: <FileCode size={13} />,
};

export default function IssueCard({ issue, compact = false }) {
  const [expanded, setExpanded] = useState(!compact && issue.severity === 'critical');

  const config = SEVERITY_CONFIG[issue.severity] || SEVERITY_CONFIG.suggestion;

  return (
    <div className={`${styles.card} ${config.cls} ${compact ? styles.compact : ''}`}>
      <button className={styles.header} onClick={() => setExpanded(e => !e)}>
        <div className={styles.left}>
          <div className={styles.chevron}>
            {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </div>
          <span className={`badge ${config.badge}`} style={{ fontSize: '0.7rem', padding: '1px 8px' }}>
            {config.label}
          </span>
          <span className="badge badge-gray" style={{ fontSize: '0.7rem', padding: '1px 8px', display: 'flex', alignItems: 'center', gap: 4 }}>
            {CATEGORY_ICONS[issue.category]}
            {issue.category}
          </span>
          <span className={styles.title}>{issue.title}</span>
        </div>
        {issue.file && (
          <span className={styles.file}>
            {issue.file}{issue.line ? `:${issue.line}` : ''}
          </span>
        )}
      </button>

      {expanded && (
        <div className={styles.body}>
          {issue.description && (
            <p className={styles.description}>{issue.description}</p>
          )}
          {issue.suggestion && (
            <div className={styles.suggestion}>
              <div className={styles.suggestionLabel}>Suggestion</div>
              <p className={styles.suggestionText}>{issue.suggestion}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
