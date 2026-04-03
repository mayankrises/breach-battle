import crypto from "crypto";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { regenerateFixturesFromTeams } from "@/lib/fixtures";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({ where: { email: session.user.email } });

  if (!user) {
    return NextResponse.json({ error: "User profile not found" }, { status: 404 });
  }

  if (user.teamId) {
    return NextResponse.json({ error: "You are already in a team" }, { status: 400 });
  }

  const { name } = await req.json();
  const teamName = String(name ?? "").trim();

  if (!teamName) {
    return NextResponse.json({ error: "Team name is required" }, { status: 400 });
  }

  const joinCode = crypto.randomBytes(3).toString("hex").toUpperCase();

  try {
    const team = await prisma.team.create({
      data: {
        name: teamName,
        joinCode,
        members: {
          connect: { email: session.user.email },
        },
      },
      include: { members: true },
    });

    await regenerateFixturesFromTeams();

    return NextResponse.json(team);
  } catch {
    return NextResponse.json({ error: "Team name already exists" }, { status: 400 });
  }
}