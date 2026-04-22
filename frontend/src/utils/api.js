import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 120000, // 2 min for AI review calls
});

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 globally
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/';
    }
    return Promise.reject(err);
  }
);

export const authApi = {
  getLoginUrl: () => '/api/auth/github',
  loginWithToken: (githubToken) => api.post('/auth/github/token', { githubToken }),
  getMe: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
};

export const reposApi = {
  list: (params) => api.get('/repos', { params }),
  listPRs: (owner, repo, params) => api.get(`/repos/${owner}/${repo}/pulls`, { params }),
  getPR: (owner, repo, number) => api.get(`/repos/${owner}/${repo}/pulls/${number}`),
};

export const reviewsApi = {
  generate: (owner, repo, number, body) =>
    api.post(`/reviews/${owner}/${repo}/pulls/${number}/review`, body),
  generateLocal: (body) =>
    api.post('/reviews/local', body),
  summarize: (owner, repo, number) =>
    api.post(`/reviews/${owner}/${repo}/pulls/${number}/summarize`),
  getHistory: (owner, repo, number) =>
    api.get(`/reviews/${owner}/${repo}/pulls/${number}/history`),
};

export default api;
