import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const matchId = String(body.matchId ?? "").trim();
  const teamAId = body.teamAId ? String(body.teamAId) : null;
  const teamBId = body.teamBId ? String(body.teamBId) : null;
  const winnerId = body.winnerId ? String(body.winnerId) : null;
  const nextMatchId = body.nextMatchId ? String(body.nextMatchId) : null;
  const parseScore = (value: unknown) => {
    if (value === null || value === undefined || value === "") {
      return null;
    }

    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
      return Number.NaN;
    }

    return parsed;
  };

  const teamAScore = parseScore(body.teamAScore);
  const teamBScore = parseScore(body.teamBScore);
  const round = Number.isFinite(Number(body.round)) ? Number(body.round) : 1;
  const order = Number.isFinite(Number(body.order)) ? Number(body.order) : 0;

  if (!matchId && (!teamAId || !teamBId)) {
    return NextResponse.json({ error: "Both teams are required for a new fixture" }, { status: 400 });
  }

  if (teamAId && teamBId && teamAId === teamBId) {
    return NextResponse.json({ error: "Both teams must be different" }, { status: 400 });
  }

  if (Number.isNaN(teamAScore) || Number.isNaN(teamBScore)) {
    return NextResponse.json({ error: "Scores must be valid numbers" }, { status: 400 });
  }

  if ((teamAScore !== null && teamAScore < 0) || (teamBScore !== null && teamBScore < 0)) {
    return NextResponse.json({ error: "Scores must be zero or positive" }, { status: 400 });
  }

  const payload = {
    teamAId,
    teamBId,
    teamAScore,
    teamBScore,
    winnerId,
    nextMatchId,
    round,
    order,
  };

  if (winnerId && winnerId !== teamAId && winnerId !== teamBId) {
    return NextResponse.json({ error: "Winner must be one of the selected teams" }, { status: 400 });
  }

  const normalizedPayload = {
    ...payload,
    winnerId: winnerId && (winnerId === teamAId || winnerId === teamBId) ? winnerId : null,
  };

  const fixture = matchId
    ? await prisma.matchup.upsert({
        where: { id: matchId },
        update: normalizedPayload,
        create: { id: matchId, ...normalizedPayload },
      })
    : await prisma.matchup.create({ data: normalizedPayload });

  if (fixture.nextMatchId) {
    const nextMatch = await prisma.matchup.findUnique({ where: { id: fixture.nextMatchId } });
    if (nextMatch) {
      const useTeamASlot = fixture.order % 2 === 1;
      await prisma.matchup.update({
        where: { id: fixture.nextMatchId },
        data: useTeamASlot
          ? {
              teamAId: fixture.winnerId,
              winnerId:
                nextMatch.winnerId &&
                (nextMatch.winnerId === fixture.winnerId || nextMatch.winnerId === nextMatch.teamBId)
                  ? nextMatch.winnerId
                  : null,
            }
          : {
              teamBId: fixture.winnerId,
              winnerId:
                nextMatch.winnerId &&
                (nextMatch.winnerId === fixture.winnerId || nextMatch.winnerId === nextMatch.teamAId)
                  ? nextMatch.winnerId
                  : null,
            },
      });
    }
  }

  return NextResponse.json({ success: true, fixture });
}