import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, GitFork, Star, Lock, Globe, RefreshCw, ChevronRight } from 'lucide-react';
import { reposApi } from '../utils/api';
import { useAuth } from '../hooks/useAuth';
import Navbar from '../components/Navbar';
import styles from './Dashboard.module.css';

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [repos, setRepos] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('updated');

  const fetchRepos = async () => {
    setLoading(true);
    try {
      const res = await reposApi.list({ sort, per_page: 50 });
      setRepos(res.data.repos);
      setFiltered(res.data.repos);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchRepos(); }, [sort]);

  useEffect(() => {
    const q = search.toLowerCase();
    setFiltered(repos.filter(r =>
      r.name.toLowerCase().includes(q) ||
      (r.description || '').toLowerCase().includes(q)
    ));
  }, [search, repos]);

  const handleRepoClick = (repo) => {
    const [owner, name] = repo.fullName.split('/');
    navigate(`/repos/${owner}/${name}/pulls`);
  };

  const langColor = {
    JavaScript: '#f1e05a', TypeScript: '#3178c6', Python: '#3572a5',
    Java: '#b07219', Go: '#00add8', Rust: '#dea584', CSS: '#563d7c',
    HTML: '#e34c26', Ruby: '#701516', PHP: '#4f5d95', 'C++': '#f34b7d',
  };

  return (
    <div className={styles.page}>
      <Navbar />
      <div className={styles.container}>
        <header className={styles.header}>
          <div>
            <h1 className={styles.title}>Your Repositories</h1>
            <p className={styles.subtitle}>Select a repo to review its pull requests</p>
          </div>
          <button className="btn btn-secondary" onClick={fetchRepos}>
            <RefreshCw size={15} />
            Refresh
          </button>
        </header>

        <div className={styles.controls}>
          <div className={styles.searchWrap}>
            <Search size={15} className={styles.searchIcon} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search repositories..."
              className={styles.searchInput}
            />
          </div>
          <select value={sort} onChange={e => setSort(e.target.value)} className={styles.select}>
            <option value="updated">Recently updated</option>
            <option value="created">Recently created</option>
            <option value="pushed">Recently pushed</option>
            <option value="full_name">Name</option>
          </select>
        </div>

        {loading ? (
          <div className={styles.loadState}>
            <div className="spinner" style={{ width: 28, height: 28 }} />
            <span>Loading repositories...</span>
          </div>
        ) : (
          <>
            <p className={styles.count}>{filtered.length} repositories</p>
            <div className={styles.grid}>
              {filtered.map(repo => (
                <button key={repo.id} className={styles.repoCard} onClick={() => handleRepoClick(repo)}>
                  <div className={styles.repoTop}>
                    <div className={styles.repoName}>
                      {repo.private ? <Lock size={13} className={styles.lockIcon} /> : <Globe size={13} className={styles.globeIcon} />}
                      <span className={styles.repoOwner}>{repo.fullName.split('/')[0]}/</span>
                      <span className={styles.repoNameText}>{repo.name}</span>
                    </div>
                    <ChevronRight size={15} className={styles.arrow} />
                  </div>

                  {repo.description && (
                    <p className={styles.repoDesc}>{repo.description}</p>
                  )}

                  <div className={styles.repoMeta}>
                    {repo.language && (
                      <span className={styles.lang}>
                        <span className={styles.langDot} style={{ background: langColor[repo.language] || '#888' }} />
                        {repo.language}
                      </span>
                    )}
                    <span className={styles.metaItem}>
                      <Star size={12} /> {repo.stargazersCount}
                    </span>
                    <span className={styles.metaItem}>
                      <GitFork size={12} /> {new Date(repo.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
