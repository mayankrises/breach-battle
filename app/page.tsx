import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import AdminPanel from "@/components/AdminPanel";
import ParticipantView from "@/components/ParticipantView";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";

export default async function Dashboard() {
  const session = await getServerSession(authOptions);

  if (!session) redirect("/auth/signin");

  // Fetch core data needed by both admin and participant views
  const [teams, fixtures, tournamentState] = await Promise.all([
    prisma.team.findMany({ include: { members: true }, orderBy: { createdAt: "asc" } }),
    prisma.matchup.findMany({
      orderBy: { order: "asc" },
      include: {
        matchChallenges: { select: { id: true, orderNum: true, challengeId: true } },
        submissions: {
          where: { isCorrect: true },
          select: { teamId: true, challengeId: true },
        },
        session: { select: { status: true, scheduledStartAt: true, endsAt: true } },
      },
    }),
    prisma.tournamentState.findUnique({ where: { id: "singleton" } }),
  ]);

  // Admin-only data — skip entirely for regular participants to reduce DB load
  const [adminAccounts, testUsers, challenges] = session.user.isAdmin
    ? await Promise.all([
        prisma.adminAccount.findMany({ orderBy: { createdAt: "asc" } }),
        prisma.testLoginUser.findMany({ orderBy: { createdAt: "asc" } }),
        prisma.challenge.findMany({ orderBy: { createdAt: "asc" } }),
      ])
    : [[], [], []];

  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const fixtureDisplay = fixtures.map((match) => ({
    ...match,
    teamA: match.teamAId ? teamMap.get(match.teamAId) ?? null : null,
    teamB: match.teamBId ? teamMap.get(match.teamBId) ?? null : null,
    winner: match.winnerId ? teamMap.get(match.winnerId) ?? null : null,
  }));

  // Admin view
  if (session.user.isAdmin) {
    return (
      <AdminPanel
        teams={teams}
        fixtures={fixtureDisplay}
        tournamentState={tournamentState}
        adminAccounts={adminAccounts}
        testUsers={testUsers}
        challenges={challenges}
      />
    );
  }

  // Participant view
  const user = await prisma.user.findUnique({
    where: { email: session.user.email! },
    include: {
      team: { include: { members: true } },
      _count: {
        select: { submissions: { where: { isCorrect: true } } }
      }
    },
  });

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Ambient background */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 right-0 h-80 w-80 rounded-full bg-red-500/4 blur-3xl" />
        <div className="absolute bottom-0 left-1/4 h-64 w-64 rounded-full bg-cyan-500/4 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-5xl p-4 sm:p-6">
        {/* Header */}
        <header className="mb-6 rounded-2xl border border-red-500/20 bg-slate-900/80 p-5 backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {user?.image ? (
                <img src={user.image} alt={user.name || ""} className="h-12 w-12 rounded-xl border border-white/10" />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-white/5">
                  <span className="text-xl font-bold text-slate-400">{(user?.name || user?.email || "?")[0].toUpperCase()}</span>
                </div>
              )}
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-red-400 mb-0.5">
                  Breach Battle
                </p>
                <h1 className="text-2xl font-black tracking-tight text-white">
                  Fast-paced CTF Knockout
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">Solve challenges. Eliminate opponents. Rise to the top.</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold text-white">{user?.name}</p>
              <p className="text-xs text-slate-500">{user?.email}</p>
            </div>
          </div>
        </header>

        <ParticipantView
          user={user}
          userTeam={user?.team}
          fixtures={fixtureDisplay}
          tournamentState={tournamentState}
          solveCount={user?._count?.submissions ?? 0}
        />
      </div>
    </div>
  );
}
