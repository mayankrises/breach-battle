"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams } from "next/navigation";
import {
  Shield, Flag, Clock, CheckCircle2, XCircle, Trophy,
  AlertTriangle, Download, Send, Lock, Unlock, Zap,
  Users, ArrowLeft, RefreshCw, Hourglass,
} from "lucide-react";
import Link from "next/link";

type Challenge = {
  id: string;
  title: string;
  description: string | null;
  category: string;
  difficulty: string;
  points: number;
  fileUrls: string[];
};

type MatchChallenge = {
  id: string;
  challengeId: string;
  orderNum: number;
  challenge: Challenge;
};

type Submission = {
  id: string;
  teamId: string;
  challengeId: string;
  isCorrect: boolean;
  solvedAt: string;
};

type MatchSession = {
  scheduledStartAt: string;
  endsAt: string;
  status: "SCHEDULED" | "ACTIVE" | "COMPLETED";
};

type MatchData = {
  id: string;
  round: number;
  teamAId: string | null;
  teamBId: string | null;
  winnerId: string | null;
  teamA: { id: string; name: string } | null;
  teamB: { id: string; name: string } | null;
  matchChallenges: MatchChallenge[];
  submissions: Submission[];
  session: MatchSession | null;
  userTeamId: string | null;
};

const difficultyColor: Record<string, string> = {
  Easy: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
  Medium: "text-amber-400 border-amber-500/30 bg-amber-500/10",
  Hard: "text-rose-400 border-rose-500/30 bg-rose-500/10",
};

const categoryColor: Record<string, string> = {
  Web: "text-cyan-400 border-cyan-500/30 bg-cyan-500/10",
  Crypto: "text-purple-400 border-purple-500/30 bg-purple-500/10",
  Forensics: "text-blue-400 border-blue-500/30 bg-blue-500/10",
  Pwn: "text-rose-400 border-rose-500/30 bg-rose-500/10",
  Rev: "text-orange-400 border-orange-500/30 bg-orange-500/10",
  OSINT: "text-teal-400 border-teal-500/30 bg-teal-500/10",
  Misc: "text-slate-400 border-slate-500/30 bg-slate-500/10",
};

function formatCountdown(ms: number) {
  const totalSecs = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSecs / 60);
  const s = String(totalSecs % 60).padStart(2, "0");
  return { display: `${m}:${s}`, remaining: totalSecs };
}

