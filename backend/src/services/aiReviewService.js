const axios = require('axios');
const crypto = require('crypto');
const NodeCache = require('node-cache');
const logger = require('../utils/logger');

const reviewCache = new NodeCache({ stdTTL: 3600, checkperiod: 600 });

const DEFAULT_METRICS = {
  bugs: 0,
  security: 0,
  performance: 0,
  style: 0,
  logic: 0,
};

const ALLOWED_VERDICTS = new Set(['approve', 'request_changes', 'comment']);
const ALLOWED_SEVERITIES = new Set(['critical', 'warning', 'suggestion', 'praise']);
const ALLOWED_CATEGORIES = new Set(['bug', 'security', 'performance', 'style', 'logic', 'test', 'docs']);

const FOCUS_TO_CATEGORY = {
  bugs: 'bug',
  security: 'security',
  performance: 'performance',
  style: 'style',
  logic: 'logic',
  test: 'test',
  docs: 'docs',
};

const LOCAL_RULES = [
  {
    regex: /(eval\s*\(|new\s+Function\s*\(|exec\s*\()/,
    severity: 'critical',
    category: 'security',
    title: 'Dynamic code execution risk',
    description: 'Dynamic execution can introduce remote code execution vulnerabilities if inputs are not strictly controlled.',
    suggestion: 'Avoid runtime code evaluation. Prefer explicit function mappings and validated inputs.',
  },
  {
    regex: /(password|secret|token|api[_-]?key)\s*[:=]\s*['"`][^'"`]{4,}/i,
    severity: 'warning',
    category: 'security',
    title: 'Possible hardcoded credential',
    description: 'A potential credential value appears in code. This can leak secrets through version control.',
    suggestion: 'Move secrets to environment variables and rotate exposed credentials.',
  },
  {
    regex: /console\.log\s*\(/,
    severity: 'suggestion',
    category: 'style',
    title: 'Debug logging in committed code',
    description: 'Debug logs can add noise and leak runtime data in production logs.',
    suggestion: 'Use structured logging behind environment-based log levels.',
  },
  {
    regex: /\bvar\b\s+/,
    severity: 'suggestion',
    category: 'style',
    title: 'Use let/const instead of var',
    description: 'var has function scope and can cause accidental reassignments or hoisting confusion.',
    suggestion: 'Prefer const by default; use let only when reassignment is required.',
  },
  {
    regex: /\bif\s*\([^\n)]*==[^=][^\n)]*\)/,
    severity: 'warning',
    category: 'logic',
    title: 'Loose equality may cause coercion bugs',
    description: 'Using == can produce unexpected truthy/falsey behavior due to type coercion.',
    suggestion: 'Prefer strict equality operators (=== and !==) unless coercion is intentional.',
  },
  {
    regex: /setTimeout\s*\([^,]+,\s*0\s*\)/,
    severity: 'suggestion',
    category: 'performance',
    title: 'Immediate timeout scheduling',
    description: 'setTimeout(..., 0) may produce extra event-loop churn and is often avoidable.',
    suggestion: 'Consider queueMicrotask, requestAnimationFrame, or direct async flow where appropriate.',
  },
  {
    regex: /\b(TODO|FIXME)\b/i,
    severity: 'suggestion',
    category: 'docs',
    title: 'Pending TODO/FIXME in production code',
    description: 'Outstanding TODO/FIXME comments can indicate incomplete behavior or hidden technical debt.',
    suggestion: 'Create a tracked issue reference or resolve the TODO before merge.',
  },
];

class AIReviewService {
  constructor() {
    this.apiKey = process.env.ANTHROPIC_API_KEY;
    this.model = process.env.ANTHROPIC_MODEL || 'claude-3-5-sonnet-latest';
    this.baseUrl = 'https://api.anthropic.com/v1/messages';
  }

  async reviewPullRequest(pr, options = {}) {
    const { focusAreas = ['bugs', 'security', 'performance', 'style', 'logic'] } = options;

    const cacheKey = `review_${pr.id}_${pr.head?.sha}_${(focusAreas || []).join(',')}`;
    const cached = reviewCache.get(cacheKey);
    if (cached) {
      logger.info(`Cache hit for PR #${pr.number}`);
      return cached;
    }

    const reviewableFiles = (pr.files || []).filter((file) => this._isReviewableFile(file.filename));
    if (reviewableFiles.length === 0) {
      return this._emptyReview('No reviewable code files found in this PR.');
    }

    let parsed;

    if (!this.apiKey) {
      logger.info(`Using local free review mode for PR #${pr.number}`);
      parsed = this._generateLocalReview(pr, reviewableFiles, focusAreas);
    } else {
      const diffSummary = this._buildDiffSummary(reviewableFiles);
      const prompt = this._buildReviewPrompt(pr, diffSummary, focusAreas);

      logger.info(`Sending PR #${pr.number} to AI API for review (${reviewableFiles.length} files)`);
      const response = await this._callClaude(prompt, 4096);
      parsed = this._parseReviewResponse(response, reviewableFiles);
    }

    reviewCache.set(cacheKey, parsed);
    return parsed;
  }

  async summarizeChanges(pr) {
    const files = (pr.files || []).filter((file) => this._isReviewableFile(file.filename));

    if (!this.apiKey) {
      const fileList = files.slice(0, 5).map((file) => file.filename).join(', ');
      return `This pull request updates ${files.length} reviewable file(s) with +${pr.additions || 0}/-${pr.deletions || 0} line changes. Key touched files include ${fileList || 'multiple files'}. Please run tests and check edge cases before merge.`;
    }

    const prompt = `You are a senior software engineer. Summarize this pull request in 2-3 sentences for a developer.

PR Title: ${pr.title}
PR Description: ${pr.body || 'No description provided'}
Files changed: ${pr.changedFiles}
Additions: +${pr.additions} Deletions: -${pr.deletions}

Changed files:
${files.map((file) => `- ${file.filename} (${file.status}, +${file.additions}/-${file.deletions})`).join('\n')}

Provide a concise, informative summary. Focus on what changed and why it matters.`;

    return this._callClaude(prompt, 512);
  }

  reviewCodeSnippet({ filename = 'snippet.js', code = '', focusAreas = [] } = {}) {
    const trimmed = String(code || '').trim();
    if (!trimmed) {
      return this._emptyReview('No code provided for review.');
    }

    const selectedCategories = this._selectedCategories(focusAreas);
    const pseudoPatch = trimmed
      .split('\n')
      .map((line) => `+${line}`)
      .join('\n');

    const issues = this._runLocalRulesOnPatch(filename, pseudoPatch, selectedCategories);
    const metrics = { ...DEFAULT_METRICS };

    for (const issue of issues) {
      if (Object.hasOwn(metrics, issue.category)) {
        metrics[issue.category] += 1;
      }
    }

    const criticalCount = issues.filter((issue) => issue.severity === 'critical').length;
    const warningCount = issues.filter((issue) => issue.severity === 'warning').length;
    const suggestionCount = issues.filter((issue) => issue.severity === 'suggestion').length;
    const penalties = (criticalCount * 15) + (warningCount * 7) + (suggestionCount * 3);
    const score = Math.max(35, Math.min(99, 92 - penalties));
    const scoreReason = this._buildScoreReason({ criticalCount, warningCount, suggestionCount, score, mode: 'local' });

    return {
      summary: issues.length === 0
        ? 'No high-signal issues were detected by local review rules.'
        : `Local review flagged ${issues.length} issue(s), including ${criticalCount} critical and ${warningCount} warning findings.`,
      verdict: criticalCount > 0 ? 'request_changes' : issues.length > 0 ? 'comment' : 'approve',
      score,
      highlights: issues.length === 0
        ? [{ type: 'positive', text: 'Code passed local static checks.' }]
        : [{ type: 'negative', text: `${issues.length} potential issue(s) flagged by local static rules.` }],
      scoreReason,
      issues,
      metrics,
      praisedFiles: issues.length === 0 ? [filename] : [],
      overallFeedback: 'This review was generated using free local heuristics. Validate findings with tests and manual review.',
      filesReviewed: 1,
      generatedAt: new Date().toISOString(),
      mode: 'local_free',
    };
  }

  async reviewFile(filename, patch, context = '') {
    if (!patch) return [];

    if (!this.apiKey) {
      return this._runLocalRulesOnPatch(filename, patch, new Set(Object.values(FOCUS_TO_CATEGORY)));
    }

    const prompt = `You are a senior software engineer doing a detailed code review.

File: ${filename}
${context ? `Context: ${context}\n` : ''}

Diff (lines starting with + are additions, - are deletions):
\`\`\`
${patch.slice(0, 8000)}
\`\`\`

Analyze this diff and return a JSON array of specific inline suggestions. Each suggestion must have:
- "line": the line number in the new file (integer)
- "severity": "critical" | "warning" | "suggestion" | "praise"
- "category": "bug" | "security" | "performance" | "style" | "logic" | "test" | "docs"
- "title": short title (max 60 chars)
- "comment": detailed explanation with code example if helpful (markdown supported)

Return ONLY valid JSON array. If no issues found, return [].`;

    try {
      const raw = await this._callClaude(prompt, 2048);
      const jsonMatch = raw.match(/\[[\s\S]*\]/);
      if (!jsonMatch) return [];
      return JSON.parse(jsonMatch[0]);
    } catch (err) {
      logger.error(`Failed to parse inline suggestions for ${filename}: ${err.message}`);
      return [];
    }
  }

  _generateLocalReview(pr, files, focusAreas) {
    const selectedCategories = this._selectedCategories(focusAreas);

    const issues = [];
    for (const file of files) {
      if (!file.patch) continue;
      const fileIssues = this._runLocalRulesOnPatch(file.filename, file.patch, selectedCategories);
      issues.push(...fileIssues);
    }

    const metrics = { ...DEFAULT_METRICS };
    for (const issue of issues) {
      if (Object.hasOwn(metrics, issue.category)) {
        metrics[issue.category] += 1;
      }
    }

    const criticalCount = issues.filter((issue) => issue.severity === 'critical').length;
    const warningCount = issues.filter((issue) => issue.severity === 'warning').length;
    const suggestionCount = issues.filter((issue) => issue.severity === 'suggestion').length;

    const penalties = (criticalCount * 15) + (warningCount * 7) + (suggestionCount * 3);
    const score = Math.max(35, Math.min(99, 92 - penalties));
    const scoreReason = this._buildScoreReason({ criticalCount, warningCount, suggestionCount, score, mode: 'local' });

    const verdict = criticalCount > 0
      ? 'request_changes'
      : issues.length === 0
        ? 'approve'
        : 'comment';

    const praisedFiles = files
      .filter((file) => !issues.some((issue) => issue.file === file.filename) && (file.additions || 0) > 0)
      .slice(0, 5)
      .map((file) => file.filename);

    const highlights = [];
    if (issues.length > 0) {
      highlights.push({ type: 'negative', text: `${issues.length} potential issue(s) flagged by local static rules.` });
    }
    if (praisedFiles.length > 0) {
      highlights.push({ type: 'positive', text: `${praisedFiles.length} file(s) were updated without rule violations.` });
    }

    const summary = issues.length === 0
      ? 'No high-signal issues were detected by local review rules.'
      : `Local review flagged ${issues.length} issue(s), including ${criticalCount} critical and ${warningCount} warning findings.`;

    const overallFeedback = issues.length === 0
      ? 'This free local mode did not find major concerns in the changed code. Run tests and manual QA before merging.'
      : 'This review was generated using free local heuristics. Treat findings as actionable hints and confirm with tests and manual review.';

    return {
      summary,
      verdict,
      score,
      highlights,
      scoreReason,
      issues,
      metrics,
      praisedFiles,
      overallFeedback,
      filesReviewed: files.length,
      generatedAt: new Date().toISOString(),
      mode: 'local_free',
    };
  }

  _selectedCategories(focusAreas) {
    const categories = new Set();

    for (const area of focusAreas || []) {
      const mapped = FOCUS_TO_CATEGORY[area];
      if (mapped) categories.add(mapped);
    }

    if (categories.size === 0) {
      return new Set(['bug', 'security', 'performance', 'style', 'logic', 'test', 'docs']);
    }

    return categories;
  }

  _runLocalRulesOnPatch(filename, patch, allowedCategories) {
    const issues = [];
    const lines = this._extractAddedLines(patch);

    for (const line of lines) {
      for (const rule of LOCAL_RULES) {
        if (!allowedCategories.has(rule.category)) continue;
        if (!rule.regex.test(line.text)) continue;

        issues.push({
          id: this._issueId(),
          file: filename,
          line: line.number,
          severity: rule.severity,
          category: rule.category,
          title: rule.title,
          description: rule.description,
          suggestion: rule.suggestion,
        });
      }
    }

    return issues;
  }

  _extractAddedLines(patch) {
    const result = [];
    const lines = String(patch || '').split('\n');
    let newLine = 0;

    for (const rawLine of lines) {
      const headerMatch = rawLine.match(/^@@\s+-\d+(?:,\d+)?\s+\+(\d+)(?:,\d+)?\s+@@/);
      if (headerMatch) {
        newLine = Number.parseInt(headerMatch[1], 10);
        continue;
      }

      if (rawLine.startsWith('+') && !rawLine.startsWith('+++')) {
        result.push({ number: newLine || null, text: rawLine.slice(1) });
        if (newLine) newLine += 1;
        continue;
      }

      if (rawLine.startsWith(' ') || rawLine === '') {
        if (newLine) newLine += 1;
        continue;
      }

      if (rawLine.startsWith('-') && !rawLine.startsWith('---')) {
        continue;
      }
    }

    return result;
  }

  _buildReviewPrompt(pr, diffSummary, focusAreas) {
    return `You are a world-class senior software engineer conducting a thorough pull request review.

## Pull Request Details
- Title: ${pr.title}
- Description: ${pr.body || 'No description provided'}
- Author: ${pr.user?.login}
- Files changed: ${pr.changedFiles} (+${pr.additions}/-${pr.deletions} lines)
- Branch: ${pr.head?.ref} -> ${pr.base?.ref}

## Code Diff
${diffSummary}

## Review Focus Areas
${focusAreas.join(', ')}

## Instructions
Provide a comprehensive code review in the following JSON format:

{
  "summary": "2-3 sentence overview of the PR quality and main findings",
  "verdict": "approve" | "request_changes" | "comment",
  "score": <integer 0-100 representing code quality>,
  "highlights": [
    { "type": "positive" | "negative", "text": "..." }
  ],
  "issues": [
    {
      "file": "path/to/file.js",
      "line": <line number or null>,
      "severity": "critical" | "warning" | "suggestion",
      "category": "bug" | "security" | "performance" | "style" | "logic" | "test" | "docs",
      "title": "Short title",
      "description": "Detailed explanation",
      "suggestion": "How to fix it (with code if relevant)"
    }
  ],
  "metrics": {
    "bugs": <count>,
    "security": <count>,
    "performance": <count>,
    "style": <count>,
    "logic": <count>
  },
  "praisedFiles": ["file1.js"],
  "overallFeedback": "Detailed overall feedback paragraph"
}

Return ONLY valid JSON. Be specific, actionable, and constructive.`;
  }

  _buildDiffSummary(files) {
    const MAX_CHARS = 12000;
    let summary = '';

    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      const header = `\n### ${file.filename} (${file.status}, +${file.additions}/-${file.deletions})\n`;
      const patch = file.patch
        ? `\`\`\`diff\n${file.patch.slice(0, 2000)}\n\`\`\`\n`
        : '(binary file or no patch available)\n';

      if (summary.length + header.length + patch.length > MAX_CHARS) {
        summary += `\n### ... (${files.length - index} more files truncated)\n`;
        break;
      }

      summary += header + patch;
    }

    return summary || 'No diff available.';
  }

  _parseReviewResponse(rawResponse, files) {
    try {
      const jsonMatch = rawResponse.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('No JSON found in response');

      const parsed = JSON.parse(jsonMatch[0]);
      const metrics = this._coerceMetrics(parsed.metrics);
      const issues = this._coerceIssues(parsed.issues);
      const criticalCount = issues.filter((issue) => issue.severity === 'critical').length;
      const warningCount = issues.filter((issue) => issue.severity === 'warning').length;
      const suggestionCount = issues.filter((issue) => issue.severity === 'suggestion').length;
      const normalizedScore = this._clampScore(parsed.score);

      return {
        summary: parsed.summary || 'Review completed.',
        verdict: ALLOWED_VERDICTS.has(parsed.verdict) ? parsed.verdict : 'comment',
        score: normalizedScore,
        highlights: Array.isArray(parsed.highlights) ? parsed.highlights : [],
        scoreReason: parsed.scoreReason || this._buildScoreReason({ criticalCount, warningCount, suggestionCount, score: normalizedScore, mode: 'ai' }),
        issues,
        metrics,
        praisedFiles: Array.isArray(parsed.praisedFiles) ? parsed.praisedFiles : [],
        overallFeedback: parsed.overallFeedback || '',
        filesReviewed: files.length,
        generatedAt: new Date().toISOString(),
      };
    } catch (err) {
      logger.error('Failed to parse AI review response:', err.message);
      return {
        summary: 'AI review was generated but could not be fully parsed.',
        verdict: 'comment',
        score: 0,
        highlights: [],
        issues: [],
        metrics: { ...DEFAULT_METRICS },
        praisedFiles: [],
        overallFeedback: String(rawResponse || '').slice(0, 500),
        filesReviewed: files.length,
        generatedAt: new Date().toISOString(),
        parseError: true,
      };
    }
  }

  _emptyReview(message) {
    return {
      summary: message,
      verdict: 'comment',
      score: 100,
      highlights: [],
      issues: [],
      metrics: { ...DEFAULT_METRICS },
      praisedFiles: [],
      overallFeedback: message,
      filesReviewed: 0,
      generatedAt: new Date().toISOString(),
    };
  }

  _coerceIssues(issues) {
    if (!Array.isArray(issues)) return [];

    return issues.map((issue) => ({
      id: this._issueId(),
      file: issue?.file || null,
      line: Number.isInteger(issue?.line) ? issue.line : null,
      severity: ALLOWED_SEVERITIES.has(issue?.severity) ? issue.severity : 'suggestion',
      category: ALLOWED_CATEGORIES.has(issue?.category) ? issue.category : 'bug',
      title: issue?.title || 'Potential issue',
      description: issue?.description || 'No description provided.',
      suggestion: issue?.suggestion || '',
    }));
  }

  _coerceMetrics(metrics) {
    if (!metrics || typeof metrics !== 'object') {
      return { ...DEFAULT_METRICS };
    }

    return {
      bugs: this._safeMetric(metrics.bugs),
      security: this._safeMetric(metrics.security),
      performance: this._safeMetric(metrics.performance),
      style: this._safeMetric(metrics.style),
      logic: this._safeMetric(metrics.logic),
    };
  }

  _safeMetric(value) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric) || numeric < 0) return 0;
    return Math.floor(numeric);
  }

  _clampScore(score) {
    const numeric = Number(score);
    if (!Number.isFinite(numeric)) return 70;
    return Math.min(100, Math.max(0, Math.round(numeric)));
  }

  _issueId() {
    return crypto.randomBytes(6).toString('base64url').slice(0, 9);
  }

  _buildScoreReason({ criticalCount = 0, warningCount = 0, suggestionCount = 0, score = 70, mode = 'local' } = {}) {
    if ((criticalCount + warningCount + suggestionCount) === 0) {
      return mode === 'local'
        ? `Score ${score}: No high-signal rule violations detected in changed code.`
        : `Score ${score}: No major issues were detected in the review output.`;
    }

    const parts = [];
    if (criticalCount > 0) parts.push(`${criticalCount} critical`);
    if (warningCount > 0) parts.push(`${warningCount} warning`);
    if (suggestionCount > 0) parts.push(`${suggestionCount} suggestion`);

    return `Score ${score}: lowered due to ${parts.join(', ')} finding(s).`;
  }

  _isReviewableFile(filename) {
    const skip = [
      /package-lock\.json$/,
      /yarn\.lock$/,
      /pnpm-lock\.yaml$/,
      /\.min\.(js|css)$/,
      /dist\//,
      /build\//,
      /\.generated\./,
      /migration.*\d{14}/,
      /\.(png|jpg|jpeg|gif|svg|ico|pdf|woff2?)$/i,
    ];

    return !skip.some((pattern) => pattern.test(filename));
  }

  async _callClaude(prompt, maxTokens = 2048) {
    if (!this.apiKey) {
      throw new Error('ANTHROPIC_API_KEY is not configured');
    }

    const response = await axios.post(
      this.baseUrl,
      {
        model: this.model,
        max_tokens: maxTokens,
        messages: [{ role: 'user', content: prompt }],
      },
      {
        headers: {
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json',
        },
        timeout: 60000,
      }
    );

    const text = response?.data?.content?.[0]?.text;
    if (!text) {
      throw new Error('Empty response from Anthropic API');
    }

    return text;
  }
}

module.exports = new AIReviewService();
