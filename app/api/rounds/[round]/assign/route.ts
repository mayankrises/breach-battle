import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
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

  const body = await req.json().catch(() => ({}));
  // challengesPerMatch: how many challenges each match gets (default 2)
  const challengesPerMatch: number = Math.max(1, parseInt(body.challengesPerMatch ?? "2", 10));

  const matches = await prisma.matchup.findMany({
    where: { round },
    orderBy: { order: "asc" },
  });

  if (!matches.length) {
    return NextResponse.json({ error: `No matches found in round ${round}.` }, { status: 404 });
  }

  const liveMatches = matches.filter((m) => m.teamAId && m.teamBId);
  if (!liveMatches.length) {
    return NextResponse.json({ error: "No matches with both teams assigned in this round." }, { status: 400 });
  }

  // Only use challenges tagged for this round; fall back to untagged (round = null) ones if none exist
  const roundChallenges = await prisma.challenge.findMany({
    where: { round },
    orderBy: { createdAt: "asc" },
  });
  const allChallenges = roundChallenges.length > 0
    ? roundChallenges
    : await prisma.challenge.findMany({ where: { round: null }, orderBy: { createdAt: "asc" } });

  if (allChallenges.length === 0) {
    return NextResponse.json({
      error: `No challenges assigned to round ${round}. Tag challenges with round ${round} (or leave round blank for a global pool).`,
    }, { status: 400 });
  }
  if (allChallenges.length < challengesPerMatch) {
    return NextResponse.json({
      error: `Need at least ${challengesPerMatch} challenges for round ${round}. Only ${allChallenges.length} available.`,
    }, { status: 400 });
  }

  // Shuffle round pool, then distribute sequentially — no match gets the same challenge as another
  const totalNeeded = liveMatches.length * challengesPerMatch;
  let pool = shuffle(allChallenges);

  // If pool smaller than needed, repeat the pool (cycle)
  while (pool.length < totalNeeded) {
    pool = [...pool, ...shuffle(allChallenges)];
  }

  const results = [];
  for (let i = 0; i < liveMatches.length; i++) {
    const match = liveMatches[i];
    const slice = pool.slice(i * challengesPerMatch, i * challengesPerMatch + challengesPerMatch);

    await prisma.matchChallenge.deleteMany({ where: { matchupId: match.id } });
    await prisma.matchChallenge.createMany({
      data: slice.map((c, idx) => ({
        matchupId: match.id,
        challengeId: c.id,
        orderNum: idx + 1,
      })),
    });

    results.push({
      matchId: match.id,
      challenges: slice.map((c) => ({ id: c.id, title: c.title })),
    });
  }

  return NextResponse.json({ success: true, round, challengesPerMatch, assignments: results });
}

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
