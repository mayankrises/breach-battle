import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET(_req: NextRequest, { params }: { params: { matchId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const matchup = await prisma.matchup.findUnique({
    where: { id: params.matchId },
    include: {
      matchChallenges: {
        include: { challenge: true },
        orderBy: { orderNum: "asc" },
      },
      session: true,
    },
  });

  if (!matchup) return NextResponse.json({ error: "Match not found" }, { status: 404 });

  // Verify the requesting user's team is in this match
  const user = await prisma.user.findUnique({
    where: { email: session.user.email! },
    select: { teamId: true },
  });

  const isAdmin = session.user.isAdmin;
  const isParticipant =
    user?.teamId && (matchup.teamAId === user.teamId || matchup.teamBId === user.teamId);

  if (!isAdmin && !isParticipant) {
    return NextResponse.json({ error: "Not your match" }, { status: 403 });
  }

  // Get team names
  const teamIds = [matchup.teamAId, matchup.teamBId].filter(Boolean) as string[];
  const teams = await prisma.team.findMany({
    where: { id: { in: teamIds } },
    select: { id: true, name: true },
  });
  const teamMap = new Map(teams.map((t) => [t.id, t]));

  // Get submissions for this match
  const submissions = await prisma.challengeSubmission.findMany({
    where: { matchupId: params.matchId },
    orderBy: { solvedAt: "asc" },
  });

  const isMatchActive = matchup.session?.status === "ACTIVE";
  const isMatchCompleted = matchup.session?.status === "COMPLETED" || Boolean(matchup.winnerId);

  // Redact challenge content until the match is ACTIVE (or completed so teams can review)
  const challengesForResponse = matchup.matchChallenges.map((mc) => ({
    ...mc,
    challenge:
      isAdmin || isMatchActive || isMatchCompleted
        ? { ...mc.challenge, flag: isAdmin ? mc.challenge.flag : undefined }
        : {
            // Before match starts: only reveal title + category/difficulty/points, nothing else
            id: mc.challenge.id,
            title: "???",
            description: null,
            category: mc.challenge.category,
            difficulty: mc.challenge.difficulty,
            points: mc.challenge.points,
            fileUrls: [],
            flag: undefined,
          },
  }));

  return NextResponse.json(
    {
      ...matchup,
      teamA: matchup.teamAId ? teamMap.get(matchup.teamAId) ?? null : null,
      teamB: matchup.teamBId ? teamMap.get(matchup.teamBId) ?? null : null,
      matchChallenges: challengesForResponse,
      submissions,
      userTeamId: user?.teamId ?? null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
