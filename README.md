# Breach Battle

A fast-paced, bracket-style CTF elimination tournament platform. Teams compete head-to-head in timed match rooms, racing to solve assigned CTF challenges before the clock runs out.

## Features

- **Bracket tournament** — auto-generated single-elimination fixtures; winners advance automatically
- **CTF challenge system** — admin creates 30+ challenges; per-round pool is distributed across matches (no repeat challenges within a round)
- **Timed match rooms** — 15-minute countdown per match; first team to solve all challenges (or most when time expires) wins
- **Two-countdown system** — countdown 1 reveals the fixture bracket; countdown 2 in the match room hides challenges until the match goes live
- **Admin control panel** — manage challenges (with file attachments), fixture bracket, manual challenge assignment per match, and per-match time extension
- **Google OAuth** — domain-restricted login via NextAuth.js
- **Dark cyberpunk UI** — built with Tailwind CSS

## Tech Stack

| Layer | Tech |
|-------|------|
| Framework | Next.js 14 (App Router) |
| Database | PostgreSQL via Prisma ORM |
| Hosting (DB) | Supabase |
| Auth | NextAuth.js (Google OAuth + credentials) |
| Styling | Tailwind CSS |

## Quick Start

See [SETUP.md](SETUP.md) for the full setup guide.

```bash
npm install
# configure .env (see SETUP.md)
npx prisma db push
npm run dev
```

## Demo Data

With the dev server running:

```bash
curl -X POST http://localhost:3000/api/demo/seed-full
```

Creates 5 teams, 15 test users, 10 sample challenges, and a full bracket.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT
