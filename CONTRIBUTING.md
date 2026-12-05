# Contributing to ConnectMC

Thanks for taking the time to contribute. ConnectMC is a community directory for Minecraft servers in Kerala and India, and improvements of every size are welcome.

## Code of Conduct

By participating in this project, you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md). Please be respectful and constructive.

## Ways to contribute

- Report bugs or request features using the GitHub issue templates.
- Improve documentation, setup instructions, or copy.
- Fix bugs, add tests, or improve accessibility and performance.
- Review open pull requests and share feedback.
- Suggest new server filters, listing fields, or moderation tools.

For anything large, open an issue first so we can agree on the approach before you spend time on it.

## Development setup

You will need Node.js 20.9 or newer and npm. The full setup guide is in the [README](README.md#getting-started). The short version:

### Frontend

```bash
cd frontend
cp .env.example .env.local
# NEXT_PUBLIC_API_URL=http://localhost:5000
npm install
npm run dev
```

### Backend

```bash
cd backend
cp .env.example .env
# Fill in DATABASE_URL, JWT_SECRET, OAuth, Cloudinary and Resend values
npm install
npm run dev
```

### Database

Apply the SQL files in `backend/migrations/` in order:

```text
001_add_discord_id.sql
002_add_server_events.sql
003_add_admin.sql
004_add_server_branding.sql
```

No admin account is created automatically. After verifying your email, promote your account:

```sql
UPDATE users
SET role = 'admin'
WHERE lower(email) = lower('you@example.com')
  AND email_verified = true;
```

## Making changes

1. Fork the repository and create a branch from `main`.
2. Use a short, descriptive branch name:
   - `feat/server-filters`
   - `fix/discord-redirect`
   - `docs/local-setup`
3. Keep each pull request focused on one change.
4. Write commit messages in the imperative mood: `Add edition filter`, not `Added edition filter`.
5. Update the README or `.env.example` when behaviour or configuration changes.

## Before opening a pull request

Run the same checks as CI:

```bash
# Frontend
cd frontend
npm ci
npm run lint
npm run build

# Backend
cd backend
npm ci
find src -name '*.js' -print0 | xargs -0 -n1 node --check
```

There is no automated test suite yet. If you add one, update this section and the CI workflow.

## Pull request checklist

- [ ] The change is focused and explained in the PR description.
- [ ] `npm run lint` and `npm run build` pass for the frontend.
- [ ] Backend files pass `node --check`.
- [ ] No `.env` files, credentials, API keys, user exports, or other sensitive data are included.
- [ ] User-facing changes include a screenshot or short screen recording.
- [ ] Documentation and `.env.example` are updated when needed.

## Code style

- Match the existing structure and naming in the file you are editing.
- Prefer small, readable components and route handlers over clever abstractions.
- Keep API responses consistent with the existing `{ error, code }` shape.
- Do not log passwords, tokens, email addresses, or raw IP addresses.
- Keep analytics privacy-friendly: store hashes, never raw IPs.

## Security

Please do not open a public issue for a security vulnerability. Follow the process in [SECURITY.md](SECURITY.md) instead.

## Questions

If something in the setup or code is unclear, open an issue with the `question` label. That helps the next contributor too.
