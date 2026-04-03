import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { durationSeconds, endsAt } = await req.json().catch(() => ({ durationSeconds: 60 }));

  let countdownEndsAt: Date;
  if (typeof endsAt === "string" && endsAt.trim()) {
    const parsed = new Date(endsAt);
    if (Number.isNaN(parsed.getTime())) {
      return NextResponse.json({ error: "Invalid end date/time." }, { status: 400 });
    }

    if (parsed.getTime() <= Date.now()) {
      return NextResponse.json({ error: "End date/time must be in the future." }, { status: 400 });
    }

    countdownEndsAt = parsed;
  } else {
    const seconds = Number.isFinite(Number(durationSeconds)) ? Number(durationSeconds) : 60;
    countdownEndsAt = new Date(Date.now() + Math.max(10, seconds) * 1000);
  }

  const state = await prisma.tournamentState.upsert({
    where: { id: "singleton" },
    update: {
      countdownStartedAt: new Date(),
      countdownEndsAt,
    },
    create: {
      id: "singleton",
      countdownStartedAt: new Date(),
      countdownEndsAt,
    },
  });

  return NextResponse.json({ success: true, state });
}