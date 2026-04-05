import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { prisma } from "@/lib/db";

const ADMIN_EMAILS = [
  "admin1@iiitl.ac.in",
  "admin2@iiitl.ac.in",
  "lcs2024052@iiitl.ac.in",
  "lit2024042@iiitl.ac.in",
];
const ALLOWED_DOMAIN = "@iiitl.ac.in";
const TEST_EMAIL = process.env.TEST_OAUTH_EMAIL?.toLowerCase();
const TEST_ADMIN_EMAIL = process.env.TEST_ADMIN_EMAIL?.toLowerCase() || "da@da.da";
const TEST_USER_EMAILS = new Set(
  (process.env.TEST_USER_EMAILS || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
);

if (TEST_EMAIL) {
  TEST_USER_EMAILS.add(TEST_EMAIL);
}

const isAllowedEmail = async (email?: string | null) => {
  if (!email) return false;

  const normalized = email.toLowerCase();

   const [testUserRecord, adminRecord] = await Promise.all([
    prisma.testLoginUser.findUnique({ where: { email: normalized } }),
    prisma.adminAccount.findUnique({ where: { email: normalized } }),
  ]);

  return (
    normalized.endsWith(ALLOWED_DOMAIN) ||
    TEST_USER_EMAILS.has(normalized) ||
    normalized === TEST_ADMIN_EMAIL ||
    Boolean(testUserRecord) ||
    Boolean(adminRecord)
  );
};

const isAdminEmail = async (email?: string | null) => {
  if (!email) {
    return false;
  }

  const normalized = email.toLowerCase();

  if (normalized === TEST_ADMIN_EMAIL || ADMIN_EMAILS.includes(normalized)) {
    return true;
  }

  const dbAdmin = await prisma.adminAccount.findUnique({ where: { email: normalized } });
  return Boolean(dbAdmin);
};

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      id: "test-account",
      name: "Test Account",
      credentials: {
        email: { label: "Email", type: "email" },
        name: { label: "Name", type: "text" },
      },
      async authorize(credentials) {
        const email = credentials?.email?.toLowerCase();

        if (!email) {
          return null;
        }

        const allowedViaEnv = TEST_USER_EMAILS.has(email);
        const allowedViaDb = await prisma.testLoginUser.findUnique({ where: { email } });

        if (!allowedViaEnv && !allowedViaDb) {
          return null;
        }

        return {
          id: email,
          email,
          name: credentials?.name || allowedViaDb?.name || "Test Account",
        };
      },
    }),
    CredentialsProvider({
      id: "test-admin-account",
      name: "Test Admin",
      credentials: {
        email: { label: "Email", type: "email" },
        name: { label: "Name", type: "text" },
      },
      async authorize(credentials) {
        const email = credentials?.email?.toLowerCase();

        if (!email) {
          return null;
        }

        const allowedViaEnv = email === TEST_ADMIN_EMAIL || ADMIN_EMAILS.includes(email);
        const allowedViaDb = await prisma.adminAccount.findUnique({ where: { email } });

        if (!allowedViaEnv && !allowedViaDb) {
          return null;
        }

        return {
          id: email,
          email,
          name: credentials?.name || "Test Admin",
        };
      },
    }),
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      authorization: {
        params: {
          prompt: "select_account",
          hd: "iiitl.ac.in",
        },
      },
    }),
  ],
  callbacks: {
    async signIn({ user }) {
      if (!(await isAllowedEmail(user.email))) {
        return false;
      }

      const email = user.email!;

      await prisma.user.upsert({
        where: { email },
        update: {
          name: user.name,
          image: user.image,
        },
        create: {
          email,
          name: user.name,
          image: user.image,
        },
      });

      return true;
    },
    async session({ session }) {
      if (session.user) {
        session.user.isAdmin = await isAdminEmail(session.user.email);
      }
      return session;
    },
  },
  pages: {
    signIn: '/auth/signin',
  }
};