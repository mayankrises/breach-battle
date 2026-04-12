import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const userId = body?.userId ? String(body.userId) : null;

  if (!userId) {
    return NextResponse.json({ error: "userId is required" }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { team: { include: { members: true } } },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (!user.teamId) {
    return NextResponse.json({ error: "User is not in a team" }, { status: 400 });
  }

  const team = user.team!;

  // Remove user from team
  await prisma.user.update({ where: { id: userId }, data: { teamId: null } });

  // If team is now empty, delete it
  const remaining = team.members.filter((m) => m.id !== userId);
  if (remaining.length === 0) {
    await prisma.team.delete({ where: { id: team.id } });
  }

  return NextResponse.json({ success: true });
}