export default function MatchRoomPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const [match, setMatch] = useState<MatchData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [flagInputs, setFlagInputs] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState<Record<string, boolean>>({});
  const [submitFeedback, setSubmitFeedback] = useState<Record<string, { correct: boolean; message: string } | null>>({});
  const [now, setNow] = useState(Date.now());
  const [statusData, setStatusData] = useState<{
    teamASolves: number;
    teamBSolves: number;
    totalChallenges: number;
  } | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchMatch = useCallback(async () => {
    try {
      const res = await fetch(`/api/matches/${matchId}`);
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to load match.");
        return;
      }
      const data: MatchData = await res.json();
      setMatch(data);
    } catch {
      setError("Failed to load match.");
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(`/api/matches/${matchId}/status`);
      if (!res.ok) return;
      const data = await res.json();
      setStatusData({
        teamASolves: data.teamASolves,
        teamBSolves: data.teamBSolves,
        totalChallenges: data.totalChallenges,
      });
      const prevStatus = match?.session?.status;
      const newStatus = data.matchup?.session?.status;
      // Refresh full match data when session transitions (SCHEDULED→ACTIVE, ACTIVE→COMPLETED)
      if (newStatus !== prevStatus || (data.matchup?.winnerId && !match?.winnerId)) {
        fetchMatch();
      }
    } catch {}
  }, [matchId, match?.session?.status, match?.winnerId, fetchMatch]);

  useEffect(() => { fetchMatch(); }, [fetchMatch]);

  // Tick every second
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Poll status every 3 s while SCHEDULED or ACTIVE
  useEffect(() => {
    if (pollRef.current) clearInterval(pollRef.current);
    if (match?.session && match.session.status !== "COMPLETED") {
      pollRef.current = setInterval(fetchStatus, 3000);
    }
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [match?.session?.status, fetchStatus]);

  // ── Derived timers ──────────────────────────────────────────────────────
  const preMatchCountdown = (() => {
    if (!match?.session || match.session.status !== "SCHEDULED") return null;
    return formatCountdown(new Date(match.session.scheduledStartAt).getTime() - now);
  })();

  const matchCountdown = (() => {
    if (!match?.session || match.session.status !== "ACTIVE") return null;
    return formatCountdown(new Date(match.session.endsAt).getTime() - now);
  })();

  // ── Helpers ─────────────────────────────────────────────────────────────
  const isSolvedByMe = (challengeId: string) =>
    Boolean(match?.userTeamId) &&
    match!.submissions.some((s) => s.challengeId === challengeId && s.teamId === match!.userTeamId && s.isCorrect);

  const isSolvedByOpponent = (challengeId: string) => {
    if (!match?.userTeamId) return false;
    const oppId = match.teamAId === match.userTeamId ? match.teamBId : match.teamAId;
    return Boolean(oppId) && match.submissions.some((s) => s.challengeId === challengeId && s.teamId === oppId && s.isCorrect);
  };

  const submitFlag = async (challengeId: string) => {
    const flag = flagInputs[challengeId]?.trim();
    if (!flag) return;
    setSubmitting((p) => ({ ...p, [challengeId]: true }));
    setSubmitFeedback((p) => ({ ...p, [challengeId]: null }));
    try {
      const res = await fetch(`/api/matches/${matchId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId, flag }),
      });
      const data = await res.json();
      setSubmitFeedback((p) => ({
        ...p,
        [challengeId]: { correct: res.ok && data.correct, message: data.message || data.error || "Error" },
      }));
      if (res.ok && data.correct) {
        setFlagInputs((p) => ({ ...p, [challengeId]: "" }));
        fetchMatch();
        fetchStatus();
      }
    } catch {
      setSubmitFeedback((p) => ({ ...p, [challengeId]: { correct: false, message: "Network error." } }));
    } finally {
      setSubmitting((p) => ({ ...p, [challengeId]: false }));
    }
  };

  // ── Loading / error ──────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950">
        <RefreshCw className="h-6 w-6 animate-spin text-cyan-400" />
      </div>
    );
  }

  if (error || !match) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-slate-950 text-white">
        <AlertTriangle className="h-16 w-16 text-rose-400" />
        <p className="text-xl font-bold text-rose-400">{error || "Match not found"}</p>
        <Link href="/" className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-700">
          <ArrowLeft className="h-4 w-4" /> Back to Dashboard
        </Link>
      </div>
    );
  }

  const sessionStatus = match.session?.status ?? null;
  const isScheduled = sessionStatus === "SCHEDULED";
  const isActive = sessionStatus === "ACTIVE";
  const isCompleted = sessionStatus === "COMPLETED" || Boolean(match.winnerId);
  const isPending = !sessionStatus;

  const myTeamId = match.userTeamId;
  const myTeam = myTeamId === match.teamAId ? match.teamA : match.teamB;
  const opponentTeam = myTeamId === match.teamAId ? match.teamB : match.teamA;
  const opponentId = myTeamId === match.teamAId ? match.teamBId : match.teamAId;

  // Derive solve counts directly from match.submissions so they update immediately
  // after fetchMatch() on a correct flag — no dependency on polling statusData.
  const myTeamSolves = myTeamId
    ? match.submissions.filter((s) => s.teamId === myTeamId && s.isCorrect).length
    : 0;
  const opponentSolves = opponentId
    ? match.submissions.filter((s) => s.teamId === opponentId && s.isCorrect).length
    : 0;

  // Both guards required: winnerId must be non-null AND match myTeamId
  const isWinner = Boolean(myTeamId) && Boolean(match.winnerId) && match.winnerId === myTeamId;
  // Only show "eliminated" when match is completed AND there is a winner that isn't us
  const isLoser = isCompleted && Boolean(match.winnerId) && match.winnerId !== myTeamId;

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 h-80 w-80 rounded-full bg-cyan-500/5 blur-3xl" />
        <div className="absolute -bottom-40 -left-40 h-80 w-80 rounded-full bg-purple-500/5 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-5xl px-4 py-6 space-y-6">
        {/* Nav */}
        <div className="flex items-center gap-4">
          <Link href="/" className="inline-flex items-center gap-2 rounded-xl border border-slate-700/50 bg-slate-800/50 px-3 py-2 text-sm text-slate-300 transition hover:bg-slate-700/50">
            <ArrowLeft className="h-4 w-4" /> Dashboard
          </Link>
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-cyan-400" />
            <span className="font-mono text-sm text-slate-400">Round {match.round} · Match Room</span>
          </div>
        </div>

        {/* ── STATE: Result banners — only when match is fully completed ─── */}
        {isCompleted && isWinner && (
          <div className="flex items-center gap-4 rounded-2xl border border-yellow-400/30 bg-gradient-to-r from-yellow-500/10 to-amber-500/10 px-6 py-4">
            <Trophy className="h-8 w-8 text-yellow-400 shrink-0" />
            <div>
              <p className="text-lg font-black text-yellow-300">Victory!</p>
              <p className="text-sm text-yellow-400/80">Your team has won and advances to the next round.</p>
            </div>
          </div>
        )}
        {isCompleted && isLoser && (
          <div className="flex items-center gap-4 rounded-2xl border border-rose-500/30 bg-gradient-to-r from-rose-500/10 to-red-500/10 px-6 py-4">
            <XCircle className="h-8 w-8 text-rose-400 shrink-0" />
            <div>
              <p className="text-lg font-black text-rose-300">Eliminated</p>
              <p className="text-sm text-rose-400/80">The opponent team won this match.</p>
            </div>
          </div>
        )}

        {/* ── STATE: PENDING (no session yet) ──────────────────────────── */}
        {isPending && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-700/40 bg-slate-900/60 px-6 py-16 text-center space-y-4">
            <Hourglass className="h-12 w-12 text-slate-500" />
            <p className="text-lg font-black text-slate-300">Waiting for Admin</p>
            <p className="text-sm text-slate-500 max-w-sm">
              The admin hasn't scheduled this match yet. Stay on this page — it will update automatically.
            </p>
            <p className="text-xs text-slate-600 font-mono">
              Round {match.round} · {myTeam?.name ?? "Your team"} vs {opponentTeam?.name ?? "Opponent"}
            </p>
          </div>
        )}

        {/* ── STATE: SCHEDULED — pre-match countdown ────────────────────── */}
        {isScheduled && preMatchCountdown && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-amber-500/30 bg-gradient-to-b from-amber-500/8 to-slate-900/60 px-6 py-14 text-center space-y-6">
            <p className="text-[11px] font-bold uppercase tracking-widest text-amber-400">Match Starts In</p>
            <div className="font-mono text-7xl font-black tabular-nums text-white tracking-tight">
              {preMatchCountdown.display}
            </div>
            <p className="text-sm text-slate-400 max-w-sm">
              Challenges will be revealed when the timer reaches zero. Get ready!
            </p>
            <div className="flex items-center gap-6 text-sm text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-cyan-400" />
                {myTeam?.name ?? "Your team"}
              </span>
              <span className="font-bold text-slate-600">vs</span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-rose-400" />
                {opponentTeam?.name ?? "Opponent"}
              </span>
            </div>
            {/* Show locked challenge slots */}
            {match.matchChallenges.length > 0 && (
              <div className="w-full max-w-md space-y-2 pt-2">
                <p className="text-[11px] text-slate-500 uppercase tracking-widest mb-3">Assigned Challenges</p>
                {match.matchChallenges.map((mc, i) => (
                  <div key={mc.id} className="flex items-center gap-3 rounded-xl border border-slate-700/40 bg-slate-800/40 px-4 py-3">
                    <Lock className="h-4 w-4 text-slate-600 shrink-0" />
                    <div className="flex-1 text-left">
                      <p className="text-sm font-bold text-slate-400">Challenge {i + 1} — Locked</p>
                      <div className="mt-0.5 flex gap-1.5">
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${categoryColor[mc.challenge.category] ?? categoryColor.Misc}`}>
                          {mc.challenge.category}
                        </span>
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${difficultyColor[mc.challenge.difficulty] ?? difficultyColor.Medium}`}>
                          {mc.challenge.difficulty}
                        </span>
                        <span className="rounded border border-slate-600/30 bg-slate-700/20 px-1.5 py-0.5 text-[10px] text-slate-400">
                          {mc.challenge.points} pts
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── STATE: ACTIVE or COMPLETED — scoreboard + challenges ─────── */}
        {(isActive || isCompleted) && (
          <>
            {/* Scoreboard */}
            <div className="rounded-2xl border border-slate-700/50 bg-slate-900/60 p-5 backdrop-blur">
              <div className="grid grid-cols-3 items-center gap-4">
                <div className="text-center">
                  <p className="text-xs font-semibold uppercase tracking-widest text-cyan-400 mb-1">Your Team</p>
                  <p className="text-lg font-black text-white truncate">{myTeam?.name ?? "—"}</p>
                  <div className="mt-2 inline-flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2">
                    <Zap className="h-4 w-4 text-cyan-400" />
                    <span className="text-2xl font-black text-cyan-300">{myTeamSolves}</span>
                    <span className="text-xs text-cyan-400/70">/ {match.matchChallenges.length}</span>
                  </div>
                </div>

                {/* Match timer */}
                <div className="text-center">
                  {isActive && matchCountdown ? (
                    <div className={`inline-flex flex-col items-center ${matchCountdown.remaining < 60 ? "text-rose-400" : "text-slate-200"}`}>
                      <Clock className={`h-5 w-5 mb-1 ${matchCountdown.remaining < 60 ? "animate-pulse" : ""}`} />
                      <p className="font-mono text-3xl font-black tabular-nums">{matchCountdown.display}</p>
                      <p className="text-[11px] uppercase tracking-widest text-slate-500 mt-1">remaining</p>
                    </div>
                  ) : (
                    <div className="inline-flex flex-col items-center text-slate-500">
                      <Lock className="h-5 w-5 mb-1" />
                      <p className="font-mono text-xl font-bold">00:00</p>
                      <p className="text-[11px] uppercase tracking-widest mt-1">ended</p>
                    </div>
                  )}
                </div>

                <div className="text-center">
                  <p className="text-xs font-semibold uppercase tracking-widest text-rose-400 mb-1">Opponent</p>
                  <p className="text-lg font-black text-white truncate">{opponentTeam?.name ?? "—"}</p>
                  <div className="mt-2 inline-flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2">
                    <Users className="h-4 w-4 text-rose-400" />
                    <span className="text-2xl font-black text-rose-300">{opponentSolves}</span>
                    <span className="text-xs text-rose-400/70">/ {match.matchChallenges.length}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Challenges */}
            <div className="grid gap-6 md:grid-cols-2">
              {match.matchChallenges.map((mc) => {
                const c = mc.challenge;
                const solvedByMe = isSolvedByMe(c.id);
                const solvedByOpponent = isSolvedByOpponent(c.id);
                const feedback = submitFeedback[c.id];
                const catColor = categoryColor[c.category] ?? categoryColor.Misc;
                const diffColor = difficultyColor[c.difficulty] ?? difficultyColor.Medium;

                return (
                  <div
                    key={mc.id}
                    className={`relative rounded-2xl border p-5 transition-all ${
                      solvedByMe
                        ? "border-emerald-500/40 bg-emerald-500/5"
                        : "border-slate-700/50 bg-slate-900/60"
                    }`}
                  >
                    {solvedByMe && (
                      <div className="absolute top-3 right-3 flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" /> SOLVED
                      </div>
                    )}

                    {/* Header */}
                    <div className="mb-3">
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${catColor}`}>{c.category}</span>
                        <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${diffColor}`}>{c.difficulty}</span>
                        <span className="inline-flex items-center rounded-md border border-slate-600/30 bg-slate-700/20 px-2 py-0.5 text-[11px] font-semibold text-slate-400">{c.points} pts</span>
                      </div>
                      <h3 className="text-base font-black text-white">{c.title}</h3>
                    </div>

                    {/* Description */}
                    {c.description && (
                      <div className="rounded-xl border border-slate-700/40 bg-slate-800/40 p-3 mb-3">
                        <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-300">{c.description}</p>
                      </div>
                    )}

                    {/* Files */}
                    {c.fileUrls && c.fileUrls.length > 0 && (
                      <div className="mb-3 space-y-1.5">
                        <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">Attachments</p>
                        {c.fileUrls.map((url, i) => (
                          <a key={i} href={url} download target="_blank" rel="noopener noreferrer"
                            className="flex items-center gap-2 rounded-lg border border-cyan-500/20 bg-cyan-500/5 px-3 py-2 text-sm text-cyan-400 transition hover:bg-cyan-500/10 hover:border-cyan-500/40">
                            <Download className="h-4 w-4 shrink-0" />
                            <span className="font-mono truncate">{url.split("/").pop()}</span>
                          </a>
                        ))}
                      </div>
                    )}

                    {/* Opponent solved indicator */}
                    {solvedByOpponent && !solvedByMe && (
                      <div className="mb-3 flex items-center gap-2 rounded-lg border border-rose-500/20 bg-rose-500/5 px-3 py-2 text-xs text-rose-400">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> Opponent already solved this!
                      </div>
                    )}

                    {/* Flag submission */}
                    {!solvedByMe && isActive && (
                      <div className="space-y-2">
                        <div className="flex gap-2">
                          <div className="relative flex-1">
                            <Flag className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                            <input
                              type="text"
                              placeholder="CTF{...}"
                              value={flagInputs[c.id] || ""}
                              onChange={(e) => setFlagInputs((p) => ({ ...p, [c.id]: e.target.value }))}
                              onKeyDown={(e) => e.key === "Enter" && submitFlag(c.id)}
                              className="w-full rounded-xl border border-slate-600/50 bg-slate-800/80 pl-9 pr-3 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-cyan-500/50 focus:outline-none focus:ring-1 focus:ring-cyan-500/30"
                            />
                          </div>
                          <button onClick={() => submitFlag(c.id)} disabled={submitting[c.id] || !flagInputs[c.id]?.trim()}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/15 px-4 py-2.5 text-sm font-bold text-cyan-300 transition hover:bg-cyan-500/25 disabled:opacity-50 disabled:cursor-not-allowed">
                            {submitting[c.id] ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                            Submit
                          </button>
                        </div>
                        {feedback && (
                          <div className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${feedback.correct ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-400" : "border border-rose-500/30 bg-rose-500/10 text-rose-400"}`}>
                            {feedback.correct ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <XCircle className="h-4 w-4 shrink-0" />}
                            {feedback.message}
                          </div>
                        )}
                      </div>
                    )}

                    {solvedByMe && (
                      <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-400">
                        <Unlock className="h-4 w-4" /> Flag captured!
                      </div>
                    )}

                    {isCompleted && !solvedByMe && (
                      <div className="flex items-center gap-2 rounded-xl border border-slate-600/30 bg-slate-800/40 px-4 py-3 text-sm text-slate-500">
                        <Lock className="h-4 w-4" /> Match ended — not solved
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Footer */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-xs text-slate-500 flex flex-wrap gap-4">
          <span>Match ID: <span className="font-mono text-slate-400">{matchId}</span></span>
          <span>Win condition: solve both challenges first · or solve more in 15 min</span>
        </div>
      </div>
    </div>
  );
}
