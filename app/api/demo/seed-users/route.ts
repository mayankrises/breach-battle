import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

const demoUsers = Array.from({ length: 9 }, (_, index) => ({
  email: `test${index + 1}@iiitl.ac.in`,
  name: `Test User ${index + 1}`,
}));

const demoTeams = [
  { name: "Alpha Hunters", joinCode: "ALP001" },
  { name: "Binary Ninjas", joinCode: "BIN001" },
  { name: "Cyber Titans", joinCode: "CYB001" },
];

export async function POST() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const teams = [];
  for (const team of demoTeams) {
    const created = await prisma.team.upsert({
      where: { name: team.name },
      update: { joinCode: team.joinCode },
      create: team,
    });
    teams.push(created);
  }

  for (let index = 0; index < demoUsers.length; index += 1) {
    const user = demoUsers[index];
    const team = teams[Math.floor(index / 3)];

    await prisma.user.upsert({
      where: { email: user.email },
      update: {
        name: user.name,
        teamId: team.id,
      },
      create: {
        email: user.email,
        name: user.name,
        teamId: team.id,
      },
    });

    await prisma.testLoginUser.upsert({
      where: { email: user.email },
      update: { name: user.name },
      create: {
        email: user.email,
        name: user.name,
      },
    });
  }

  return NextResponse.json({
    success: true,
    usersSeeded: demoUsers.length,
    teamsSeeded: teams.length,
  });
}