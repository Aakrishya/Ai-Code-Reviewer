import { Github, Zap, Shield, GitPullRequest, Star } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../utils/api';
import { useAuth } from '../hooks/useAuth';
import styles from './Landing.module.css';

export default function Landing() {
  const [searchParams] = useSearchParams();
  const { setUser } = useAuth();
  const navigate = useNavigate();

  const authErrorMessage = useMemo(() => {
    const message = searchParams.get('message');
    if (!message) return '';
    if (message === 'oauth_not_configured') {
      return 'GitHub login is not configured yet. Please set real OAuth Client ID and Secret in backend/.env.';
    }
    if (message === 'auth_failed') {
      return 'GitHub login failed. Please check OAuth app settings and callback URL.';
    }
    return 'Authentication could not be completed. Please check backend configuration.';
  }, [searchParams]);

  const handleLogin = () => {
    window.location.href = '/api/auth/github';
  };

  const handleTokenLogin = async () => {
    const token = window.prompt('Paste your GitHub Personal Access Token (repo + read:user scopes):');
    if (!token || !token.trim()) return;

    try {
      const res = await authApi.loginWithToken(token.trim());
      localStorage.setItem('token', res.data.token);
      setUser(res.data.user);
      navigate('/dashboard');
    } catch (err) {
      window.alert(err.response?.data?.error || 'Token login failed. Please verify token scopes.');
    }
  };

  const features = [
    { icon: <Zap size={20} />, title: 'Instant AI Reviews', desc: 'Get line-by-line feedback in seconds with an advanced AI review engine' },
    { icon: <Shield size={20} />, title: 'Security Analysis', desc: 'Automatically detect vulnerabilities and security issues' },
    { icon: <GitPullRequest size={20} />, title: 'GitHub Native', desc: 'Post reviews directly back to your PRs with one click' },
    { icon: <Star size={20} />, title: 'Quality Scoring', desc: 'Get a quality score for every PR with actionable metrics' },
  ];

  return (
    <div className={styles.page}>
      <div className={styles.noise} />

      <nav className={styles.nav}>
        <div className={styles.logo}>
          <span className={styles.logoIcon}>CR</span>
          <span>CodeReview <span className={styles.logoAi}>AI</span></span>
        </div>
      </nav>

      <main className={styles.hero}>
        <div className={styles.pill}>
          <span className={styles.pillDot} /> Enterprise-ready AI review platform
        </div>

        <h1 className={styles.title}>
          Code reviews<br />
          <span className={styles.gradient}>at the speed of thought</span>
        </h1>

        <p className={styles.subtitle}>
          Connect your GitHub repos. Get AI-powered, senior-engineer-quality<br />
          code reviews on every pull request automatically.
        </p>

        <button className={styles.cta} onClick={handleLogin}>
          <Github size={20} />
          Continue with GitHub
        </button>

        <button className="btn btn-secondary" onClick={handleTokenLogin} style={{ marginTop: '0.6rem' }}>
          Login with GitHub Token
        </button>

        <Link to="/quick-review" className="btn btn-secondary" style={{ marginTop: '0.6rem' }}>
          Continue without GitHub
        </Link>

        {authErrorMessage ? (
          <p className={styles.ctaNote} style={{ color: 'var(--red)' }}>{authErrorMessage}</p>
        ) : (
          <p className={styles.ctaNote}>Built for engineering teams and placement-ready demos</p>
        )}

        <div className={styles.features}>
          {features.map((feature) => (
            <div key={feature.title} className={styles.featureCard}>
              <div className={styles.featureIcon}>{feature.icon}</div>
              <div>
                <div className={styles.featureTitle}>{feature.title}</div>
                <div className={styles.featureDesc}>{feature.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}


