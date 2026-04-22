import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { authApi } from '../utils/api';

export default function AuthCallback() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { setUser } = useAuth();

  useEffect(() => {
    const token = params.get('token');
    const error = params.get('message');

    if (error) {
      navigate(`/?error=${error}`);
      return;
    }

    if (token) {
      localStorage.setItem('token', token);
      authApi.getMe()
        .then(res => {
          setUser(res.data);
          navigate('/dashboard');
        })
        .catch(() => navigate('/'));
    } else {
      navigate('/');
    }
  }, []);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 16 }}>
      <div className="spinner" style={{ width: 36, height: 36 }} />
      <p style={{ color: 'var(--text2)', fontSize: '0.9rem' }}>Signing you in...</p>
    </div>
  );
}
