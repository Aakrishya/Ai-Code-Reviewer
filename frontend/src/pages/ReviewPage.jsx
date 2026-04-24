import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Sparkles, ExternalLink, Plus, Minus,
  AlertTriangle, Shield, Zap, Code2, BookOpen,
  CheckCircle2, XCircle, MessageSquare, Send, RefreshCw,
  ChevronDown, ChevronRight, FileCode, BarChart2, ThumbsUp
} from 'lucide-react';
import { reposApi, reviewsApi } from '../utils/api';
import Navbar from '../components/Navbar';
import ReviewScore from '../components/ReviewScore';
import IssueCard from '../components/IssueCard';
import MetricsChart from '../components/MetricsChart';
import styles from './ReviewPage.module.css';

const CATEGORY_ICONS = {
  bug: <AlertTriangle size={13} />,
  security: <Shield size={13} />,
  performance: <Zap size={13} />,
  style: <Code2 size={13} />,
  logic: <BookOpen size={13} />,
  test: <CheckCircle2 size={13} />,
  docs: <FileCode size={13} />,
};

const SEVERITY_ORDER = { critical: 0, warning: 1, suggestion: 2, praise: 3 };

export default function ReviewPage() {
  const { owner, repo, number } = useParams();
  const navigate = useNavigate();

  const [pr, setPr] = useState(null);
  const [review, setReview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [prLoading, setPrLoading] = useState(true);
  const [postToGitHub, setPostToGitHub] = useState(false);
  const [focusAreas, setFocusAreas] = useState(['bugs', 'security', 'performance', 'style', 'logic']);
  const [activeTab, setActiveTab] = useState('issues');
  const [filterSeverity, setFilterSeverity] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [expandedFiles, setExpandedFiles] = useState(new Set());
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    reposApi.getPR(owner, repo, number)
      .then(res => setPr(res.data))
      .catch(console.error)
      .finally(() => setPrLoading(false));
  }, [owner, repo, number]);

  const handleGenerateReview = async () => {
    setLoading(true);
    setReview(null);
    try {
      const res = await reviewsApi.generate(owner, repo, number, {
        focusAreas,
        postToGitHub,
      });
      setReview(res.data.review);
      setActiveTab('issues');
    } catch (err) {
      alert('Failed to generate review: ' + (err.response?.data?.error || err.message));
    } finally {
      setLoading(false);
    }
  };

  const handlePostToGitHub = async () => {
    if (!review) return;
    setPosting(true);
    try {
      await reviewsApi.generate(owner, repo, number, {
        focusAreas,
        postToGitHub: true,
      });
      alert('Review posted to GitHub successfully!');
    } catch (err) {
      alert('Failed to post to GitHub: ' + (err.response?.data?.error || err.message));
    } finally {
      setPosting(false);
    }
  };

  const filteredIssues = (review?.issues || [])
    .filter(issue => filterSeverity === 'all' || issue.severity === filterSeverity)
    .filter(issue => filterCategory === 'all' || issue.category === filterCategory)
    .sort((a, b) => (SEVERITY_ORDER[a.severity] ?? 99) - (SEVERITY_ORDER[b.severity] ?? 99));

  const toggleFile = (filename) => {
    setExpandedFiles(prev => {
      const next = new Set(prev);
      next.has(filename) ? next.delete(filename) : next.add(filename);
      return next;
    });
  };

  const verdictConfig = {
    approve: { label: 'Approve', icon: <CheckCircle2 size={16} />, cls: styles.verdictApprove },
    request_changes: { label: 'Request Changes', icon: <XCircle size={16} />, cls: styles.verdictRequest },
    comment: { label: 'Comment', icon: <MessageSquare size={16} />, cls: styles.verdictComment },
  };

  if (prLoading) {
    return (
      <div className={styles.page}>
        <Navbar />
        <div className={styles.loadState}><div className="spinner" style={{ width: 32, height: 32 }} /><span>Loading PR...</span></div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <Navbar />
      <div className={styles.container}>

        {/* Breadcrumb */}
        <div className={styles.breadcrumb}>
          <button className="btn btn-ghost" onClick={() => navigate(`/repos/${owner}/${repo}/pulls`)}>
            <ArrowLeft size={15} /> {owner}/{repo}
          </button>
          <span className={styles.sep}>/</span>
          <span className={styles.crumbText}>PR #{number}</span>
        </div>

        {/* PR Header */}
        {pr && (
          <div className={styles.prHeader}>
            <div className={styles.prHeaderLeft}>
              <div className={styles.prMeta}>
                <span className="badge badge-green">
                  <span style={{ width: 6, height: 6, background: 'currentColor', borderRadius: '50%', display: 'inline-block' }} />
                  {pr.state}
                </span>
                <span className={styles.prNum}>#{pr.number}</span>
              </div>
              <h1 className={styles.prTitle}>{pr.title}</h1>
              <div className={styles.prSubMeta}>
                <img src={pr.user?.avatarUrl} alt="" className={styles.avatar} />
                <span>{pr.user?.login}</span>
                <span className={styles.metaDot}>·</span>
                <span>{pr.head?.ref} → {pr.base?.ref}</span>
                <span className={styles.metaDot}>·</span>
                <span className={styles.statGreen}><Plus size={12} />{pr.additions}</span>
                <span className={styles.statRed}><Minus size={12} />{pr.deletions}</span>
                <span className={styles.statGray}>{pr.changedFiles} files</span>
                <a href={pr.htmlUrl} target="_blank" rel="noreferrer" className={styles.ghLink}>
                  <ExternalLink size={13} /> View on GitHub
                </a>
              </div>
            </div>
          </div>
        )}

        <div className={styles.layout}>
          {/* Left: Controls + Review */}
          <div className={styles.main}>

            {/* Generate Panel */}
            <div className={styles.generatePanel}>
              <div className={styles.generateHeader}>
                <Sparkles size={18} className={styles.sparkle} />
                <div>
                  <h2 className={styles.generateTitle}>AI Code Review</h2>
                  <p className={styles.generateSub}>The AI engine will analyze every changed file and provide detailed feedback</p>
                </div>
              </div>

              <div className={styles.focusSection}>
                <p className={styles.focusLabel}>Focus areas</p>
                <div className={styles.focusChips}>
                  {['bugs', 'security', 'performance', 'style', 'logic', 'test', 'docs'].map(area => (
                    <button
                      key={area}
                      className={`${styles.chip} ${focusAreas.includes(area) ? styles.chipActive : ''}`}
                      onClick={() => setFocusAreas(prev =>
                        prev.includes(area) ? prev.filter(a => a !== area) : [...prev, area]
                      )}
                    >
                      {CATEGORY_ICONS[area]}
                      {area}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.generateActions}>
                <label className={styles.checkLabel}>
                  <input
                    type="checkbox"
                    checked={postToGitHub}
                    onChange={e => setPostToGitHub(e.target.checked)}
                    className={styles.check}
                  />
                  Post review to GitHub
                </label>
                <button
                  className={`btn btn-primary ${styles.generateBtn}`}
                  onClick={handleGenerateReview}
                  disabled={loading || focusAreas.length === 0}
                >
                  {loading ? (
                    <><div className="spinner" style={{ width: 16, height: 16, borderColor: 'rgba(255,255,255,0.3)', borderTopColor: '#fff' }} />Analyzing...</>
                  ) : (
                    <><Sparkles size={15} />Generate Review</>
                  )}
                </button>
              </div>
            </div>

            {/* Review Results */}
            {loading && (
              <div className={styles.analyzing}>
                <div className={styles.analyzeAnim}>
                  <Sparkles size={24} />
                </div>
                <h3>Analyzing your code...</h3>
                <p>The review engine is reading changed files and building a comprehensive report.</p>
                <div className={styles.analyzeSteps}>
                  {['Reading diff files', 'Checking for bugs & security issues', 'Analyzing performance', 'Building feedback'].map((s, i) => (
                    <div key={s} className={styles.analyzeStep} style={{ animationDelay: `${i * 0.4}s` }}>
                      <div className={styles.analyzeStepDot} />
                      {s}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {review && !loading && (
              <div className={`${styles.reviewResults} fade-in`}>

                {/* Verdict Banner */}
                <div className={`${styles.verdict} ${verdictConfig[review.verdict]?.cls}`}>
                  <div className={styles.verdictLeft}>
                    {verdictConfig[review.verdict]?.icon}
                    <span className={styles.verdictLabel}>{verdictConfig[review.verdict]?.label}</span>
                    <span className={styles.verdictSummary}>{review.summary}</span>
                  </div>
                  <button
                    className="btn btn-secondary"
                    onClick={handlePostToGitHub}
                    disabled={posting}
                    style={{ fontSize: '0.8rem', padding: '0.45rem 0.9rem' }}
                  >
                    {posting ? <div className="spinner" style={{ width: 14, height: 14 }} /> : <Send size={13} />}
                    Post to GitHub
                  </button>
                </div>
                {review.scoreReason ? (
                  <div className="badge badge-blue" style={{ marginBottom: '0.75rem', fontSize: '0.8rem' }}>
                    Why this score: {review.scoreReason}
                  </div>
                ) : null}

                {/* Tabs */}
                <div className={styles.tabs}>
                  {[
                    { id: 'issues', label: `Issues (${review.issues?.length || 0})`, icon: <AlertTriangle size={14} /> },
                    { id: 'metrics', label: 'Metrics', icon: <BarChart2 size={14} /> },
                    { id: 'files', label: `Files (${pr?.files?.length || 0})`, icon: <FileCode size={14} /> },
                  ].map(tab => (
                    <button
                      key={tab.id}
                      className={`${styles.tab} ${activeTab === tab.id ? styles.tabActive : ''}`}
                      onClick={() => setActiveTab(tab.id)}
                    >
                      {tab.icon}{tab.label}
                    </button>
                  ))}
                </div>

                {/* Issues Tab */}
                {activeTab === 'issues' && (
                  <div>
                    <div className={styles.filters}>
                      <select value={filterSeverity} onChange={e => setFilterSeverity(e.target.value)} style={{ fontSize: '0.8rem', padding: '0.4rem 1.8rem 0.4rem 0.7rem' }}>
                        <option value="all">All severities</option>
                        <option value="critical">Critical</option>
                        <option value="warning">Warning</option>
                        <option value="suggestion">Suggestion</option>
                      </select>
                      <select value={filterCategory} onChange={e => setFilterCategory(e.target.value)} style={{ fontSize: '0.8rem', padding: '0.4rem 1.8rem 0.4rem 0.7rem' }}>
                        <option value="all">All categories</option>
                        {['bug', 'security', 'performance', 'style', 'logic', 'test', 'docs'].map(c => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                      <span className={styles.issueCount}>{filteredIssues.length} issues</span>
                    </div>

                    {filteredIssues.length === 0 ? (
                      <div className={styles.noIssues}>
                        <ThumbsUp size={32} />
                        <p>No issues found with current filters!</p>
                      </div>
                    ) : (
                      <div className={styles.issueList}>
                        {filteredIssues.map(issue => (
                          <IssueCard key={issue.id} issue={issue} />
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Metrics Tab */}
                {activeTab === 'metrics' && (
                  <div className={styles.metricsTab}>
                    <MetricsChart metrics={review.metrics} score={review.score} />
                    {review.overallFeedback && (
                      <div className={styles.feedback}>
                        <h3 className={styles.feedbackTitle}>Overall Feedback</h3>
                        <p className={styles.feedbackText}>{review.overallFeedback}</p>
                      </div>
                    )}
                    {review.highlights?.length > 0 && (
                      <div className={styles.highlights}>
                        <h3 className={styles.feedbackTitle}>Highlights</h3>
                        {review.highlights.map((h, i) => (
                          <div key={i} className={`${styles.highlight} ${h.type === 'positive' ? styles.highlightPos : styles.highlightNeg}`}>
                            {h.type === 'positive' ? <ThumbsUp size={14} /> : <AlertTriangle size={14} />}
                            {h.text}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Files Tab */}
                {activeTab === 'files' && pr?.files && (
                  <div className={styles.fileList}>
                    {pr.files.map(file => {
                      const fileIssues = review.issues?.filter(i => i.file === file.filename) || [];
                      const isExpanded = expandedFiles.has(file.filename);
                      return (
                        <div key={file.filename} className={styles.fileItem}>
                          <button className={styles.fileHeader} onClick={() => toggleFile(file.filename)}>
                            <div className={styles.fileLeft}>
                              {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                              <FileCode size={14} className={styles.fileIcon} />
                              <span className={styles.fileName}>{file.filename}</span>
                              {fileIssues.length > 0 && (
                                <span className="badge badge-yellow" style={{ fontSize: '0.7rem', padding: '1px 7px' }}>
                                  {fileIssues.length} issues
                                </span>
                              )}
                              {review.praisedFiles?.includes(file.filename) && (
                                <span className="badge badge-green" style={{ fontSize: '0.7rem', padding: '1px 7px' }}>
                                  <ThumbsUp size={10} /> praised
                                </span>
                              )}
                            </div>
                            <div className={styles.fileStats}>
                              <span className={styles.fileAdd}>+{file.additions}</span>
                              <span className={styles.fileDel}>-{file.deletions}</span>
                              <span className={`badge ${file.status === 'added' ? 'badge-green' : file.status === 'removed' ? 'badge-red' : 'badge-gray'}`} style={{ fontSize: '0.7rem' }}>
                                {file.status}
                              </span>
                            </div>
                          </button>

                          {isExpanded && file.patch && (
                            <div className={styles.patchView}>
                              <pre className={styles.patch}>{file.patch}</pre>
                              {fileIssues.length > 0 && (
                                <div className={styles.fileIssues}>
                                  {fileIssues.map(issue => <IssueCard key={issue.id} issue={issue} compact />)}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Sidebar */}
          <aside className={styles.sidebar}>
            {review && (
              <>
                <ReviewScore score={review.score} verdict={review.verdict} />
                <div className={styles.sideCard}>
                  <h3 className={styles.sideTitle}>Issue Breakdown</h3>
                  {Object.entries(review.metrics || {}).map(([k, v]) => (
                    <div key={k} className={styles.metricRow}>
                      <div className={styles.metricLabel}>
                        {CATEGORY_ICONS[k]}
                        <span>{k}</span>
                      </div>
                      <div className={styles.metricBar}>
                        <div
                          className={styles.metricFill}
                          style={{ width: `${Math.min(100, v * 20)}%`, background: v > 3 ? 'var(--red)' : v > 1 ? 'var(--yellow)' : 'var(--green)' }}
                        />
                      </div>
                      <span className={styles.metricCount}>{v}</span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {pr && (
              <div className={styles.sideCard}>
                <h3 className={styles.sideTitle}>PR Details</h3>
                <div className={styles.prDetails}>
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>Author</span>
                    <div className={styles.detailVal}>
                      <img src={pr.user?.avatarUrl} alt="" style={{ width: 18, height: 18, borderRadius: '50%' }} />
                      {pr.user?.login}
                    </div>
                  </div>
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>Files</span>
                    <span className={styles.detailVal}>{pr.changedFiles}</span>
                  </div>
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>Changes</span>
                    <span className={styles.detailVal}>
                      <span style={{ color: 'var(--green)' }}>+{pr.additions}</span>
                      {' / '}
                      <span style={{ color: 'var(--red)' }}>-{pr.deletions}</span>
                    </span>
                  </div>
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>Branch</span>
                    <span className={styles.detailVal} style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}>{pr.head?.ref}</span>
                  </div>
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}

