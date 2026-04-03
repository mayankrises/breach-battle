import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const teamA = await prisma.team.upsert({
    where: { name: "Demo Red Team" },
    update: { joinCode: "DEMOA1" },
    create: {
      name: "Demo Red Team",
      joinCode: "DEMOA1",
    },
  });

  const teamB = await prisma.team.upsert({
    where: { name: "Demo Blue Team" },
    update: { joinCode: "DEMOB1" },
    create: {
      name: "Demo Blue Team",
      joinCode: "DEMOB1",
    },
  });

  const existing = await prisma.matchup.findFirst({
    where: {
      round: 1,
      order: 1,
    },
  });

  const fixture = existing
    ? await prisma.matchup.update({
        where: { id: existing.id },
        data: {
          teamAId: teamA.id,
          teamBId: teamB.id,
          winnerId: null,
          nextMatchId: null,
        },
      })
    : await prisma.matchup.create({
        data: {
          round: 1,
          order: 1,
          teamAId: teamA.id,
          teamBId: teamB.id,
          winnerId: null,
          nextMatchId: null,
        },
      });

  return NextResponse.json({
    success: true,
    message: "Demo teams and fixture seeded",
    fixture,
  });
}