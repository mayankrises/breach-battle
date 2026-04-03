import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { regenerateFixturesFromTeams } from "@/lib/fixtures";

export async function POST() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await regenerateFixturesFromTeams();

  if (result.teams < 2) {
    return NextResponse.json({ error: "Need at least 2 teams to generate fixture" }, { status: 400 });
  }

  return NextResponse.json({
    success: true,
    rounds: result.rounds,
    matches: result.matches,
    teams: result.teams,
    byes: result.byes,
  });
}