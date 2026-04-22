const aiReviewService = require('../../src/services/aiReviewService');

describe('AIReviewService', () => {
  describe('_isReviewableFile', () => {
    it('should skip lock files', () => {
      expect(aiReviewService._isReviewableFile('package-lock.json')).toBe(false);
      expect(aiReviewService._isReviewableFile('yarn.lock')).toBe(false);
    });

    it('should skip minified files', () => {
      expect(aiReviewService._isReviewableFile('bundle.min.js')).toBe(false);
      expect(aiReviewService._isReviewableFile('styles.min.css')).toBe(false);
    });

    it('should skip dist/build folders', () => {
      expect(aiReviewService._isReviewableFile('dist/index.js')).toBe(false);
      expect(aiReviewService._isReviewableFile('build/app.js')).toBe(false);
    });

    it('should allow normal source files', () => {
      expect(aiReviewService._isReviewableFile('src/server.js')).toBe(true);
      expect(aiReviewService._isReviewableFile('components/Button.jsx')).toBe(true);
      expect(aiReviewService._isReviewableFile('utils/helpers.py')).toBe(true);
    });
  });

  describe('_parseReviewResponse', () => {
    it('should parse valid JSON response', () => {
      const raw = JSON.stringify({
        summary: 'Good PR overall',
        verdict: 'approve',
        score: 85,
        highlights: [{ type: 'positive', text: 'Clean code' }],
        issues: [],
        metrics: { bugs: 0, security: 0, performance: 1, style: 2, logic: 0 },
        praisedFiles: ['src/index.js'],
        overallFeedback: 'Well structured code.',
      });

      const result = aiReviewService._parseReviewResponse(raw, []);
      expect(result.score).toBe(85);
      expect(result.verdict).toBe('approve');
      expect(result.highlights).toHaveLength(1);
    });

    it('should handle malformed response gracefully', () => {
      const result = aiReviewService._parseReviewResponse('Not valid JSON', []);
      expect(result.parseError).toBe(true);
      expect(result.score).toBe(0);
    });

    it('should clamp score between 0 and 100', () => {
      const raw = JSON.stringify({ score: 150, verdict: 'approve', issues: [], metrics: {} });
      const result = aiReviewService._parseReviewResponse(raw, []);
      expect(result.score).toBe(100);
    });

    it('should add unique ids to issues', () => {
      const raw = JSON.stringify({
        score: 70,
        verdict: 'comment',
        issues: [
          { file: 'app.js', line: 5, severity: 'warning', category: 'bug', title: 'Test issue', description: 'desc', suggestion: 'fix it' },
        ],
        metrics: {},
      });
      const result = aiReviewService._parseReviewResponse(raw, []);
      expect(result.issues[0].id).toBeDefined();
      expect(result.issues[0].id.length).toBe(9);
    });
  });

  describe('_buildDiffSummary', () => {
    it('should build summary from files', () => {
      const files = [
        { filename: 'src/app.js', status: 'modified', additions: 10, deletions: 5, patch: '@@ -1,5 +1,10 @@\n+new line' },
      ];
      const summary = aiReviewService._buildDiffSummary(files);
      expect(summary).toContain('src/app.js');
      expect(summary).toContain('modified');
    });

    it('should handle empty files', () => {
      const summary = aiReviewService._buildDiffSummary([]);
      expect(summary).toBe('No diff available.');
    });

    it('should truncate large diffs', () => {
      const largePatch = 'x'.repeat(15000);
      const files = [{ filename: 'big.js', status: 'modified', additions: 500, deletions: 0, patch: largePatch }];
      const summary = aiReviewService._buildDiffSummary(files);
      expect(summary.length).toBeLessThan(15000);
    });
  });
});
