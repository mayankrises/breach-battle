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
    include: { session: true, matchChallenges: true },
  });

  if (!matchup) return NextResponse.json({ error: "Match not found" }, { status: 404 });

  const now = new Date();
  const s = matchup.session;

  if (s) {
    // SCHEDULED → ACTIVE: scheduled start time has passed
    if (s.status === "SCHEDULED" && now >= s.scheduledStartAt) {
      await prisma.matchSession.update({
        where: { matchupId: params.matchId },
        data: { status: "ACTIVE" },
      });
    }

    // ACTIVE → COMPLETED: 15-min timer expired, determine winner
    if (
      (s.status === "ACTIVE" || (s.status === "SCHEDULED" && now >= s.scheduledStartAt)) &&
      now > s.endsAt &&
      !matchup.winnerId
    ) {
      const submissions = await prisma.challengeSubmission.findMany({
        where: { matchupId: params.matchId, isCorrect: true },
      });

      const teamASolves = submissions.filter((sub) => sub.teamId === matchup.teamAId).length;
      const teamBSolves = submissions.filter((sub) => sub.teamId === matchup.teamBId).length;

      let winnerId: string | null = null;
      if (teamASolves > teamBSolves && matchup.teamAId) winnerId = matchup.teamAId;
      else if (teamBSolves > teamASolves && matchup.teamBId) winnerId = matchup.teamBId;

      if (winnerId) {
        await prisma.matchup.update({ where: { id: params.matchId }, data: { winnerId } });
        if (matchup.nextMatchId) {
          const isOddOrder = matchup.order % 2 !== 0;
          await prisma.matchup.update({
            where: { id: matchup.nextMatchId },
            data: isOddOrder ? { teamAId: winnerId } : { teamBId: winnerId },
          });
        }
      }

      await prisma.matchSession.update({
        where: { matchupId: params.matchId },
        data: { status: "COMPLETED" },
      });
    }
  }

  // Refetch latest state
  const updated = await prisma.matchup.findUnique({
    where: { id: params.matchId },
    include: { session: true },
  });

  const correctSubmissions = await prisma.challengeSubmission.findMany({
    where: { matchupId: params.matchId, isCorrect: true },
  });

  return NextResponse.json(
    {
      matchup: updated,
      submissions: correctSubmissions,
      teamASolves: correctSubmissions.filter((s) => s.teamId === updated?.teamAId).length,
      teamBSolves: correctSubmissions.filter((s) => s.teamId === updated?.teamBId).length,
      totalChallenges: matchup.matchChallenges.length,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
