import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  const envUsers = (process.env.TEST_USER_EMAILS || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

  if (process.env.TEST_OAUTH_EMAIL) {
    envUsers.push(process.env.TEST_OAUTH_EMAIL.toLowerCase());
  }

  const dbUsers = await prisma.testLoginUser.findMany({ orderBy: { createdAt: "asc" } });
  const merged = Array.from(new Set([...envUsers, ...dbUsers.map((user) => user.email.toLowerCase())]));

  return NextResponse.json({ users: merged });
}