import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    include: { team: true },
  });

  if (!user) {
    return NextResponse.json({ error: "User profile not found" }, { status: 404 });
  }

  if (user.teamId) {
    return NextResponse.json({ error: "You are already in a team" }, { status: 400 });
  }

  const { joinCode } = await req.json();
  const code = String(joinCode ?? "").trim().toUpperCase();

  if (!code) {
    return NextResponse.json({ error: "Join code is required" }, { status: 400 });
  }

  const team = await prisma.team.findUnique({
    where: { joinCode: code },
    include: { members: true },
  });

  if (!team) {
    return NextResponse.json({ error: "Invalid Join Code" }, { status: 404 });
  }

  if (team.members.length >= 3) {
    return NextResponse.json({ error: "Team is full (Max 3 members)" }, { status: 400 });
  }

  await prisma.user.update({
    where: { email: session.user.email! },
    data: { teamId: team.id },
  });

  return NextResponse.json({ success: true, teamId: team.id });
}