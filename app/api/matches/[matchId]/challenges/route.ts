import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

// GET: current challenge assignments for a match
export async function GET(_req: NextRequest, { params }: { params: { matchId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const assignments = await prisma.matchChallenge.findMany({
    where: { matchupId: params.matchId },
    include: { challenge: true },
    orderBy: { orderNum: "asc" },
  });

  return NextResponse.json(assignments);
}

// PUT: manually set challenges for a match
// body: { challengeIds: string[] }  — ordered list, replaces existing
export async function PUT(req: NextRequest, { params }: { params: { matchId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const challengeIds: string[] = body.challengeIds ?? [];

  if (!Array.isArray(challengeIds) || challengeIds.length === 0) {
    return NextResponse.json({ error: "challengeIds must be a non-empty array." }, { status: 400 });
  }

  // Verify challenges exist
  const challenges = await prisma.challenge.findMany({ where: { id: { in: challengeIds } } });
  if (challenges.length !== challengeIds.length) {
    return NextResponse.json({ error: "One or more challenge IDs are invalid." }, { status: 400 });
  }

  // Replace assignments
  await prisma.matchChallenge.deleteMany({ where: { matchupId: params.matchId } });
  await prisma.matchChallenge.createMany({
    data: challengeIds.map((id, i) => ({
      matchupId: params.matchId,
      challengeId: id,
      orderNum: i + 1,
    })),
  });

  const updated = await prisma.matchChallenge.findMany({
    where: { matchupId: params.matchId },
    include: { challenge: { select: { id: true, title: true, category: true, difficulty: true, points: true } } },
    orderBy: { orderNum: "asc" },
  });

  return NextResponse.json({ success: true, assignments: updated });
}
