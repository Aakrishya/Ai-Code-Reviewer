import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, GitPullRequest, Plus, Minus, GitMerge, Clock, User } from 'lucide-react';
import { reposApi } from '../utils/api';
import Navbar from '../components/Navbar';
import styles from './PullRequests.module.css';

export default function PullRequests() {
  const { owner, repo } = useParams();
  const navigate = useNavigate();
  const [pulls, setPulls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [state, setState] = useState('open');

  useEffect(() => {
    setLoading(true);
    reposApi.listPRs(owner, repo, { state })
      .then((res) => setPulls(res.data.pulls))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [owner, repo, state]);

  const stateColor = { open: 'green', closed: 'red', merged: 'purple' };

  return (
    <div className={styles.page}>
      <Navbar />
      <div className={styles.container}>
        <div className={styles.breadcrumb}>
          <button className="btn btn-ghost" onClick={() => navigate('/dashboard')}>
            <ArrowLeft size={15} /> Repositories
          </button>
          <span className={styles.sep}>/</span>
          <span className={styles.repoName}>{owner}/{repo}</span>
        </div>

        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <GitPullRequest size={22} className={styles.headerIcon} />
            <div>
              <h1 className={styles.title}>Pull Requests</h1>
              <p className={styles.subtitle}>{owner}/{repo}</p>
            </div>
          </div>
          <div className={styles.tabs}>
            {['open', 'closed'].map((tabState) => (
              <button
                key={tabState}
                className={`${styles.tab} ${state === tabState ? styles.tabActive : ''}`}
                onClick={() => setState(tabState)}
              >
                {tabState === 'open' ? <GitPullRequest size={14} /> : <GitMerge size={14} />}
                {tabState.charAt(0).toUpperCase() + tabState.slice(1)}
              </button>
            ))}
          </div>
        </header>

        {loading ? (
          <div className={styles.loadState}>
            <div className="spinner" style={{ width: 28, height: 28 }} />
            <span>Loading pull requests...</span>
          </div>
        ) : pulls.length === 0 ? (
          <div className={styles.empty}>
            <GitPullRequest size={40} className={styles.emptyIcon} />
            <h3>No {state} pull requests</h3>
            <p>When pull requests are opened, they will appear here.</p>
          </div>
        ) : (
          <div className={styles.list}>
            {pulls.map((pr) => (
              <Link
                key={pr.id}
                to={`/repos/${owner}/${repo}/pulls/${pr.number}`}
                className={styles.prCard}
              >
                <div className={styles.prLeft}>
                  <div className={styles.prTop}>
                    {pr.draft && <span className="badge badge-gray">Draft</span>}
                    <h3 className={styles.prTitle}>{pr.title}</h3>
                  </div>
                  <div className={styles.prMeta}>
                    <span className={styles.prNum}>#{pr.number}</span>
                    <span className={styles.metaDot}>|</span>
                    <User size={12} />
                    <span>{pr.user.login}</span>
                    <span className={styles.metaDot}>|</span>
                    <Clock size={12} />
                    <span>{new Date(pr.updatedAt).toLocaleDateString()}</span>
                    <span className={styles.metaDot}>|</span>
                    <span className={styles.branch}>{pr.head.ref} -&gt; {pr.base.ref}</span>
                  </div>
                </div>

                <div className={styles.prRight}>
                  {pr.changedFiles != null && (
                    <div className={styles.stats}>
                      <span className={styles.additions}><Plus size={12} />{pr.additions}</span>
                      <span className={styles.deletions}><Minus size={12} />{pr.deletions}</span>
                      <span className={styles.files}>{pr.changedFiles} files</span>
                    </div>
                  )}
                  <span className={`badge badge-${stateColor[pr.state] || 'gray'}`}>
                    {pr.state}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
