import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

const MATCH_DURATION_MS = 15 * 60 * 1000; // 15 minutes

export async function POST(req: NextRequest, { params }: { params: { matchId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const matchup = await prisma.matchup.findUnique({
    where: { id: params.matchId },
    include: { session: true, matchChallenges: true },
  });

  if (!matchup) return NextResponse.json({ error: "Match not found" }, { status: 404 });
  if (!matchup.teamAId || !matchup.teamBId)
    return NextResponse.json({ error: "Both teams must be assigned before scheduling." }, { status: 400 });
  if (matchup.matchChallenges.length < 2)
    return NextResponse.json({ error: "Assign challenges to this match first." }, { status: 400 });
  if (matchup.session?.status === "ACTIVE")
    return NextResponse.json({ error: "Match is already running." }, { status: 400 });
  if (matchup.session?.status === "COMPLETED")
    return NextResponse.json({ error: "Match has already completed." }, { status: 400 });

  const body = await req.json().catch(() => ({}));

  // scheduledStartAt: ISO string supplied by admin, or "now" if not provided
  let scheduledStartAt: Date;
  if (body.scheduledStartAt) {
    scheduledStartAt = new Date(body.scheduledStartAt);
    if (isNaN(scheduledStartAt.getTime()) || scheduledStartAt < new Date()) {
      return NextResponse.json({ error: "scheduledStartAt must be a valid future datetime." }, { status: 400 });
    }
  } else {
    // Start immediately — already ACTIVE
    scheduledStartAt = new Date();
  }

  const endsAt = new Date(scheduledStartAt.getTime() + MATCH_DURATION_MS);
  const isImmediate = scheduledStartAt <= new Date(Date.now() + 2000); // within 2 s = "now"
  const status = isImmediate ? "ACTIVE" : "SCHEDULED";

  const matchSession = await prisma.matchSession.upsert({
    where: { matchupId: params.matchId },
    update: { scheduledStartAt, endsAt, status },
    create: { matchupId: params.matchId, scheduledStartAt, endsAt, status },
  });

  return NextResponse.json({ success: true, session: matchSession });
}
