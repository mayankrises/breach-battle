import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

function pickRandom<T>(arr: T[], count: number): T[] {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

export async function POST(req: NextRequest, { params }: { params: { round: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const round = parseInt(params.round, 10);
  if (isNaN(round) || round < 1) {
    return NextResponse.json({ error: "Invalid round number." }, { status: 400 });
  }

  // Get all matches in this round
  const matches = await prisma.matchup.findMany({
    where: { round },
    orderBy: { order: "asc" },
  });

  if (!matches.length) {
    return NextResponse.json({ error: `No matches found in round ${round}.` }, { status: 404 });
  }

  // Get all available challenges
  const allChallenges = await prisma.challenge.findMany({ orderBy: { createdAt: "asc" } });

  if (allChallenges.length < 2) {
    return NextResponse.json({ error: "Need at least 2 challenges in the challenge bank." }, { status: 400 });
  }

  // Pick 6-8 challenges for the round pool
  const poolSize = Math.min(Math.floor(Math.random() * 3) + 6, allChallenges.length); // 6, 7, or 8
  const roundPool = pickRandom(allChallenges, poolSize);

  // For each match, assign 2 random challenges from the round pool
  const results = [];
  for (const match of matches) {
    if (!match.teamAId || !match.teamBId) continue; // Skip bye matches

    // Delete existing assignments for this match
    await prisma.matchChallenge.deleteMany({ where: { matchupId: match.id } });

    // Pick 2 from pool for this specific match
    const matchChallenges = pickRandom(roundPool, 2);

    await prisma.matchChallenge.createMany({
      data: matchChallenges.map((c, i) => ({
        matchupId: match.id,
        challengeId: c.id,
        orderNum: i + 1,
      })),
    });

    results.push({
      matchId: match.id,
      challenges: matchChallenges.map((c) => ({ id: c.id, title: c.title })),
    });
  }

  return NextResponse.json({
    success: true,
    round,
    poolSize,
    roundPool: roundPool.map((c) => ({ id: c.id, title: c.title })),
    assignments: results,
  });
}

// GET: see current assignments for a round
export async function GET(_req: NextRequest, { params }: { params: { round: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const round = parseInt(params.round, 10);

  const matches = await prisma.matchup.findMany({
    where: { round },
    include: {
      matchChallenges: {
        include: { challenge: { select: { id: true, title: true, category: true, difficulty: true, points: true } } },
        orderBy: { orderNum: "asc" },
      },
    },
    orderBy: { order: "asc" },
  });

  return NextResponse.json(matches);
}
