const express = require('express');
const GitHubService = require('../services/githubService');
const aiReviewService = require('../services/aiReviewService');
const logger = require('../utils/logger');

const router = express.Router();

router.post('/github', async (req, res) => {
  const signature = req.headers['x-hub-signature-256'];
  const event = req.headers['x-github-event'];

  const rawPayload = Buffer.isBuffer(req.body)
    ? req.body
    : Buffer.from(JSON.stringify(req.body || {}), 'utf8');

  if (process.env.GITHUB_WEBHOOK_SECRET) {
    if (!signature) {
      return res.status(401).json({ error: 'Missing signature' });
    }

    const isValid = GitHubService.verifyWebhookSignature(rawPayload, signature);
    if (!isValid) {
      logger.warn('Invalid webhook signature received');
      return res.status(401).json({ error: 'Invalid signature' });
    }
  }

  res.status(200).json({ received: true });

  try {
    const payload = JSON.parse(rawPayload.toString('utf8'));

    if (event !== 'pull_request') {
      return;
    }

    const { action, pull_request: pr, repository } = payload;
    if (!['opened', 'synchronize'].includes(action)) {
      return;
    }

    logger.info(`Webhook: PR #${pr.number} ${action} in ${repository.full_name}`);

    const autoReviewToken = process.env.AUTO_REVIEW_GITHUB_TOKEN;
    if (!autoReviewToken) {
      logger.info('AUTO_REVIEW_GITHUB_TOKEN not set, skipping auto-review');
      return;
    }

    const [owner, repo] = repository.full_name.split('/');
    const github = new GitHubService(autoReviewToken);

    const fullPR = await github.getPullRequest(owner, repo, pr.number);
    const review = await aiReviewService.reviewPullRequest(fullPR);

    const issueCount = Object.values(review.metrics || {}).reduce((sum, value) => sum + value, 0);
    const body = `## Automated AI Review

${review.summary}

**Score**: ${review.score}/100 | **Issues**: ${issueCount} found

${review.overallFeedback}

View the full review in the AI Code Reviewer app.`;

    await github.createIssueComment(owner, repo, pr.number, body);
    logger.info(`Auto-review posted for PR #${pr.number}`);
  } catch (err) {
    logger.error('Webhook processing error:', err);
  }
});

module.exports = router;
