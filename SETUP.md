# Setup Guide — Breach Battle

## Prerequisites

| Tool | Version |
|------|---------|
| Node.js | 18+ |
| npm | 9+ |
| PostgreSQL | 14+ (or Supabase project) |
| Google Cloud project | for OAuth |

---

## 1. Clone & Install

```bash
git clone <repo-url>
cd breach-battle
npm install
```

---

## 2. Environment Variables

Create a `.env` file in the project root:

```dotenv
# Database (Supabase or local Postgres)
DATABASE_URL="postgresql://user:password@host:5432/breach_battle?schema=public"

# NextAuth
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="generate-with: openssl rand -base64 32"

# Google OAuth  (Google Cloud Console → APIs & Services → Credentials)
GOOGLE_CLIENT_ID="your-google-client-id.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="your-google-client-secret"
```

> **Supabase tip:** copy the connection string from Project Settings → Database → URI (use the "Transaction" pooler URL for serverless).

---

## 3. Database Setup

### First-time setup (recommended)

```bash
# Apply schema and generate Prisma client
npx prisma db push
npx prisma generate
```

### Using migrations (alternative)

```bash
npx prisma migrate dev --name init
npx prisma generate
```

## 4. Troubleshooting: Google OAuth timeout

If you see `SIGNIN_OAUTH_ERROR: outgoing request timed out after 3500ms` in the server log, the `openid-client` library failed to fetch Google's OIDC discovery document within its default 3.5s window. This is common on high-latency or restricted networks (e.g. college Wi-Fi).

**Fix already applied** — `lib/auth.ts` sets `httpOptions: { timeout: 10000 }` on the Google provider. If it still fails, check:

```bash
curl -s --max-time 5 https://accounts.google.com/.well-known/openid-configuration | head -3
```

If that times out too, your network is blocking outbound HTTPS to Google. Use the **Test Account** credential login instead (works without internet).

---

## 5. Google OAuth Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com) → APIs & Services → Credentials
2. Create an **OAuth 2.0 Client ID** (Web application)
3. Add authorised redirect URIs:
   - `http://localhost:3000/api/auth/callback/google` (development)
   - `https://your-domain.com/api/auth/callback/google` (production)
4. Copy Client ID and Secret to `.env`

---

## 5. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---
