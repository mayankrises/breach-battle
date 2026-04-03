# Breach Battle

Breach Battle is a fast-paced, bracket-style elimination tournament platform featuring domain-restricted OAuth login, team management (max 3 participants), and an administrative control panel for fixture management and real-time countdowns.

## Getting Started

### 1. Prerequisites
- Node.js (v18+)
- PostgreSQL Database
- Google Cloud Console account (for OAuth)

### 2. Environment Setup
Create a `.env` file in the root directory and populate it with the following:
```dotenv
DATABASE_URL="postgresql://user:password@localhost:5432/breach_battle?schema=public"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-random-secret"
GOOGLE_CLIENT_ID="your-google-id"
GOOGLE_CLIENT_SECRET="your-google-secret"
```

### 3. Installation
Install the project dependencies:
```bash
npm install
```

### 4. Database Initialization
Push the schema to your database and generate the Prisma client:
```bash
npx prisma migrate dev --name init
npx prisma generate
```

### 5. Running the Application
Start the development server:
```bash
npm run dev
```
Open http://localhost:3000 to view the dashboard.

## Building for Production
To create an optimized production build:
```bash
npm run build
```