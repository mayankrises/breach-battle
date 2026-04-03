import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import AdminPanel from "@/components/AdminPanel";
import ParticipantView from "@/components/ParticipantView";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";

export default async function Dashboard() {
  const session = await getServerSession(authOptions);

  if (!session) redirect("/auth/signin");

  const [teams, fixtures, tournamentState, adminAccounts, testUsers] = await Promise.all([
    prisma.team.findMany({ include: { members: true }, orderBy: { createdAt: "asc" } }),
    prisma.matchup.findMany({ orderBy: { order: "asc" } }),
    prisma.tournamentState.findUnique({ where: { id: "singleton" } }),
    prisma.adminAccount.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.testLoginUser.findMany({ orderBy: { createdAt: "asc" } }),
  ]);

  const teamMap = new Map(teams.map((team) => [team.id, team]));
  const fixtureDisplay = fixtures.map((match) => ({
    ...match,
    teamA: match.teamAId ? teamMap.get(match.teamAId) ?? null : null,
    teamB: match.teamBId ? teamMap.get(match.teamBId) ?? null : null,
    winner: match.winnerId ? teamMap.get(match.winnerId) ?? null : null,
  }));

  // Admin Side View
  if (session.user.isAdmin) {
    return (
      <AdminPanel
        teams={teams}
        fixtures={fixtureDisplay}
        tournamentState={tournamentState}
        adminAccounts={adminAccounts}
        testUsers={testUsers}
      />
    );
  }

  // Participant Side View
  const user = await prisma.user.findUnique({
    where: { email: session.user.email! },
    include: { team: { include: { members: true } } }
  });

  return (
    <div className="container mx-auto max-w-7xl p-6">
      <header className="mb-8 flex flex-col gap-4 rounded-3xl border border-white/10 bg-slate-950/80 p-6 text-white shadow-2xl shadow-black/20 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm uppercase tracking-[0.3em] text-red-300">Breach Battle</p>
          <h1 className="text-3xl font-black tracking-tight">Fast-paced knockout tournament</h1>
        </div>
        <div className="text-right">
          <p className="text-sm font-medium">{user?.name}</p>
          <p className="text-xs text-gray-500">{user?.email}</p>
        </div>
      </header>

      <ParticipantView 
        userTeam={user?.team} 
        fixtures={fixtureDisplay} 
        tournamentState={tournamentState}
      />
    </div>
  );
}