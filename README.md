# AI Code Reviewer

AI Code Reviewer is a full-stack app that reviews GitHub pull requests and returns structured, actionable feedback.

## What You Get
- GitHub OAuth login
- GitHub token-based login fallback (works even if OAuth app is not configured)
- Quick local review mode without GitHub login
- Repository and pull request browser
- AI-generated review summary, verdict, score, metrics, and issue list
- Optional posting of review results back to GitHub
- Webhook endpoint for auto-reviews
- Backend tests with Jest + Supertest

## Tech Stack
- Backend: Node.js, Express, Octokit, Axios
- Frontend: React, Vite, React Router
- AI: LLM-based review engine

## Project Structure
```text
ai-code-reviewer/
  backend/
    src/
      middleware/
      routes/
      services/
      utils/
    tests/
  frontend/
    src/
```

## Prerequisites
- Node.js 18+
- npm
- GitHub OAuth app credentials
- LLM API key

## Local Setup
### 1. Install dependencies
```bash
npm run install:all
```

### 2. Configure backend environment
Create `backend/.env` from `backend/.env.example` and set real values.

### 3. Start services
Terminal 1:
```bash
npm run dev:backend
```

Terminal 2:
```bash
npm run dev:frontend
```

Frontend: `http://localhost:3000`  
Backend: `http://localhost:5000`

## Available Scripts
From repo root:
- `npm run install:all` install backend + frontend dependencies
- `npm run dev:backend` start backend in watch mode
- `npm run dev:frontend` start frontend in dev mode
- `npm test` run backend test suite
- `npm run build` build frontend for production

## API Overview
- `GET /api/auth/github`
- `GET /api/auth/github/callback`
- `POST /api/auth/github/token`
- `GET /api/auth/me`
- `POST /api/auth/logout`
- `GET /api/repos`
- `GET /api/repos/:owner/:repo/pulls`
- `GET /api/repos/:owner/:repo/pulls/:pull_number`
- `POST /api/reviews/:owner/:repo/pulls/:pull_number/review`
- `POST /api/reviews/local` (public endpoint for pasted code snippets)
- `POST /api/reviews/:owner/:repo/pulls/:pull_number/summarize`
- `GET /api/reviews/:owner/:repo/pulls/:pull_number/history`
- `POST /api/webhooks/github`

## Notes
- Works in free mode by default using local rule-based review (no paid API key required).
- Add `ANTHROPIC_API_KEY` only if you want enhanced LLM-powered reviews.
- If `JWT_SECRET` is missing, auth-protected routes return a server configuration error.
- Webhook signature validation is enforced when `GITHUB_WEBHOOK_SECRET` is set.
