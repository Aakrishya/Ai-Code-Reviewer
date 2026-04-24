const { Octokit } = require('@octokit/rest');
const logger = require('../utils/logger');

class GitHubService {
  constructor(accessToken) {
    this.octokit = new Octokit({ auth: accessToken });
  }

  static async exchangeCodeForToken(code) {
    const axios = require('axios');
    const response = await axios.post(
      'https://github.com/login/oauth/access_token',
      {
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: process.env.GITHUB_REDIRECT_URI,
      },
      { headers: { Accept: 'application/json' } }
    );

    if (response.data.error) {
      throw new Error(response.data.error_description || 'OAuth exchange failed');
    }

    return response.data.access_token;
  }

  async getUser() {
    const { data } = await this.octokit.rest.users.getAuthenticated();
    return {
      id: data.id,
      login: data.login,
      name: data.name,
      email: data.email,
      avatarUrl: data.avatar_url,
      htmlUrl: data.html_url,
      publicRepos: data.public_repos,
      followers: data.followers,
    };
  }

  async listRepositories({ perPage = 30, page = 1, sort = 'updated' } = {}) {
    const { data } = await this.octokit.rest.repos.listForAuthenticatedUser({
      per_page: perPage,
      page,
      sort,
      visibility: 'all',
    });

    return data.map((repo) => ({
      id: repo.id,
      name: repo.name,
      fullName: repo.full_name,
      description: repo.description,
      private: repo.private,
      language: repo.language,
      stargazersCount: repo.stargazers_count,
      updatedAt: repo.updated_at,
      htmlUrl: repo.html_url,
      defaultBranch: repo.default_branch,
    }));
  }

  async listPullRequests(owner, repo, { state = 'open', perPage = 20, page = 1 } = {}) {
    const { data } = await this.octokit.rest.pulls.list({
      owner,
      repo,
      state,
      per_page: perPage,
      page,
      sort: 'updated',
      direction: 'desc',
    });

    return data.map((pr) => ({
      id: pr.id,
      number: pr.number,
      title: pr.title,
      body: pr.body,
      state: pr.state,
      draft: pr.draft,
      user: {
        login: pr.user.login,
        avatarUrl: pr.user.avatar_url,
      },
      createdAt: pr.created_at,
      updatedAt: pr.updated_at,
      htmlUrl: pr.html_url,
      // The pull list API does not always include full stat fields.
      additions: pr.additions ?? null,
      deletions: pr.deletions ?? null,
      changedFiles: pr.changed_files ?? null,
      base: { ref: pr.base.ref },
      head: { ref: pr.head.ref },
    }));
  }

  async getPullRequest(owner, repo, pullNumber) {
    const [prResponse, filesResponse] = await Promise.all([
      this.octokit.rest.pulls.get({ owner, repo, pull_number: pullNumber }),
      this.octokit.rest.pulls.listFiles({ owner, repo, pull_number: pullNumber, per_page: 100 }),
    ]);

    const pr = prResponse.data;
    const files = filesResponse.data;

    return {
      id: pr.id,
      number: pr.number,
      title: pr.title,
      body: pr.body,
      state: pr.state,
      draft: pr.draft,
      user: { login: pr.user.login, avatarUrl: pr.user.avatar_url },
      createdAt: pr.created_at,
      updatedAt: pr.updated_at,
      htmlUrl: pr.html_url,
      additions: pr.additions,
      deletions: pr.deletions,
      changedFiles: pr.changed_files,
      base: { ref: pr.base.ref, sha: pr.base.sha },
      head: { ref: pr.head.ref, sha: pr.head.sha },
      files: files.map((file) => ({
        filename: file.filename,
        status: file.status,
        additions: file.additions,
        deletions: file.deletions,
        changes: file.changes,
        patch: file.patch || null,
        blobUrl: file.blob_url,
      })),
    };
  }

  async createReviewComment(owner, repo, pullNumber, { body, commitId, path, line, side = 'RIGHT' }) {
    const { data } = await this.octokit.rest.pulls.createReviewComment({
      owner,
      repo,
      pull_number: pullNumber,
      body,
      commit_id: commitId,
      path,
      line,
      side,
    });

    return data;
  }

  async submitReview(owner, repo, pullNumber, { commitId, body, event = 'COMMENT', comments = [] }) {
    const { data } = await this.octokit.rest.pulls.createReview({
      owner,
      repo,
      pull_number: pullNumber,
      commit_id: commitId,
      body,
      event,
      comments,
    });

    logger.info(`Review submitted on PR #${pullNumber} in ${owner}/${repo}`);
    return data;
  }

  async getReviews(owner, repo, pullNumber) {
    const { data } = await this.octokit.rest.pulls.listReviews({
      owner,
      repo,
      pull_number: pullNumber,
    });

    return data;
  }

  async createIssueComment(owner, repo, issueNumber, body) {
    const { data } = await this.octokit.rest.issues.createComment({
      owner,
      repo,
      issue_number: issueNumber,
      body,
    });

    return data;
  }

  static verifyWebhookSignature(payload, signature) {
    const crypto = require('crypto');
    const secret = process.env.GITHUB_WEBHOOK_SECRET;

    if (!secret || !signature || !signature.startsWith('sha256=')) {
      return false;
    }

    const hmac = crypto.createHmac('sha256', secret);
    const digest = `sha256=${hmac.update(payload).digest('hex')}`;

    const expected = Buffer.from(digest, 'utf8');
    const provided = Buffer.from(signature, 'utf8');

    if (expected.length !== provided.length) {
      return false;
    }

    return crypto.timingSafeEqual(expected, provided);
  }
}

module.exports = GitHubService;
