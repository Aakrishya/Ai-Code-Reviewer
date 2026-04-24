const express = require('express');
const jwt = require('jsonwebtoken');
const GitHubService = require('../services/githubService');
const authMiddleware = require('../middleware/auth');
const logger = require('../utils/logger');

const router = express.Router();

function isPlaceholder(value = '') {
  const normalized = String(value).trim().toLowerCase();
  return !normalized
    || normalized.includes('your_github_client_id')
    || normalized.includes('your_github_client_secret')
    || normalized.includes('your_github')
    || normalized === 'changeme';
}

router.get('/github', (req, res) => {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
  const clientId = process.env.GITHUB_CLIENT_ID;
  const redirectUri = process.env.GITHUB_REDIRECT_URI;

  if (isPlaceholder(clientId) || !redirectUri) {
    logger.warn('GitHub OAuth not configured correctly');
    return res.redirect(`${frontendUrl}/auth/error?message=oauth_not_configured`);
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: 'repo read:user user:email',
    state: Math.random().toString(36).slice(2),
  });

  return res.redirect(`https://github.com/login/oauth/authorize?${params}`);
});

router.get('/github/callback', async (req, res) => {
  const { code, error } = req.query;
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';

  if (error) {
    logger.warn(`GitHub OAuth error: ${error}`);
    return res.redirect(`${frontendUrl}/auth/error?message=${error}`);
  }

  if (!code) {
    return res.redirect(`${frontendUrl}/auth/error?message=no_code`);
  }

  if (!process.env.JWT_SECRET) {
    logger.error('JWT_SECRET is not configured');
    return res.redirect(`${frontendUrl}/auth/error?message=server_misconfigured`);
  }

  try {
    const githubToken = await GitHubService.exchangeCodeForToken(code);
    const githubService = new GitHubService(githubToken);
    const user = await githubService.getUser();

    const jwtPayload = {
      userId: user.id,
      login: user.login,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl,
      githubToken,
    };

    const token = jwt.sign(jwtPayload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    });

    logger.info(`User ${user.login} authenticated successfully`);
    return res.redirect(`${frontendUrl}/auth/callback?token=${token}`);
  } catch (err) {
    logger.error('GitHub callback error:', err);
    return res.redirect(`${frontendUrl}/auth/error?message=auth_failed`);
  }
});

router.post('/github/token', async (req, res) => {
  const { githubToken } = req.body || {};

  if (!githubToken || !String(githubToken).trim()) {
    return res.status(400).json({ error: 'githubToken is required' });
  }

  if (!process.env.JWT_SECRET) {
    logger.error('JWT_SECRET is not configured');
    return res.status(500).json({ error: 'Server auth configuration error' });
  }

  try {
    const githubService = new GitHubService(String(githubToken).trim());
    const user = await githubService.getUser();

    const jwtPayload = {
      userId: user.id,
      login: user.login,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl,
      githubToken: String(githubToken).trim(),
    };

    const token = jwt.sign(jwtPayload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    });

    logger.info(`User ${user.login} authenticated using personal access token`);
    return res.json({ token, user: { userId: user.id, login: user.login, name: user.name, email: user.email, avatarUrl: user.avatarUrl } });
  } catch (err) {
    logger.warn(`GitHub token login failed: ${err.message}`);
    return res.status(401).json({ error: 'Invalid GitHub token or insufficient scopes' });
  }
});

router.get('/me', authMiddleware, (req, res) => {
  const { userId, login, name, email, avatarUrl } = req.user;
  res.json({ userId, login, name, email, avatarUrl });
});

router.post('/logout', authMiddleware, (req, res) => {
  logger.info(`User ${req.user.login} logged out`);
  res.json({ message: 'Logged out successfully' });
});

module.exports = router;
