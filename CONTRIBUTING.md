# Contributing to Breach Battle

## Getting Started

1. Follow [SETUP.md](SETUP.md) to get the dev environment running locally.
2. Create a feature branch from `main`:
   ```bash
   git checkout -b feat/your-feature-name
   ```

---

## Project Structure

```
breach-battle/
├── app/
│   ├── api/              # Next.js Route Handlers (REST API)
│   │   ├── challenges/   # Challenge CRUD + file uploads
│   │   ├── matches/      # Match room, submission, status, extend
│   │   ├── rounds/       # Per-round challenge assignment
│   │   ├── fixtures/     # Bracket management
│   │   ├── team/         # Team create/join/rename/delete
│   │   ├── demo/         # Seed endpoints (dev only)
│   │   └── tournament/   # Tournament start/state
│   ├── match/[matchId]/  # Match room page
│   ├── auth/signin/      # Custom sign-in page
│   └── page.tsx          # Main dashboard (admin + participant view)
├── components/
│   ├── AdminPanel.tsx    # Full admin control panel (3 tabs)
│   ├── ParticipantView.tsx
│   ├── FixtureBracket.tsx
│   └── CountdownTimer.tsx
├── lib/
│   ├── auth.ts           # NextAuth config + admin email list
│   ├── db.ts             # Prisma client singleton
│   └── fixtureUtils.ts   # Bracket generation helpers
├── prisma/
│   └── schema.prisma     # Database schema
└── public/
    └── challenge-files/  # Uploaded challenge attachments
```

---

## Key Conventions

### API Routes

- All routes use Next.js App Router format (`route.ts` with named exports).
- Admin-only endpoints check `session.user.isAdmin` and return 401 if not met.
- Return `NextResponse.json({ error: "..." }, { status: 4xx })` for errors.

### Database

- Use the Prisma client from `lib/db.ts` — never instantiate `PrismaClient` directly in routes.
- After changing `prisma/schema.prisma`, run:
  ```bash
  npx prisma db push && npx prisma generate
  ```

### State Machine

Match sessions follow this lifecycle:
```
SCHEDULED → ACTIVE → COMPLETED
```
- `SCHEDULED`: session exists, match not started; challenges are hidden from participants.
- `ACTIVE`: within `scheduledStartAt` → `endsAt`; challenges visible, flags accepted.
- `COMPLETED`: time expired or all challenges solved; winner determined.

Transitions are driven by `GET /api/matches/[matchId]/status` (polled every 3 s from the match room).

### Styling

- Tailwind CSS only — no inline styles or CSS modules.
- Base palette: `slate-950` background, `cyan` / `emerald` / `rose` accents.
- Dark cyberpunk theme utilities are defined in `app/globals.css`.

---

## Making Changes

### Adding a new Challenge field

1. Add the field to `prisma/schema.prisma` under `model Challenge`.
2. Run `npx prisma db push && npx prisma generate`.
3. Update `app/api/challenges/route.ts` (POST) and `app/api/challenges/[id]/route.ts` (PUT).
4. Update the `Challenge` type in `components/AdminPanel.tsx` and the form fields in `ChallengeManager`.

### Adding a new API route

Create `app/api/<resource>/route.ts` with named HTTP method exports:

```ts
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  return NextResponse.json({ hello: "world" });
}
```

---

## Pull Request Checklist

- [ ] `npm run build` completes without errors
- [ ] `npx tsc --noEmit` passes
- [ ] No secrets committed (`.env` is in `.gitignore`)
- [ ] New admin-only routes check `session.user.isAdmin`
- [ ] Prisma schema changes include a `db push` run

---

## Reporting Issues

Open an issue with:
- Steps to reproduce
- Expected vs actual behaviour
- Browser console errors (if UI bug)
- Server logs (if API bug)
