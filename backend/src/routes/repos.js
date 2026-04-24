const express = require('express');
const GitHubService = require('../services/githubService');
const authMiddleware = require('../middleware/auth');
const logger = require('../utils/logger');

const router = express.Router();

function parsePositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
}

router.get('/', authMiddleware, async (req, res) => {
  try {
    const page = parsePositiveInt(req.query.page, 1);
    const perPage = parsePositiveInt(req.query.per_page, 30);
    const sort = req.query.sort || 'updated';

    const github = new GitHubService(req.user.githubToken);
    const repos = await github.listRepositories({ page, perPage, sort });

    return res.json({ repos, page });
  } catch (err) {
    logger.error('List repos error:', err);
    return res.status(500).json({ error: 'Failed to fetch repositories' });
  }
});

router.get('/:owner/:repo/pulls', authMiddleware, async (req, res) => {
  try {
    const { owner, repo } = req.params;
    const state = req.query.state || 'open';
    const page = parsePositiveInt(req.query.page, 1);
    const perPage = parsePositiveInt(req.query.per_page, 20);

    const github = new GitHubService(req.user.githubToken);
    const pulls = await github.listPullRequests(owner, repo, { state, page, perPage });

    return res.json({ pulls, repo: `${owner}/${repo}` });
  } catch (err) {
    logger.error(`List PRs error for ${req.params.owner}/${req.params.repo}:`, err);
    return res.status(500).json({ error: 'Failed to fetch pull requests' });
  }
});

router.get('/:owner/:repo/pulls/:pull_number', authMiddleware, async (req, res) => {
  try {
    const { owner, repo, pull_number: rawPullNumber } = req.params;
    const pullNumber = parsePositiveInt(rawPullNumber, null);

    if (!pullNumber) {
      return res.status(400).json({ error: 'Invalid pull request number' });
    }

    const github = new GitHubService(req.user.githubToken);
    const pr = await github.getPullRequest(owner, repo, pullNumber);

    return res.json(pr);
  } catch (err) {
    logger.error('Get PR error:', err);
    return res.status(500).json({ error: 'Failed to fetch pull request' });
  }
});

module.exports = router;
