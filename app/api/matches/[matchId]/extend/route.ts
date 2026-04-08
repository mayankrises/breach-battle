import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

// POST: extend a match session's end time
// body: { extraMinutes: number }
export async function POST(req: NextRequest, { params }: { params: { matchId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const extraMinutes = Number(body.extraMinutes);

  if (!extraMinutes || extraMinutes < 1 || extraMinutes > 120) {
    return NextResponse.json({ error: "extraMinutes must be between 1 and 120." }, { status: 400 });
  }

  const matchSession = await prisma.matchSession.findUnique({ where: { matchupId: params.matchId } });

  if (!matchSession) {
    return NextResponse.json({ error: "No session for this match yet." }, { status: 404 });
  }
  if (matchSession.status === "COMPLETED") {
    return NextResponse.json({ error: "Match is already completed." }, { status: 400 });
  }

  const newEndsAt = new Date(matchSession.endsAt.getTime() + extraMinutes * 60 * 1000);

  const updated = await prisma.matchSession.update({
    where: { matchupId: params.matchId },
    data: { endsAt: newEndsAt },
  });

  return NextResponse.json({ success: true, newEndsAt: updated.endsAt, extraMinutes });
}
