import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest, { params }: { params: { matchId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { challengeId, flag } = body;

  if (!challengeId || !flag) {
    return NextResponse.json({ error: "challengeId and flag are required." }, { status: 400 });
  }

  // Get user's team and ID
  const user = await prisma.user.findUnique({
    where: { email: session.user.email! },
    select: { id: true, teamId: true },
  });

  if (!user?.id || !user?.teamId) {
    return NextResponse.json({ error: "You are not in a team or user record missing." }, { status: 403 });
  }

  const matchup = await prisma.matchup.findUnique({
    where: { id: params.matchId },
    include: {
      matchChallenges: { include: { challenge: true } },
      session: true,
    },
  });

  if (!matchup) return NextResponse.json({ error: "Match not found" }, { status: 404 });

  // Verify user's team is in this match
  if (matchup.teamAId !== user.teamId && matchup.teamBId !== user.teamId) {
    return NextResponse.json({ error: "Not your match." }, { status: 403 });
  }

  // Check match is active — SCHEDULED means challenges are not yet revealed
  if (!matchup.session) {
    return NextResponse.json({ error: "Match has not started yet." }, { status: 400 });
  }
  if (matchup.session.status === "SCHEDULED") {
    return NextResponse.json({ error: "Match has not started yet. Wait for the countdown." }, { status: 400 });
  }

  const now = new Date();
  if (now > matchup.session.endsAt) {
    return NextResponse.json({ error: "Match time has expired." }, { status: 400 });
  }

  if (matchup.winnerId) {
    return NextResponse.json({ error: "Match already has a winner." }, { status: 400 });
  }

  // Verify the challenge is in this match
  const matchChallenge = matchup.matchChallenges.find((mc) => mc.challengeId === challengeId);
  if (!matchChallenge) {
    return NextResponse.json({ error: "Challenge not in this match." }, { status: 400 });
  }

  // Check if already solved correctly by this team
  const alreadySolved = await prisma.challengeSubmission.findFirst({
    where: { teamId: user.teamId, matchupId: params.matchId, challengeId, isCorrect: true },
  });

  if (alreadySolved) {
    return NextResponse.json({ error: "Already solved this challenge.", alreadySolved: true }, { status: 400 });
  }

  // Compare flag (case-insensitive, trimmed)
  const isCorrect =
    flag.trim().toLowerCase() === matchChallenge.challenge.flag.trim().toLowerCase();

  await prisma.challengeSubmission.create({
    data: {
      teamId: user.teamId,
      userId: user.id,
      matchupId: params.matchId,
      challengeId,
      flag: flag.trim(),
      isCorrect,
      solvedAt: now,
    },
  });

  if (!isCorrect) {
    return NextResponse.json({ correct: false, message: "Incorrect flag. Try again." });
  }

  // Count correct solves for this team in this match
  const teamSolves = await prisma.challengeSubmission.count({
    where: { teamId: user.teamId, matchupId: params.matchId, isCorrect: true },
  });

  const totalChallenges = matchup.matchChallenges.length;

  // Win condition: solve all challenges first (or more than opponent)
  if (teamSolves >= totalChallenges) {
    await declareWinner(params.matchId, user.teamId);
    return NextResponse.json({ correct: true, won: true, message: "Challenge solved! Your team wins the match!" });
  }

  return NextResponse.json({
    correct: true,
    won: false,
    message: `Challenge solved! (${teamSolves}/${totalChallenges} complete)`,
  });
}

async function declareWinner(matchupId: string, winnerId: string) {
  const matchup = await prisma.matchup.findUnique({ where: { id: matchupId } });
  if (!matchup) return;

  await prisma.matchup.update({
    where: { id: matchupId },
    data: { winnerId },
  });

  await prisma.matchSession.update({
    where: { matchupId },
    data: { status: "COMPLETED" },
  });

  // Advance winner to next round
  if (matchup.nextMatchId) {
    const isOddOrder = matchup.order % 2 !== 0;
    await prisma.matchup.update({
      where: { id: matchup.nextMatchId },
      data: isOddOrder ? { teamAId: winnerId } : { teamBId: winnerId },
    });
  }
}
