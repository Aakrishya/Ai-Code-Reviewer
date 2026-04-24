import { useNavigate } from 'react-router-dom';
import { LogOut, LayoutDashboard } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import styles from './Navbar.module.css';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <nav className={styles.nav}>
      <button className={styles.logo} onClick={() => navigate('/dashboard')}>
        <span className={styles.logoIcon}>CR</span>
        <span>CodeReview <span className={styles.ai}>AI</span></span>
      </button>

      <div className={styles.right}>
        <button className="btn btn-ghost" onClick={() => navigate('/dashboard')} style={{ fontSize: '0.82rem' }}>
          <LayoutDashboard size={15} /> Dashboard
        </button>
        {user && (
          <div className={styles.user}>
            <img src={user.avatarUrl} alt={user.login} className={styles.avatar} />
            <span className={styles.login}>{user.login}</span>
          </div>
        )}
        <button className="btn btn-ghost" onClick={logout} style={{ fontSize: '0.82rem', color: 'var(--text3)' }}>
          <LogOut size={14} />
        </button>
      </div>
    </nav>
  );
}
