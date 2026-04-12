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
  const teamId = body?.teamId ? String(body.teamId) : null;

  if (!teamId) {
    return NextResponse.json({ error: "teamId is required" }, { status: 400 });
  }

  const team = await prisma.team.findUnique({ where: { id: teamId } });
  if (!team) {
    return NextResponse.json({ error: "Team not found" }, { status: 404 });
  }

  if (team.disqualified) {
    return NextResponse.json({ error: "Team is already disqualified" }, { status: 400 });
  }

  // Find all active matchups involving this team
  const matchups = await prisma.matchup.findMany({
    where: {
      OR: [{ teamAId: teamId }, { teamBId: teamId }],
      winnerId: null, // Only unresolved matches
    },
  });

  // For each matchup, set the opponent as winner and propagate to next match
  for (const match of matchups) {
    const opponentId = match.teamAId === teamId ? match.teamBId : match.teamAId;

    if (!opponentId) continue; // No opponent (bye), skip

    // Declare opponent as winner
    await prisma.matchup.update({
      where: { id: match.id },
      data: { winnerId: opponentId },
    });

    // Propagate winner to the next match if it exists
    if (match.nextMatchId) {
      const nextMatch = await prisma.matchup.findUnique({ where: { id: match.nextMatchId } });
      if (nextMatch) {
        const useTeamASlot = match.order % 2 === 1;
        await prisma.matchup.update({
          where: { id: match.nextMatchId },
          data: useTeamASlot
            ? {
                teamAId: opponentId,
                winnerId:
                  nextMatch.winnerId &&
                  (nextMatch.winnerId === opponentId || nextMatch.winnerId === nextMatch.teamBId)
                    ? nextMatch.winnerId
                    : null,
              }
            : {
                teamBId: opponentId,
                winnerId:
                  nextMatch.winnerId &&
                  (nextMatch.winnerId === opponentId || nextMatch.winnerId === nextMatch.teamAId)
                    ? nextMatch.winnerId
                    : null,
              },
        });
      }
    }
  }

  // Mark team as disqualified (keep them in the list)
  await prisma.team.update({
    where: { id: teamId },
    data: { disqualified: true },
  });

  return NextResponse.json({ success: true, matchesResolved: matchups.length });
}
