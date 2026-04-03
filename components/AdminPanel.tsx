"use client";
import { Play, Settings, ShieldCheck, Save, Plus, UserCog, UserPlus, Trash2, LogIn } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { signIn, signOut } from "next-auth/react";
import FixtureBracket from "@/components/FixtureBracket";

type BasicEntity = {
  id: string;
  email?: string;
  name?: string | null;
};

export default function AdminPanel({ teams, fixtures, tournamentState, adminAccounts, testUsers }: any) {
  const router = useRouter();
  const [newMatch, setNewMatch] = useState({ teamAId: "", teamBId: "", teamAScore: "", teamBScore: "", round: 1, order: fixtures.length });
  const [now, setNow] = useState(Date.now());
  const [seedStatus, setSeedStatus] = useState("");
  const [generationStatus, setGenerationStatus] = useState("");
  const [seedUsersStatus, setSeedUsersStatus] = useState("");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newTestUserEmail, setNewTestUserEmail] = useState("");
  const [newTestUserName, setNewTestUserName] = useState("");
  const [adminStatus, setAdminStatus] = useState("");
  const [testUserStatus, setTestUserStatus] = useState("");
  const [teamActionStatus, setTeamActionStatus] = useState("");
  const [testLoginStatus, setTestLoginStatus] = useState("");
  const [countdownEndInput, setCountdownEndInput] = useState("");

  const toDateTimeLocalValue = (value: Date) => {
    const offset = value.getTimezoneOffset();
    const local = new Date(value.getTime() - offset * 60000);
    return local.toISOString().slice(0, 16);
  };

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (tournamentState?.countdownEndsAt) {
      setCountdownEndInput(toDateTimeLocalValue(new Date(tournamentState.countdownEndsAt)));
      return;
    }

    setCountdownEndInput(toDateTimeLocalValue(new Date(Date.now() + 60 * 1000)));
  }, [tournamentState?.countdownEndsAt]);

  const countdownText = useMemo(() => {
    if (!tournamentState?.countdownEndsAt) {
      return "Countdown not started";
    }

    const remaining = Math.max(0, Math.floor((new Date(tournamentState.countdownEndsAt).getTime() - now) / 1000));
    const minutes = Math.floor(remaining / 60);
    const seconds = String(remaining % 60).padStart(2, "0");
    return `${minutes}:${seconds}`;
  }, [now, tournamentState?.countdownEndsAt]);

  const startCountdown = async () => {
    const selectedEnd = countdownEndInput ? new Date(countdownEndInput) : null;
    const validSelectedEnd = selectedEnd && !Number.isNaN(selectedEnd.getTime()) ? selectedEnd : null;

    await fetch("/api/tournament/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validSelectedEnd ? { endsAt: validSelectedEnd.toISOString() } : { durationSeconds: 60 }),
    });
    router.refresh();
  };

  const updateFixture = async (payload: any) => {
    const res = await fetch("/api/fixtures/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      router.refresh();
      return;
    }

    const data = await res.json().catch(() => ({}));
    setGenerationStatus(data?.error || "Failed to update fixture.");
  };

  const seedDemoFixture = async () => {
    setSeedStatus("Seeding demo fixture...");
    const res = await fetch("/api/demo/seed", { method: "POST" });
    if (res.ok) {
      setSeedStatus("Demo fixture ready.");
      router.refresh();
      return;
    }

    const data = await res.json().catch(() => ({}));
    setSeedStatus(data?.error || "Failed to seed demo fixture.");
  };

  const generateFixtureFromTeams = async () => {
    setGenerationStatus("Generating fixture from teams...");
    const res = await fetch("/api/fixtures/generate", { method: "POST" });

    if (res.ok) {
      setGenerationStatus("Fixture generated from registered teams.");
      router.refresh();
      return;
    }

    const data = await res.json().catch(() => ({}));
    setGenerationStatus(data?.error || "Failed to generate fixture.");
  };

  const seedTestUsers = async () => {
    setSeedUsersStatus("Seeding 9 test users...");
    const res = await fetch("/api/demo/seed-users", { method: "POST" });

    if (res.ok) {
      setSeedUsersStatus("9 test users and teams are ready.");
      router.refresh();
      return;
    }

    const data = await res.json().catch(() => ({}));
    setSeedUsersStatus(data?.error || "Failed to seed test users.");
  };

  const addAdminAccount = async () => {
    setAdminStatus("Adding admin account...");
    const res = await fetch("/api/admin/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: newAdminEmail }),
    });

    if (res.ok) {
      setAdminStatus("Admin account added.");
      setNewAdminEmail("");
      router.refresh();
      return;
    }

    const data = await res.json().catch(() => ({}));
    setAdminStatus(data?.error || "Failed to add admin account.");
  };

  const addTestUser = async () => {
    setTestUserStatus("Adding test user...");
    const res = await fetch("/api/admin/test-users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: newTestUserEmail, name: newTestUserName }),
    });

    if (res.ok) {
      setTestUserStatus("Test user added.");
      setNewTestUserEmail("");
      setNewTestUserName("");
      router.refresh();
      return;
    }

    const data = await res.json().catch(() => ({}));
    setTestUserStatus(data?.error || "Failed to add test user.");
  };

  const removeTestUser = async (email: string) => {
    await fetch("/api/admin/test-users", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    router.refresh();
  };

  const loginAsTestUser = async (email: string, name?: string | null) => {
    if (!email) {
      setTestLoginStatus("Missing test user email.");
      return;
    }

    setTestLoginStatus(`Logging in as ${email}...`);
    const result = await signIn("test-account", {
      redirect: false,
      callbackUrl: "/",
      email,
      name: name || "Test User",
    });

    if (result?.error) {
      setTestLoginStatus(result.error);
      return;
    }

    setTestLoginStatus(`Logged in as ${email}. Redirecting...`);
    window.location.href = result?.url || "/";
  };

  const deleteTeam = async (teamId: string) => {
    setTeamActionStatus("Deleting team...");
    const res = await fetch("/api/team/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teamId }),
    });

    if (res.ok) {
      setTeamActionStatus("Team deleted.");
      router.refresh();
      return;
    }

    const data = await res.json().catch(() => ({}));
    setTeamActionStatus(data?.error || "Failed to delete team.");
  };

  const teamOptions = teams.map((team: any) => ({ id: team.id, name: team.name }));

  const declareWinnerFromBracket = async (match: any, winnerId: string | null) => {
    await updateFixture({
      matchId: match.id,
      teamAId: match.teamAId,
      teamBId: match.teamBId,
      teamAScore: match.teamAScore,
      teamBScore: match.teamBScore,
      winnerId,
      nextMatchId: match.nextMatchId,
      round: match.round,
      order: match.order,
    });
  };

  const updateScoreFromBracket = async (match: any, teamAScore: number | null, teamBScore: number | null) => {
    await updateFixture({
      matchId: match.id,
      teamAId: match.teamAId,
      teamBId: match.teamBId,
      teamAScore,
      teamBScore,
      winnerId: match.winnerId,
      nextMatchId: match.nextMatchId,
      round: match.round,
      order: match.order,
    });
  };

  return (
    <div className="container mx-auto max-w-7xl space-y-8 p-6">
      <header className="rounded-3xl border border-white/10 bg-slate-950 p-6 text-white shadow-2xl shadow-black/20">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-black tracking-tight">
            <ShieldCheck className="h-8 w-8 text-red-400" /> BREACH BATTLE ADMIN
          </h1>
          <p className="text-sm text-slate-400">Control center for teams, countdowns, and bracket edits</p>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
            <p className="text-xs uppercase tracking-[0.25em] text-slate-400">Countdown</p>
            <p className="text-xl font-bold text-emerald-300">{countdownText}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
            <p className="text-xs uppercase tracking-[0.25em] text-slate-400">End Date & Time</p>
            <input
              type="datetime-local"
              value={countdownEndInput}
              onChange={(event) => setCountdownEndInput(event.target.value)}
              className="mt-2 rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white"
            />
          </div>
          <button 
            onClick={startCountdown}
            className="inline-flex items-center gap-2 rounded-2xl bg-red-600 px-5 py-3 font-bold transition hover:bg-red-500 active:scale-95"
          >
            <Play className="h-5 w-5 fill-current" /> START COUNTDOWN
          </button>
          <button
            onClick={() => signOut({ callbackUrl: "/auth/signin" })}
            className="rounded-2xl border border-white/10 bg-white/5 px-5 py-3 font-semibold text-white transition hover:bg-white/10"
          >
            Sign out
          </button>
          <button
            onClick={seedDemoFixture}
            className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-5 py-3 font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
          >
            Seed demo fixture
          </button>
          <button
            onClick={generateFixtureFromTeams}
            className="rounded-2xl border border-cyan-400/30 bg-cyan-500/10 px-5 py-3 font-semibold text-cyan-100 transition hover:bg-cyan-500/20"
          >
            Generate fixture from teams
          </button>
          <button
            onClick={seedTestUsers}
            className="rounded-2xl border border-violet-400/30 bg-violet-500/10 px-5 py-3 font-semibold text-violet-100 transition hover:bg-violet-500/20"
          >
            Seed 9 test users
          </button>
        </div>
        {seedStatus ? <p className="mt-3 text-sm text-emerald-300">{seedStatus}</p> : null}
        {generationStatus ? <p className="mt-1 text-sm text-cyan-300">{generationStatus}</p> : null}
        {seedUsersStatus ? <p className="mt-1 text-sm text-violet-300">{seedUsersStatus}</p> : null}
      </header>

      <div className="grid grid-cols-1 gap-8 xl:grid-cols-[1.1fr_1.9fr]">
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900">Registered Teams ({teams.length})</h2>
            <div className="mt-4 space-y-4">
              {teams.map((team: any) => (
                <div key={team.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900">{team.name}</p>
                      <p className="text-xs font-mono text-slate-500">Join code: {team.joinCode}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => deleteTeam(team.id)} className="text-rose-600" title="Delete team">
                        <Trash2 className="h-4 w-4" />
                      </button>
                      <Settings className="h-4 w-4 text-slate-400" />
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {team.members.map((member: any) => (
                      <span key={member.id} className="rounded-full border bg-white px-3 py-1 text-xs font-medium text-slate-700">
                        {member.name || member.email}
                      </span>
                    ))}
                  </div>
                  <p className="mt-3 text-xs text-slate-500">{team.members.length}/3 participants joined</p>
                </div>
              ))}
            </div>
            {teamActionStatus ? <p className="text-xs text-rose-600">{teamActionStatus}</p> : null}
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <UserCog className="h-5 w-5 text-rose-500" /> Admin Accounts
            </h3>
            <div className="mt-3 flex gap-2">
              <input
                value={newAdminEmail}
                onChange={(event) => setNewAdminEmail(event.target.value)}
                placeholder="admin@iiitl.ac.in"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <button onClick={addAdminAccount} className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white">
                Add
              </button>
            </div>
            {adminStatus ? <p className="mt-2 text-xs text-rose-600">{adminStatus}</p> : null}
            <div className="mt-3 space-y-2">
              {adminAccounts.map((admin: BasicEntity) => (
                <div key={admin.id} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
                  <span>{admin.email}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <UserPlus className="h-5 w-5 text-violet-500" /> Test Login Users
            </h3>
            <div className="mt-3 grid gap-2">
              <input
                value={newTestUserEmail}
                onChange={(event) => setNewTestUserEmail(event.target.value)}
                placeholder="test10@iiitl.ac.in"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={newTestUserName}
                onChange={(event) => setNewTestUserName(event.target.value)}
                placeholder="Optional display name"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <button onClick={addTestUser} className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white">
                Add test user
              </button>
            </div>
            {testUserStatus ? <p className="mt-2 text-xs text-violet-700">{testUserStatus}</p> : null}
            {testLoginStatus ? <p className="mt-1 text-xs text-emerald-700">{testLoginStatus}</p> : null}
            <div className="mt-3 space-y-2">
              {testUsers.map((testUser: BasicEntity) => (
                <div key={testUser.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-sm">
                  <span>{testUser.email}</span>
                  <div className="flex items-center gap-3">
                    <button
                      className="inline-flex items-center gap-1 text-emerald-700"
                      onClick={() => loginAsTestUser(testUser.email || "", testUser.name)}
                      title="Login as this test user"
                    >
                      <LogIn className="h-4 w-4" />
                      <span className="text-xs font-semibold">Login as</span>
                    </button>
                    <button className="text-violet-600" onClick={() => removeTestUser(testUser.email || "")}> 
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-bold text-slate-900">Tournament Bracket Management</h2>
          <FixtureBracket
            fixtures={fixtures}
            revealTeams={true}
            adminMode={true}
            onDeclareWinner={declareWinnerFromBracket}
            onUpdateScore={updateScoreFromBracket}
          />

          <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            {fixtures.map((match: any) => {
              const winnerOptions = [match.teamA, match.teamB].filter(Boolean);
              return (
                <div key={match.id} className="grid gap-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 lg:grid-cols-[1fr_auto_1fr_auto_auto] lg:items-center">
                  <select
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
                    value={match.teamAId || ""}
                    onChange={(e) => updateFixture({ matchId: match.id, teamAId: e.target.value || null, teamBId: match.teamBId, teamAScore: match.teamAScore, teamBScore: match.teamBScore, round: match.round, order: match.order, winnerId: match.winnerId, nextMatchId: match.nextMatchId })}
                  >
                    <option value="">Select Team A</option>
                    {teamOptions.map((team: any) => (
                      <option key={team.id} value={team.id}>{team.name}</option>
                    ))}
                  </select>
                  <span className="hidden text-center font-black text-slate-300 lg:block">VS</span>
                  <select
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
                    value={match.teamBId || ""}
                    onChange={(e) => updateFixture({ matchId: match.id, teamAId: match.teamAId, teamBId: e.target.value || null, teamAScore: match.teamAScore, teamBScore: match.teamBScore, round: match.round, order: match.order, winnerId: match.winnerId, nextMatchId: match.nextMatchId })}
                  >
                    <option value="">Select Team B</option>
                    {teamOptions.map((team: any) => (
                      <option key={team.id} value={team.id}>{team.name}</option>
                    ))}
                  </select>
                  <select
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
                    value={match.winnerId || ""}
                    onChange={(e) => updateFixture({ matchId: match.id, teamAId: match.teamAId, teamBId: match.teamBId, teamAScore: match.teamAScore, teamBScore: match.teamBScore, winnerId: e.target.value || null, nextMatchId: match.nextMatchId, round: match.round, order: match.order })}
                  >
                    <option value="">Winner</option>
                    {winnerOptions.map((team: any) => (
                      <option key={team.id} value={team.id}>{team.name}</option>
                    ))}
                  </select>
                  <button
                    onClick={() => updateFixture({ matchId: match.id, teamAId: match.teamAId, teamBId: match.teamBId, teamAScore: match.teamAScore, teamBScore: match.teamBScore, winnerId: match.winnerId, nextMatchId: match.nextMatchId, round: match.round, order: match.order })}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
                  >
                    <Save className="h-4 w-4" /> Save
                  </button>
                </div>
              );
            })}
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-900">
              <Plus className="h-5 w-5 text-emerald-500" /> Add or replace a fixture
            </h3>
            <div className="grid gap-3 md:grid-cols-6">
              <select className="rounded-xl border border-slate-300 bg-white px-3 py-2" value={newMatch.teamAId} onChange={(e) => setNewMatch((prev) => ({ ...prev, teamAId: e.target.value }))}>
                <option value="">Team A</option>
                {teamOptions.map((team: any) => <option key={team.id} value={team.id}>{team.name}</option>)}
              </select>
              <select className="rounded-xl border border-slate-300 bg-white px-3 py-2" value={newMatch.teamBId} onChange={(e) => setNewMatch((prev) => ({ ...prev, teamBId: e.target.value }))}>
                <option value="">Team B</option>
                {teamOptions.map((team: any) => <option key={team.id} value={team.id}>{team.name}</option>)}
              </select>
              <input className="rounded-xl border border-slate-300 bg-white px-3 py-2" type="number" min={0} value={newMatch.teamAScore} onChange={(e) => setNewMatch((prev) => ({ ...prev, teamAScore: e.target.value }))} placeholder="Team A score" />
              <input className="rounded-xl border border-slate-300 bg-white px-3 py-2" type="number" min={0} value={newMatch.teamBScore} onChange={(e) => setNewMatch((prev) => ({ ...prev, teamBScore: e.target.value }))} placeholder="Team B score" />
              <input className="rounded-xl border border-slate-300 bg-white px-3 py-2" type="number" min={1} value={newMatch.round} onChange={(e) => setNewMatch((prev) => ({ ...prev, round: Number(e.target.value) }))} placeholder="Round" />
              <input className="rounded-xl border border-slate-300 bg-white px-3 py-2" type="number" min={0} value={newMatch.order} onChange={(e) => setNewMatch((prev) => ({ ...prev, order: Number(e.target.value) }))} placeholder="Order" />
            </div>
            <button
              onClick={() =>
                updateFixture({
                  ...newMatch,
                  teamAScore: newMatch.teamAScore === "" ? null : Number(newMatch.teamAScore),
                  teamBScore: newMatch.teamBScore === "" ? null : Number(newMatch.teamBScore),
                  matchId: undefined,
                })
              }
              className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 font-bold text-white transition hover:bg-emerald-500"
            >
              <Plus className="h-4 w-4" /> Save fixture
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
