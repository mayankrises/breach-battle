import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const envUsers = (process.env.TEST_USER_EMAILS || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

  if (process.env.TEST_OAUTH_EMAIL) {
    envUsers.push(process.env.TEST_OAUTH_EMAIL.toLowerCase());
  }

  let dbUsers: Array<{ email: string }> = [];
  try {
    dbUsers = await prisma.testLoginUser.findMany({
      orderBy: { createdAt: "asc" },
      select: { email: true },
    });
  } catch {
    dbUsers = [];
  }

  const merged = Array.from(new Set([...envUsers, ...dbUsers.map((user) => user.email.toLowerCase())]));

  return NextResponse.json({ users: merged });
}