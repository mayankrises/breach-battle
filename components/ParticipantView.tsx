"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Users, UserPlus, Trophy, Clock, LogOut, Pencil, CheckCircle2, XCircle, Crown, Hourglass, Copy, Check } from "lucide-react";
import { signOut } from "next-auth/react";
import FixtureBracket from "@/components/FixtureBracket";

export default function ParticipantView({ userTeam, fixtures, tournamentState }: any) {
  const [joinCode, setJoinCode] = useState("");
  const [teamName, setTeamName] = useState("");
  const [renameTeamName, setRenameTeamName] = useState("");
  const [now, setNow] = useState(Date.now());
  const [teamActionStatus, setTeamActionStatus] = useState("");
  const [joinCodeStatus, setJoinCodeStatus] = useState("");
  const router = useRouter();

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const countdownText = (() => {
    if (!tournamentState?.countdownEndsAt) {
      return "Waiting for admin to start countdown";
    }

    const remaining = Math.max(0, Math.floor((new Date(tournamentState.countdownEndsAt).getTime() - now) / 1000));
    const minutes = Math.floor(remaining / 60);
    const seconds = String(remaining % 60).padStart(2, "0");
    return `${minutes}:${seconds}`;
  })();

  const isFixtureRevealed = Boolean(tournamentState?.countdownEndsAt) && now >= new Date(tournamentState.countdownEndsAt).getTime();

  const teamResult = (() => {
    if (!userTeam) {
      return null;
    }

    const teamId = userTeam.id;
    const teamMatches = fixtures
      .filter((match: any) => match.teamAId === teamId || match.teamBId === teamId)
      .sort((left: any, right: any) => (left.round === right.round ? left.order - right.order : left.round - right.round));

    if (!teamMatches.length) {
      return {
        type: "pending",
        title: "Awaiting Match Assignment",
        message: "Your team is registered and waiting for bracket placement.",
      };
    }

    const losses = teamMatches.filter((match: any) => match.winnerId && match.winnerId !== teamId);
    if (losses.length) {
      const loss = losses[losses.length - 1];
      return {
        type: "loss",
        title: "Eliminated",
        message: `Your team was eliminated in Round ${loss.round}.`,
      };
    }

    const wins = teamMatches.filter((match: any) => match.winnerId === teamId);
    const maxRound = Math.max(...fixtures.map((match: any) => match.round));
    const finalWin = wins.find((match: any) => match.round === maxRound);

    if (finalWin) {
      return {
        type: "champion",
        title: "Champion",
        message: "Your team has won the tournament.",
      };
    }

    if (wins.length) {
      const latestWin = wins[wins.length - 1];
      return {
        type: "win",
        title: "Round Won",
        message: `Your team won Round ${latestWin.round}. Awaiting next match.`,
      };
    }

    return {
      type: "pending",
      title: "Match Pending",
      message: "Your next match result is pending declaration.",
    };
  })();

  const handleCreateTeam = async () => {
    const res = await fetch("/api/team/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: teamName }),
    });
    if (res.ok) router.refresh();
  };

  const handleJoinTeam = async () => {
    const res = await fetch("/api/team/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ joinCode }),
    });
    if (res.ok) router.refresh();
    else alert("Invalid code or team full");
  };

  const handleRenameOwnTeam = async () => {
    const targetName = renameTeamName.trim();
    if (!targetName) {
      setTeamActionStatus("Enter a new team name.");
      return;
    }

    setTeamActionStatus("Renaming team...");
    const res = await fetch("/api/team/rename", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: targetName }),
    });

    if (res.ok) {
      setTeamActionStatus("Team renamed.");
      setRenameTeamName("");
      router.refresh();
      return;
    }

    const data = await res.json().catch(() => ({}));
    setTeamActionStatus(data?.error || "Failed to rename team.");
  };

  const copyJoinCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setJoinCodeStatus("Copied");
      setTimeout(() => setJoinCodeStatus(""), 1500);
    } catch {
      setJoinCodeStatus("Copy failed");
      setTimeout(() => setJoinCodeStatus(""), 2000);
    }
  };

  if (!userTeam) {
    return (
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
            <UserPlus className="w-5 h-5" /> Create a Team
          </h2>
          <input
            className="mb-4 w-full rounded-xl border border-slate-300 p-3"
            placeholder="Team Name"
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
          />
          <button onClick={handleCreateTeam} className="w-full rounded-xl bg-blue-600 py-3 font-semibold text-white transition hover:bg-blue-700">
            Create
          </button>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
            <Users className="w-5 h-5" /> Join a Team
          </h2>
          <input
            className="mb-4 w-full rounded-xl border border-slate-300 p-3"
            placeholder="Enter 6-digit Join Code"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
          />
          <button onClick={handleJoinTeam} className="w-full rounded-xl bg-slate-900 py-3 font-semibold text-white transition hover:bg-slate-800">
            Join
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="rounded-3xl border border-blue-200 bg-blue-50 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-black text-blue-950">Team: {userTeam.name}</h2>
            <div className="mt-3 inline-flex items-center gap-3 rounded-2xl border border-blue-200 bg-white px-4 py-3 shadow-sm">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-blue-500">Join code</p>
                <p className="font-mono text-2xl font-extrabold tracking-[0.25em] text-blue-900">{userTeam.joinCode}</p>
              </div>
              <button
                onClick={() => copyJoinCode(userTeam.joinCode)}
                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 transition hover:bg-blue-100"
                title="Copy join code"
              >
                {joinCodeStatus === "Copied" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {joinCodeStatus || "Copy"}
              </button>
            </div>
          </div>
          <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
            <p className="text-xs uppercase tracking-[0.25em] text-slate-500">Countdown</p>
            <p className="flex items-center gap-2 text-lg font-bold text-slate-900"><Clock className="h-4 w-4" /> {countdownText}</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          {userTeam.members.map((m: any) => (
            <div key={m.id} className="flex items-center gap-2 rounded-full border bg-white px-3 py-2 shadow-sm">
              <div className="h-2 w-2 rounded-full bg-green-500" />
              <span className="text-sm font-medium">{m.name || m.email}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            value={renameTeamName}
            onChange={(event) => setRenameTeamName(event.target.value)}
            placeholder="Rename your team"
            className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 text-sm"
          />
          <button onClick={handleRenameOwnTeam} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white">
            <Pencil className="h-4 w-4" /> Rename
          </button>
        </div>
        <div className="mt-5 flex items-center justify-between text-sm text-blue-900/80">
          <span>{userTeam.members.length}/3 participants joined</span>
          <div className="flex items-center gap-4">
            <button onClick={() => signOut({ callbackUrl: "/auth/signin" })} className="inline-flex items-center gap-2 font-semibold text-blue-900">
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </div>
        {teamActionStatus ? <p className="mt-2 text-sm text-rose-700">{teamActionStatus}</p> : null}
      </div>

      <section>
        {teamResult ? (
          <div
            className={`mb-4 rounded-2xl border px-5 py-4 ${
              teamResult.type === "champion"
                ? "border-yellow-300 bg-gradient-to-r from-yellow-50 to-amber-50 text-yellow-900"
                : teamResult.type === "win"
                  ? "border-emerald-300 bg-gradient-to-r from-emerald-50 to-lime-50 text-emerald-900"
                  : teamResult.type === "loss"
                    ? "border-rose-300 bg-gradient-to-r from-rose-50 to-red-50 text-rose-900"
                    : "border-slate-300 bg-gradient-to-r from-slate-50 to-slate-100 text-slate-800"
            }`}
          >
            <div className="flex items-center gap-3">
              {teamResult.type === "champion" ? (
                <Crown className="h-5 w-5" />
              ) : teamResult.type === "win" ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : teamResult.type === "loss" ? (
                <XCircle className="h-5 w-5" />
              ) : (
                <Hourglass className="h-5 w-5" />
              )}
              <p className="text-base font-extrabold tracking-tight">{teamResult.title}</p>
            </div>
            <p className="mt-2 text-sm font-medium">{teamResult.message}</p>
          </div>
        ) : null}
        <h3 className="mb-4 flex items-center gap-2 text-xl font-bold">
          <Trophy className="w-5 h-5 text-yellow-500" /> Knockout Fixtures
        </h3>
        {!isFixtureRevealed ? (
          <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-700">
            Fixture slots are locked and hidden until the countdown ends.
          </p>
        ) : null}
        <FixtureBracket fixtures={fixtures} revealTeams={isFixtureRevealed} />
      </section>
    </div>
  );
}