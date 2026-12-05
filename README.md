<p align="center">
  <img src="docs/connectmc-home.png" alt="ConnectMC — Kerala's Minecraft server directory" width="100%" />
</p>

<h1 align="center">ConnectMC</h1>

<p align="center">
  Kerala's community-driven Minecraft server directory — discover Mallu SMPs, lifesteal, survival, bedwars, anarchy, and crossplay servers.
</p>

<p align="center">
  <a href="https://connectmc.in"><img src="https://img.shields.io/badge/Live-connectmc.in-3ca44a?style=for-the-badge" alt="Live site" /></a>
  <a href="https://discord.gg/gQ4pgy33GC"><img src="https://img.shields.io/badge/Discord-Join%20the%20community-5865F2?style=for-the-badge&logo=discord&logoColor=white" alt="Discord" /></a>
  <a href="https://github.com/nafanpe/connect-mc"><img src="https://img.shields.io/badge/GitHub-Source-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow?style=for-the-badge" alt="MIT License" /></a>
</p>

## What is ConnectMC?

ConnectMC is a free, open-source directory for Minecraft servers from Kerala and India. Players can browse Java, Bedrock, and crossplay servers, copy IP addresses, check live player counts, and vote for their favourite communities. Server owners get a dashboard to list and manage their server.

**Live site:** [connectmc.in](https://connectmc.in)

## Features

- **Server discovery** — Browse servers by edition, gamemode, and online status; copy an IP in one click.
- **Live player counts** — A background ping worker keeps server status and player counts fresh.
- **Voting and rankings** — Community votes power the top-ranked leaderboard.
- **Discord and Google login** — Low-friction OAuth for players and server owners.
- **Owner dashboard** — Submit and manage listings, with logo and banner uploads through Cloudinary.
- **Admin console** — Moderation tools, TOTP two-factor authentication, audit logs, and email broadcasts.
- **Engagement analytics** — Per-server card clicks, IP copies, and outbound clicks, plus privacy-friendly unique visitor counts using HMAC hashes (raw IPs are never stored).
- **Email and abuse checks** — Verification emails through Resend, disposable-email blocking, and rate limiting.

## Tech Stack

| Layer | Stack |
| :--- | :--- |
| **Frontend** | Next.js (App Router), React, Tailwind CSS, Axios, Vercel Analytics |
| **Backend** | Node.js, Express, PostgreSQL, Supabase, JWT + bcrypt, Passport (Google OAuth), Discord OAuth |
| **Media & email** | Cloudinary, Resend, Nodemailer |
| **Infrastructure** | Vercel (frontend), Render (API), PostgreSQL / Supabase (database) |
| **Tooling** | node-cron, express-rate-limit, ESLint, GitHub Actions, Dependabot |

## Architecture

```mermaid
flowchart LR
  U[Players & server owners] --> F[Next.js frontend<br/>Vercel]
  F -->|REST API| B[Express API<br/>Render]
  B --> DB[(PostgreSQL / Supabase)]
  B --> CL[Cloudinary]
  B --> EM[Resend email]
  B --> OA[Discord / Google OAuth]
  PW[Ping worker] --> MS[Minecraft servers]
  PW --> DB
```

## Project Structure

```text
connect-mc/
├── frontend/                 # Next.js App Router
│   └── src/app/              # /servers, /server/[id], /dashboard, /admin, /add, /login
└── backend/
    ├── migrations/           # PostgreSQL schema migrations
    └── src/
        ├── routes/           # auth, servers, admin, uploads, tracking
        ├── middleware/
        ├── lib/
        ├── pingWorker.js     # Keeps player counts and status fresh
        └── server.js         # Express entry point
```

## Getting Started

### Prerequisites

- Node.js 20.9 or newer
- PostgreSQL database
- Cloudinary account (for logo and banner uploads)
- Discord and/or Google OAuth apps (optional for local development)

### 1. Clone the repository

```bash
git clone https://github.com/nafanpe/connect-mc.git
cd connect-mc
```

### 2. Start the frontend

```bash
cd frontend
cp .env.example .env.local
# Set NEXT_PUBLIC_API_URL=http://localhost:5000
npm install
npm run dev
```

The app runs at [http://localhost:3000](http://localhost:3000).

### 3. Start the backend

```bash
cd ../backend
cp .env.example .env
# Fill in DATABASE_URL, JWT_SECRET, OAuth, Cloudinary and Resend values
npm install
npm run dev
```

The API runs at [http://localhost:5000](http://localhost:5000).

### 4. Set up the database

Apply the SQL files in `backend/migrations/` to your PostgreSQL database in order:

```text
001_add_discord_id.sql
002_add_server_events.sql
003_add_admin.sql
004_add_server_branding.sql
```

No admin account is created automatically. After signing up and verifying your email, promote your account:

```sql
UPDATE users
SET role = 'admin'
WHERE lower(email) = lower('you@example.com')
  AND email_verified = true;
```

## Environment Variables

Both apps ship with documented examples:

- `frontend/.env.example` — API base URL
- `backend/.env.example` — database, auth, OAuth, email, Cloudinary, admin 2FA, and analytics settings

Never commit real secrets. Use the example files as the source of truth for required values.

## Deployment

- **Frontend:** Vercel — set `NEXT_PUBLIC_API_URL` to the deployed API URL.
- **Backend:** Render — set `FRONTEND_URL`, `BACKEND_URL`, `DATABASE_URL`, OAuth credentials, Cloudinary, and Resend keys.
- **OAuth redirects:** Add the production callback URLs from `backend/.env.example` to the Discord and Google developer consoles.
- **Domain:** `connectmc.in` (with `www` redirect).

## Security & Privacy

- Admin access is protected by TOTP two-factor authentication and audit logging.
- API routes are rate-limited, and disposable email domains are blocked.
- Analytics store HMAC-hashed visitor identifiers, not raw IP addresses.

## Contributing

Contributions are welcome, whether it is a bug report, a documentation fix, or a new feature. Read [CONTRIBUTING.md](CONTRIBUTING.md) for the setup steps and pull request checklist, and follow the [Code of Conduct](CODE_OF_CONDUCT.md).

Please report security vulnerabilities privately as described in [SECURITY.md](SECURITY.md), not in a public issue.

## License

ConnectMC is open source under the [MIT License](LICENSE). You are free to use, modify, and distribute the code with attribution.

The bundled **Minecraft Ten** display font is free for personal use only and is not covered by the MIT license. If you plan to use ConnectMC commercially, replace it with a font you are licensed to use.

Third-party fonts, the Discord logo, and the Minecraft trademark are covered separately in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Feedback

Found a bug or have a suggestion? Open an issue on [GitHub](https://github.com/nafanpe/connect-mc/issues).

---

<p align="center">
  Built and maintained by <a href="https://github.com/nafanpe">Nafan P E</a>.
  <br/>
  Minecraft is a trademark of Mojang Studios. ConnectMC is not affiliated with Mojang or Microsoft.
</p>
