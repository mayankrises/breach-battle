import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    include: { team: { include: { members: true } } },
  });

  if (!user?.teamId) {
    return NextResponse.json({ error: "You are not in a team." }, { status: 400 });
  }

  const team = user.team!;

  // Remove user from team
  await prisma.user.update({
    where: { id: user.id },
    data: { teamId: null },
  });

  // If team is now empty, delete it
  const remainingMembers = team.members.filter((m) => m.id !== user.id);
  if (remainingMembers.length === 0) {
    await prisma.team.delete({ where: { id: team.id } });
  }

  return NextResponse.json({ success: true });
}
