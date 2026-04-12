"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Users, UserPlus, Trophy, Clock, LogOut, Pencil, CheckCircle2,
  XCircle, Crown, Hourglass, Copy, Check, Shield, Swords, ExternalLink, Share2,
  Zap, Play
} from "lucide-react";
import { signOut } from "next-auth/react";
import FixtureBracket from "@/components/FixtureBracket";
import Link from "next/link";

export default function ParticipantView({ user, userTeam, fixtures, tournamentState, solveCount }: any) {
  const [joinCode, setJoinCode] = useState("");
  const [teamName, setTeamName] = useState("");
  const [renameTeamName, setRenameTeamName] = useState("");
  const [now, setNow] = useState<number | null>(null);
  const [teamActionStatus, setTeamActionStatus] = useState("");
  const [leavingTeam, setLeavingTeam] = useState(false);
  const [joinCodeStatus, setJoinCodeStatus] = useState("");
  const [inviteLinkStatus, setInviteLinkStatus] = useState("");
  const [createError, setCreateError] = useState("");
  const [joinError, setJoinError] = useState("");
  const router = useRouter();

  useEffect(() => {
    setNow(Date.now()); // only set on client — avoids SSR/hydration mismatch
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const countdownText = (() => {
    if (now === null) return "—";
    if (!tournamentState?.countdownEndsAt) return "Waiting for admin";
    const remaining = Math.max(0, Math.floor((new Date(tournamentState.countdownEndsAt).getTime() - now) / 1000));
    const minutes = Math.floor(remaining / 60);
    const seconds = String(remaining % 60).padStart(2, "0");
    return `${minutes}:${seconds}`;
  })();

  const isFixtureRevealed =
    now !== null &&
    Boolean(tournamentState?.countdownEndsAt) &&
    now >= new Date(tournamentState.countdownEndsAt).getTime();

  // Find the team's current match — any assigned matchup, regardless of session state.
  // We pick the lowest-round match that hasn't been won yet (next pending match),
  // falling back to the most recently completed one if all are done.
  const allMyMatches = userTeam
    ? fixtures
        .filter((m: any) => m.teamAId === userTeam.id || m.teamBId === userTeam.id)
        .sort((a: any, b: any) => a.round - b.round || a.order - b.order)
    : [];

  const currentMatch =
    allMyMatches.find((m: any) => !m.winnerId) ?? allMyMatches[allMyMatches.length - 1] ?? null;

  const isMatchLive = currentMatch?.session?.status === "ACTIVE";
  const isMatchDone =
    Boolean(currentMatch?.winnerId) || currentMatch?.session?.status === "COMPLETED";
  const hasChallenges = (currentMatch?.matchChallenges?.length ?? 0) > 0;

  // Opponent for display
  const opponentTeam =
    currentMatch && userTeam
      ? currentMatch.teamAId === userTeam.id
        ? currentMatch.teamB
        : currentMatch.teamA
      : null;

  const teamResult = (() => {
    if (!userTeam) return null;
    const teamId = userTeam.id;
    const teamMatches = fixtures
      .filter((m: any) => m.teamAId === teamId || m.teamBId === teamId)
      .sort((a: any, b: any) => a.round === b.round ? a.order - b.order : a.round - b.round);

    if (!teamMatches.length) return { type: "pending", title: "Awaiting Placement", message: "Registered and waiting for bracket." };

    const losses = teamMatches.filter((m: any) => m.winnerId && m.winnerId !== teamId);
    if (losses.length) {
      const loss = losses[losses.length - 1];
      return { type: "loss", title: "Eliminated", message: `Eliminated in Round ${loss.round}.` };
    }

    const wins = teamMatches.filter((m: any) => m.winnerId === teamId);
    const maxRound = Math.max(...fixtures.map((m: any) => m.round));
    if (wins.find((m: any) => m.round === maxRound)) return { type: "champion", title: "Champion!", message: "Your team won the tournament." };

    if (wins.length) {
      const latest = wins[wins.length - 1];
      return { type: "win", title: "Round Won", message: `Won Round ${latest.round}. Next match pending.` };
    }

    return { type: "pending", title: "Match Pending", message: "Waiting for your match to start." };
  })();

  const totalMatches = fixtures.filter((m: any) => userTeam && (m.teamAId === userTeam.id || m.teamBId === userTeam.id) && m.winnerId).length;
  const totalWins = fixtures.filter((m: any) => userTeam && m.winnerId === userTeam.id).length;
  const totalLosses = totalMatches - totalWins;

  const handleCreateTeam = async () => {
    setCreateError("");
    const res = await fetch("/api/team/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: teamName }),
    });
    if (res.ok) router.refresh();
    else {
      const data = await res.json().catch(() => ({}));
      setCreateError(data.error || "Failed to create team.");
    }
  };

  const handleJoinTeam = async () => {
    setJoinError("");
    const res = await fetch("/api/team/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ joinCode }),
    });
    if (res.ok) router.refresh();
    else {
      const data = await res.json().catch(() => ({}));
      setJoinError(data.error || "Invalid code or team full.");
    }
  };

  const handleRenameOwnTeam = async () => {
    const targetName = renameTeamName.trim();
    if (!targetName) { setTeamActionStatus("Enter a new name."); return; }
    setTeamActionStatus("Renaming...");
    const res = await fetch("/api/team/rename", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: targetName }),
    });
    if (res.ok) { setTeamActionStatus("Renamed."); setRenameTeamName(""); router.refresh(); }
    else {
      const data = await res.json().catch(() => ({}));
      setTeamActionStatus(data.error || "Rename failed.");
    }
  };

  const handleLeaveTeam = async () => {
    if (!confirm("Leave your team? If you're the last member, the team will be deleted.")) return;
    setLeavingTeam(true);
    setTeamActionStatus("Leaving team...");
    const res = await fetch("/api/team/leave", { method: "POST" });
    if (res.ok) {
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setTeamActionStatus(data.error || "Failed to leave team.");
      setLeavingTeam(false);
    }
  };

  const copyJoinCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setJoinCodeStatus("Copied!");
      setTimeout(() => setJoinCodeStatus(""), 1500);
    } catch {
      setJoinCodeStatus("Copy failed");
    }
  };

  const copyInviteLink = async (code: string) => {
    const inviteUrl = `${window.location.origin}/join?code=${encodeURIComponent(code)}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setInviteLinkStatus("Invite link copied!");
      setTimeout(() => setInviteLinkStatus(""), 2000);
    } catch {
      setInviteLinkStatus("Could not copy invite link.");
    }
  };

  const sortedMembers = [...(userTeam?.members ?? [])].sort((a: any, b: any) =>
    (a.name || a.email).localeCompare(b.name || b.email)
  );
  const leaderId = sortedMembers[0]?.id ?? null;

  const teamMatchHistory = fixtures
    .filter((m: any) => userTeam && (m.teamAId === userTeam.id || m.teamBId === userTeam.id) && m.winnerId)
    .sort((a: any, b: any) => b.round - a.round || b.order - a.order)
    .map((match: any) => {
      const isWin = userTeam ? match.winnerId === userTeam.id : false;
      const opponent = userTeam && match.teamAId === userTeam.id ? match.teamB : match.teamA;
      const solvedChallengeCount = new Set(
        (match.submissions || [])
          .filter((submission: any) => userTeam && submission.teamId === userTeam.id)
          .map((submission: any) => submission.challengeId)
      ).size;
      return {
        id: match.id,
        round: match.round,
        opponentName: opponent?.name ?? "TBD",
        resultText: isWin ? "Won" : "Lost",
        solvedChallengeCount,
        totalChallenges: match.matchChallenges?.length ?? 0,
      };
    });

  // --- No team: registration screen ---
  if (!userTeam) {
    return (
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Create team */}
        <div className="rounded-2xl border border-cyan-500/20 bg-slate-900/60 p-6 backdrop-blur">
          <div className="mb-4 flex items-center gap-2">
            <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/10 p-2">
              <UserPlus className="h-5 w-5 text-cyan-400" />
            </div>
            <div>
              <h2 className="text-base font-black text-white">Create a Team</h2>
              <p className="text-xs text-slate-500">Start a new squad (max 3 members)</p>
            </div>
          </div>
          <input
            className="mb-3 w-full rounded-xl border border-slate-600/50 bg-slate-800/80 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-cyan-500/50 focus:outline-none focus:ring-1 focus:ring-cyan-500/20"
            placeholder="Team name"
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleCreateTeam()}
          />
          <button
            onClick={handleCreateTeam}
            className="w-full rounded-xl border border-cyan-500/30 bg-cyan-500/15 py-3 text-sm font-bold text-cyan-300 transition hover:bg-cyan-500/25 active:scale-[0.98]"
          >
            Create Team
          </button>
          {createError && <p className="mt-2 text-xs text-rose-400">{createError}</p>}
        </div>

        {/* Join team */}
        <div className="rounded-2xl border border-slate-700/30 bg-slate-900/60 p-6 backdrop-blur">
          <div className="mb-4 flex items-center gap-2">
            <div className="rounded-xl border border-slate-600/30 bg-slate-700/30 p-2">
              <Users className="h-5 w-5 text-slate-300" />
            </div>
            <div>
              <h2 className="text-base font-black text-white">Join a Team</h2>
              <p className="text-xs text-slate-500">Enter the 6-character code</p>
            </div>
          </div>
          <input
            className="mb-3 w-full rounded-xl border border-slate-600/50 bg-slate-800/80 px-4 py-3 font-mono text-sm tracking-[0.2em] text-white placeholder-slate-500 focus:border-cyan-500/50 focus:outline-none focus:ring-1 focus:ring-cyan-500/20"
            placeholder="ABC123"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === "Enter" && handleJoinTeam()}
            maxLength={6}
          />
          <button
            onClick={handleJoinTeam}
            className="w-full rounded-xl border border-slate-600/30 bg-slate-700/30 py-3 text-sm font-bold text-white transition hover:bg-slate-700/60 active:scale-[0.98]"
          >
            Join Team
          </button>
          {joinError && <p className="mt-2 text-xs text-rose-400">{joinError}</p>}
        </div>
      </div>
    );
  }

  // --- Has team: main participant dashboard ---
  return (
    <div className="space-y-6">
      {/* Profile & Stats Header */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Team card */}
        <div className="rounded-2xl border border-cyan-500/20 bg-slate-900/70 p-5 backdrop-blur">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/10 p-2.5">
                <Shield className="h-6 w-6 text-cyan-400" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-cyan-400">Your Team</p>
                <h2 className="text-xl font-black text-white">{userTeam.name}</h2>
              </div>
            </div>

            {/* Join code + invite link */}
            <div className="inline-flex items-center gap-3 rounded-xl border border-slate-700/50 bg-slate-800/60 px-4 py-2.5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">Join Code</p>
                <p className="font-mono text-xl font-black tracking-[0.25em] text-white">{userTeam.joinCode}</p>
              </div>
              <button
                onClick={() => copyJoinCode(userTeam.joinCode)}
                className="rounded-lg border border-slate-600/30 bg-slate-700/30 p-2 text-slate-400 transition hover:text-cyan-400"
              >
                {joinCodeStatus === "Copied!" ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Members */}
          <div className="mt-4 rounded-xl border border-slate-700/30 bg-slate-800/30 p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-500">Team Roster</p>
            <div className="space-y-2">
              {sortedMembers.map((m: any) => {
                const role = m.id === leaderId ? "Leader" : "Member";
                return (
                  <div key={m.id} className="flex items-center justify-between rounded-lg border border-slate-700/40 bg-slate-900/40 px-3 py-2">
                    <div className="flex items-center gap-2">
                      {m.image ? (
                        <img src={m.image} className="h-5 w-5 rounded-md" alt="" />
                      ) : (
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      )}
                      <span className="text-sm text-slate-200">{m.name || m.email}</span>
                    </div>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      role === "Leader" ? "bg-cyan-500/15 text-cyan-300" : "bg-slate-700/60 text-slate-300"
                    }`}>
                      {role}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Personal Combat Stats */}
        <div className="rounded-2xl border border-violet-500/20 bg-slate-900/70 p-5 backdrop-blur">
          <div className="mb-4 flex items-center gap-3">
            <div className="rounded-xl border border-violet-500/20 bg-violet-500/10 p-2.5">
              <Zap className="h-6 w-6 text-violet-400" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-violet-400">Combat Stats</p>
              <h2 className="text-xl font-black text-white">Personal Profile</h2>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-4 text-center">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Solved</p>
              <p className="text-2xl font-black text-emerald-400">{solveCount}</p>
              <p className="text-[10px] text-slate-500">Challenges</p>
            </div>
            <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-4 text-center">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Record</p>
              <p className="text-2xl font-black text-white">{totalWins}<span className="text-slate-500 mx-1">-</span>{totalLosses}</p>
              <p className="text-[10px] text-slate-500">W/L History</p>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-slate-700/30 bg-slate-800/30 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">Tournament Progress</span>
              <span className="text-[10px] font-bold text-violet-400 uppercase tracking-widest">Active</span>
            </div>
            <div className="mt-2 h-1.5 w-full rounded-full bg-slate-800">
              <div 
                className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 shadow-[0_0_10px_rgba(139,92,246,0.3)]"
                style={{ width: `${Math.min(100, (totalMatches / (fixtures.length || 1)) * 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

        {/* Rename + sign out */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-700/30 pt-4">
          <input
            value={renameTeamName}
            onChange={(e) => setRenameTeamName(e.target.value)}
            placeholder="Rename your team…"
            onKeyDown={(e) => e.key === "Enter" && handleRenameOwnTeam()}
            className="flex-1 min-w-[180px] rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-cyan-500/50 focus:outline-none"
          />
          <button
            onClick={handleRenameOwnTeam}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600/30 bg-slate-700/30 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700/60"
          >
            <Pencil className="h-3.5 w-3.5" /> Rename
          </button>
          <button
            onClick={handleLeaveTeam}
            disabled={leavingTeam}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/20 bg-amber-500/8 px-4 py-2 text-sm font-semibold text-amber-300 transition hover:bg-amber-500/15 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Users className="h-3.5 w-3.5" /> Leave Team
          </button>
          <button
            onClick={() => signOut({ callbackUrl: "/auth/signin" })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/20 bg-rose-500/8 px-4 py-2 text-sm font-semibold text-rose-300 transition hover:bg-rose-500/15"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign out
          </button>
          {(teamActionStatus || inviteLinkStatus) && (
            <span className="text-xs text-slate-400">{teamActionStatus || inviteLinkStatus}</span>
          )}
        </div>
      </div>

      {/* Team match history */}
      <section className="rounded-2xl border border-slate-700/30 bg-slate-900/60 p-5 backdrop-blur">
        <h3 className="mb-3 text-base font-bold text-white">Team Match History</h3>
        {!teamMatchHistory.length ? (
          <p className="text-sm text-slate-400">No completed matches yet.</p>
        ) : (
          <div className="space-y-2">
            {teamMatchHistory.map((match: any) => (
              <div key={match.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700/40 bg-slate-800/30 px-3 py-2.5">
                <div>
                  <p className="text-sm font-semibold text-white">
                    Round {match.round} vs {match.opponentName}
                  </p>
                  <p className="text-xs text-slate-400">
                    Challenges solved: {match.solvedChallengeCount}/{match.totalChallenges}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                    match.resultText === "Won"
                      ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                      : "border border-rose-500/30 bg-rose-500/10 text-rose-300"
                  }`}
                >
                  {match.resultText}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ── Match card — visible only after fixtures are revealed ──────────── */}
      {currentMatch && isFixtureRevealed && (
        <div
          className={`rounded-2xl border p-5 transition-all ${
            isMatchLive
              ? "border-cyan-500/50 bg-gradient-to-r from-cyan-500/10 to-blue-500/10 shadow-[0_0_30px_rgba(6,182,212,0.08)]"
              : isMatchDone
              ? "border-slate-600/30 bg-slate-800/30"
              : "border-amber-500/20 bg-amber-500/5"
          }`}
        >
          {/* Top row: icon + info + button */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div
                className={`rounded-xl border p-2.5 ${
                  isMatchLive
                    ? "border-cyan-400/30 bg-cyan-400/10"
                    : isMatchDone
                    ? "border-slate-600/30 bg-slate-700/30"
                    : "border-amber-400/20 bg-amber-400/10"
                }`}
              >
                <Swords
                  className={`h-6 w-6 ${
                    isMatchLive ? "text-cyan-400" : isMatchDone ? "text-slate-500" : "text-amber-400"
                  }`}
                />
              </div>

              <div>
                {/* Status badge */}
                <div className="mb-1">
                  {isMatchLive ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-xs font-bold text-cyan-400">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-400" />
                      MATCH LIVE — 15 MIN TIMER RUNNING
                    </span>
                  ) : isMatchDone ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-600/30 bg-slate-700/20 px-2.5 py-0.5 text-xs font-semibold text-slate-400">
                      <CheckCircle2 className="h-3 w-3" /> Match Ended
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-bold text-amber-400">
                      <Hourglass className="h-3 w-3" />
                      {hasChallenges ? "Ready — Waiting for Admin to Start" : "Awaiting Challenge Assignment"}
                    </span>
                  )}
                </div>

                <p className="text-base font-black text-white">
                  Round {currentMatch.round} · vs{" "}
                  <span
                    className={isMatchLive ? "text-cyan-300" : isMatchDone ? "text-slate-400" : "text-amber-300"}
                  >
                    {opponentTeam?.name ?? "TBD"}
                  </span>
                </p>

                <p className="mt-0.5 text-xs text-slate-400">
                  {isMatchLive
                    ? "Solve the CTF challenges before time runs out!"
                    : isMatchDone
                    ? "This match has concluded. Check the bracket for results."
                    : hasChallenges
                    ? `${currentMatch.matchChallenges.length} challenge${currentMatch.matchChallenges.length > 1 ? "s" : ""} assigned — enter the room to preview them.`
                    : "Challenges will be assigned before the match starts."}
                </p>
              </div>
            </div>

            {/* CTA button — always visible */}
            <Link
              href={`/match/${currentMatch.id}`}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-6 py-3 text-sm font-black transition active:scale-[0.98] ${
                isMatchLive
                  ? "border-cyan-400/40 bg-cyan-400/15 text-cyan-300 hover:bg-cyan-400/25"
                  : isMatchDone
                  ? "border-slate-600/30 bg-slate-700/20 text-slate-300 hover:bg-slate-700/40"
                  : "border-amber-400/30 bg-amber-400/10 text-amber-300 hover:bg-amber-400/20"
              }`}
            >
              {isMatchLive ? (
                <>
                  <Play className="h-4 w-4 fill-current" /> Enter Match
                </>
              ) : isMatchDone ? (
                <>
                  <ExternalLink className="h-4 w-4" /> View Results
                </>
              ) : (
                <>
                  <ExternalLink className="h-4 w-4" /> Open Match Room
                </>
              )}
            </Link>
          </div>

          {/* Challenge pill previews (shown once assigned) */}
          {hasChallenges && (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/5 pt-4">
              <span className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
                Challenges:
              </span>
              {currentMatch.matchChallenges.map((_: any, i: number) => (
                <span
                  key={i}
                  className={`rounded-lg border px-3 py-1 text-xs font-bold ${
                    isMatchLive
                      ? "border-cyan-500/30 bg-cyan-500/10 text-cyan-400"
                      : "border-slate-600/30 bg-slate-700/20 text-slate-400"
                  }`}
                >
                  Challenge {i + 1}
                </span>
              ))}
              <span className="ml-auto text-[11px] text-slate-500">
                Solve both to win · or most in 15 min
              </span>
            </div>
          )}
        </div>
      )}

      {/* Team result status */}
      {teamResult && (
        <div
          className={`flex items-start gap-4 rounded-2xl border p-5 ${
            teamResult.type === "champion"
              ? "border-yellow-400/30 bg-gradient-to-r from-yellow-500/10 to-amber-500/10"
              : teamResult.type === "win"
              ? "border-emerald-500/30 bg-gradient-to-r from-emerald-500/10 to-green-500/10"
              : teamResult.type === "loss"
              ? "border-rose-500/30 bg-gradient-to-r from-rose-500/10 to-red-500/10"
              : "border-slate-700/30 bg-slate-800/20"
          }`}
        >
          {teamResult.type === "champion" ? (
            <Crown className="h-6 w-6 text-yellow-400 shrink-0 mt-0.5" />
          ) : teamResult.type === "win" ? (
            <CheckCircle2 className="h-6 w-6 text-emerald-400 shrink-0 mt-0.5" />
          ) : teamResult.type === "loss" ? (
            <XCircle className="h-6 w-6 text-rose-400 shrink-0 mt-0.5" />
          ) : (
            <Hourglass className="h-6 w-6 text-slate-400 shrink-0 mt-0.5" />
          )}
          <div>
            <p
              className={`text-base font-black ${
                teamResult.type === "champion"
                  ? "text-yellow-300"
                  : teamResult.type === "win"
                  ? "text-emerald-300"
                  : teamResult.type === "loss"
                  ? "text-rose-300"
                  : "text-slate-300"
              }`}
            >
              {teamResult.title}
            </p>
            <p className="mt-0.5 text-sm text-slate-400">{teamResult.message}</p>
          </div>
        </div>
      )}

      {/* Knockout bracket */}
      <section>
        <h3 className="mb-4 flex items-center gap-2 text-base font-bold text-white">
          <Trophy className="h-5 w-5 text-yellow-400" /> Knockout Bracket
          {!isFixtureRevealed && (
            <span className="ml-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-400">
              Locked until countdown
            </span>
          )}
        </h3>
        {!isFixtureRevealed && (
          <div className="mb-4 flex items-center gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-sm text-amber-300">
            <Zap className="h-4 w-4 shrink-0" />
            Teams are hidden until the countdown ends. Get ready!
          </div>
        )}
        <FixtureBracket fixtures={fixtures} revealTeams={isFixtureRevealed} userTeamId={userTeam?.id ?? null} />
      </section>
    </div>
  );
}
