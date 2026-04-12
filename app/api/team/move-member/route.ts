import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const userId = body?.userId ? String(body.userId) : null;
  const targetTeamId = body?.targetTeamId ? String(body.targetTeamId) : null;

  if (!userId || !targetTeamId) {
    return NextResponse.json({ error: "userId and targetTeamId are required" }, { status: 400 });
  }

  const [user, targetTeam] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      include: { team: { include: { members: true } } },
    }),
    prisma.team.findUnique({
      where: { id: targetTeamId },
      include: { members: true },
    }),
  ]);

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (!targetTeam) {
    return NextResponse.json({ error: "Target team not found" }, { status: 404 });
  }

  if (user.teamId === targetTeamId) {
    return NextResponse.json({ error: "User is already in this team" }, { status: 400 });
  }

  if (targetTeam.members.length >= 3) {
    return NextResponse.json({ error: "Target team is full (max 3 members)" }, { status: 400 });
  }

  const oldTeam = user.team;

  // Move user to new team
  await prisma.user.update({ where: { id: userId }, data: { teamId: targetTeamId } });

  // If old team is now empty, delete it
  if (oldTeam) {
    const remainingOld = oldTeam.members.filter((m) => m.id !== userId);
    if (remainingOld.length === 0) {
      await prisma.team.delete({ where: { id: oldTeam.id } });
    }
  }

  return NextResponse.json({ success: true });
}
