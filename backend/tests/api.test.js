const request = require('supertest');
const app = require('../../src/server');

describe('Health & API endpoints', () => {
  it('GET /health returns 200', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('GET /api returns endpoint list', async () => {
    const res = await request(app).get('/api');
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('AI Code Reviewer API');
    expect(Array.isArray(res.body.endpoints)).toBe(true);
  });

  it('GET unknown route returns 404', async () => {
    const res = await request(app).get('/api/nonexistent');
    expect(res.status).toBe(404);
  });

  it('GET /api/repos returns 401 without token', async () => {
    const res = await request(app).get('/api/repos');
    expect(res.status).toBe(401);
  });

  it('GET /api/auth/me returns 401 without token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('POST /api/reviews without token returns 401', async () => {
    const res = await request(app)
      .post('/api/reviews/owner/repo/pulls/1/review')
      .send({ focusAreas: ['bugs'] });
    expect(res.status).toBe(401);
  });
});
