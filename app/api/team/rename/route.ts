import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const requester = await prisma.user.findUnique({ where: { email: session.user.email } });

  if (!requester) {
    return NextResponse.json({ error: "User profile not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const name = String(body?.name ?? "").trim();
  const requestedTeamId = body?.teamId ? String(body.teamId) : null;

  if (!name) {
    return NextResponse.json({ error: "Team name is required" }, { status: 400 });
  }

  const targetTeamId = session.user.isAdmin
    ? requestedTeamId ?? requester.teamId
    : requester.teamId;

  if (!targetTeamId) {
    return NextResponse.json({ error: "No team selected" }, { status: 400 });
  }

  try {
    const team = await prisma.team.update({
      where: { id: targetTeamId },
      data: { name },
    });

    return NextResponse.json({ success: true, team });
  } catch {
    return NextResponse.json({ error: "Team name already exists" }, { status: 400 });
  }
}