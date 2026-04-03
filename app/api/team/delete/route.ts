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

  const requester = await prisma.user.findUnique({ where: { email: session.user.email } });

  if (!requester) {
    return NextResponse.json({ error: "User profile not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const requestedTeamId = body?.teamId ? String(body.teamId) : null;

  let targetTeamId: string | null = null;
  if (session.user.isAdmin && requestedTeamId) {
    targetTeamId = requestedTeamId;
  } else {
    targetTeamId = requester.teamId;
  }

  if (!targetTeamId) {
    return NextResponse.json({ error: "No team selected for deletion" }, { status: 400 });
  }

  if (!session.user.isAdmin && requester.teamId !== targetTeamId) {
    return NextResponse.json({ error: "You can only delete your own team" }, { status: 403 });
  }

  const existingTeam = await prisma.team.findUnique({ where: { id: targetTeamId } });
  if (!existingTeam) {
    return NextResponse.json({ error: "Team not found" }, { status: 404 });
  }

  await prisma.$transaction([
    prisma.user.updateMany({
      where: { teamId: targetTeamId },
      data: { teamId: null },
    }),
    prisma.matchup.updateMany({
      where: { teamAId: targetTeamId },
      data: { teamAId: null, winnerId: null },
    }),
    prisma.matchup.updateMany({
      where: { teamBId: targetTeamId },
      data: { teamBId: null, winnerId: null },
    }),
    prisma.matchup.updateMany({
      where: { winnerId: targetTeamId },
      data: { winnerId: null },
    }),
    prisma.team.delete({ where: { id: targetTeamId } }),
  ]);

  await regenerateFixturesFromTeams();

  return NextResponse.json({ success: true, deletedTeamId: targetTeamId });
}