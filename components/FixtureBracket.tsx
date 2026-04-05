"use client";

import { useEffect, useState } from "react";
import { Play, Swords, CheckCircle2, Clock, Zap, ExternalLink } from "lucide-react";
import Link from "next/link";

type TeamRef = { id: string; name: string } | null;

type BracketMatch = {
  id: string;
  round: number;
  order: number;
  teamAId: string | null;
  teamBId: string | null;
  teamAScore?: number | null;
  teamBScore?: number | null;
  winnerId: string | null;
  teamA?: TeamRef;
  teamB?: TeamRef;
  session?: { status: string; endsAt: string } | null;
  matchChallenges?: { id: string }[];
};

const getRoundLabel = (round: number, totalRounds: number) => {
  if (round === totalRounds) return "Final";
  if (round === totalRounds - 1) return "Semi Finals";
  if (round === totalRounds - 2) return "Quarter Finals";
  return `Round ${round}`;
};

const getRoundAccent = (round: number, totalRounds: number) => {
  if (round === totalRounds) return { border: "border-yellow-500/40", bg: "bg-yellow-500/10", text: "text-yellow-400", label: "bg-gradient-to-r from-yellow-500/20 to-amber-500/20 text-yellow-300 border-yellow-500/30" };
  if (round === totalRounds - 1) return { border: "border-purple-500/40", bg: "bg-purple-500/10", text: "text-purple-400", label: "bg-gradient-to-r from-purple-500/20 to-violet-500/20 text-purple-300 border-purple-500/30" };
  return { border: "border-cyan-500/20", bg: "bg-cyan-500/5", text: "text-cyan-400", label: "bg-slate-800/80 text-slate-300 border-slate-600/30" };
};

export default function FixtureBracket({
  fixtures,
  revealTeams,
  adminMode = false,
  userTeamId = null,
  onDeclareWinner,
  onUpdateScore,
  onStartMatch,
}: {
  fixtures: BracketMatch[];
  revealTeams: boolean;
  adminMode?: boolean;
  userTeamId?: string | null;
  onDeclareWinner?: (match: BracketMatch, winnerId: string | null) => void;
  onUpdateScore?: (match: BracketMatch, teamAScore: number | null, teamBScore: number | null) => void;
  onStartMatch?: (match: BracketMatch, scheduledStartAt: string | null) => void;
}) {
  const [editedScores, setEditedScores] = useState<Record<string, { teamAScore: string; teamBScore: string }>>({});
  const [scheduleInputs, setScheduleInputs] = useState<Record<string, string>>({});

  useEffect(() => {
    const initialScores: Record<string, { teamAScore: string; teamBScore: string }> = {};
    fixtures.forEach((match) => {
      initialScores[match.id] = {
        teamAScore: match.teamAScore === null || match.teamAScore === undefined ? "" : String(match.teamAScore),
        teamBScore: match.teamBScore === null || match.teamBScore === undefined ? "" : String(match.teamBScore),
      };
    });
    setEditedScores(initialScores);
  }, [fixtures]);

  if (!fixtures.length) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-700/50 bg-slate-900/40 px-6 py-10 text-center">
        <Swords className="mx-auto h-8 w-8 text-slate-600 mb-3" />
        <p className="text-sm text-slate-500">No fixtures generated yet.</p>
        <p className="text-xs text-slate-600 mt-1">Generate fixtures from registered teams to see the bracket.</p>
      </div>
    );
  }

  const rounds = fixtures.reduce<Record<number, BracketMatch[]>>((acc, fixture) => {
    if (!acc[fixture.round]) acc[fixture.round] = [];
    acc[fixture.round].push(fixture);
    return acc;
  }, {});

  const orderedRoundNumbers = Object.keys(rounds).map(Number).sort((a, b) => a - b);
  const totalRounds = orderedRoundNumbers[orderedRoundNumbers.length - 1];

  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-700/30 bg-slate-900/30 p-4 backdrop-blur">
      <div className="grid min-w-[800px] auto-cols-fr grid-flow-col gap-4">
        {orderedRoundNumbers.map((roundNumber) => {
          const matches = rounds[roundNumber].sort((a, b) => a.order - b.order);
          const accent = getRoundAccent(roundNumber, totalRounds);

          return (
            <div key={roundNumber} className={`rounded-2xl border ${accent.border} ${accent.bg} p-3`}>
              {/* Round header */}
              <div className={`mb-3 rounded-xl border px-3 py-2 text-center text-[11px] font-bold uppercase tracking-[0.2em] ${accent.label}`}>
                {getRoundLabel(roundNumber, totalRounds)}
              </div>

              <div className="space-y-3">
                {matches.map((match, index) => {
                  const currentScores = editedScores[match.id] || {
                    teamAScore: match.teamAScore === null || match.teamAScore === undefined ? "" : String(match.teamAScore),
                    teamBScore: match.teamBScore === null || match.teamBScore === undefined ? "" : String(match.teamBScore),
                  };
                  const isByeMatch = roundNumber === 1 && Boolean(match.teamAId) !== Boolean(match.teamBId);
                  const teamAText = revealTeams
                    ? match.teamA?.name || (isByeMatch && !match.teamAId ? "BYE" : "TBD")
                    : "▓▓▓▓▓▓";
                  const teamBText = revealTeams
                    ? match.teamB?.name || (isByeMatch && !match.teamBId ? "BYE" : "TBD")
                    : "▓▓▓▓▓▓";

                  const isActive = match.session?.status === "ACTIVE";
                  const isCompleted = match.session?.status === "COMPLETED" || Boolean(match.winnerId);
                  const hasChallenges = (match.matchChallenges?.length ?? 0) > 0;

                  return (
                    <div
                      key={match.id}
                      className={`rounded-xl border p-3 transition-all ${
                        isActive
                          ? "border-cyan-500/40 bg-cyan-500/5 shadow-[0_0_20px_rgba(6,182,212,0.08)]"
                          : isCompleted
                          ? "border-slate-600/30 bg-slate-800/30"
                          : "border-slate-700/30 bg-slate-800/20"
                      }`}
                    >
                      {/* Match label + status */}
                      <div className="mb-2 flex items-center justify-between">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                          Match {index + 1}
                        </p>
                        {isActive && (
                          <span className="flex items-center gap-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-bold text-cyan-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse inline-block" />
                            LIVE
                          </span>
                        )}
                        {isCompleted && match.winnerId && (
                          <span className="flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                            <CheckCircle2 className="h-2.5 w-2.5" /> Done
                          </span>
                        )}
                      </div>

                      {/* Team A */}
                      <div
                        className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-sm font-medium ${
                          match.winnerId && match.winnerId === match.teamAId
                            ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                            : match.winnerId && match.winnerId !== match.teamAId
                            ? "bg-slate-800/40 text-slate-500"
                            : "bg-slate-800/60 text-slate-200"
                        }`}
                      >
                        <span className="truncate">{teamAText}</span>
                        {revealTeams && match.teamAScore !== null && match.teamAScore !== undefined && (
                          <span className="font-black tabular-nums text-xs ml-2 shrink-0">{match.teamAScore}</span>
                        )}
                      </div>

                      <div className="my-1 text-center text-[10px] font-black uppercase tracking-[0.3em] text-slate-600">
                        vs
                      </div>

                      {/* Team B */}
                      <div
                        className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-sm font-medium ${
                          match.winnerId && match.winnerId === match.teamBId
                            ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                            : match.winnerId && match.winnerId !== match.teamBId
                            ? "bg-slate-800/40 text-slate-500"
                            : "bg-slate-800/60 text-slate-200"
                        }`}
                      >
                        <span className="truncate">{teamBText}</span>
                        {revealTeams && match.teamBScore !== null && match.teamBScore !== undefined && (
                          <span className="font-black tabular-nums text-xs ml-2 shrink-0">{match.teamBScore}</span>
                        )}
                      </div>

                      {/* Winner / bye / challenges info */}
                      {revealTeams && match.winnerId && (
                        <p className="mt-1.5 text-[11px] font-semibold text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3" />
                          {match.winnerId === match.teamAId ? match.teamA?.name : match.teamB?.name} wins
                        </p>
                      )}
                      {revealTeams && isByeMatch && (
                        <p className="mt-1.5 text-[11px] font-medium text-amber-400 flex items-center gap-1">
                          <Zap className="h-3 w-3" /> Auto-advance by BYE
                        </p>
                      )}
                      {revealTeams && hasChallenges && (
                        <p className="mt-1 text-[10px] text-slate-500">
                          {match.matchChallenges?.length} challenge{(match.matchChallenges?.length ?? 0) > 1 ? "s" : ""} assigned
                        </p>
                      )}

                      {/* Join match link — only after fixture is revealed */}
                      {revealTeams && !adminMode && userTeamId && (match.teamAId === userTeamId || match.teamBId === userTeamId) && match.teamAId && match.teamBId && (
                        <Link
                          href={`/match/${match.id}`}
                          className={`mt-2 flex items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                            isActive
                              ? "border-cyan-500/40 bg-cyan-500/15 text-cyan-400 hover:bg-cyan-500/25"
                              : isCompleted
                              ? "border-slate-600/30 bg-slate-700/20 text-slate-400 hover:bg-slate-700/30"
                              : "border-amber-500/30 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20"
                          }`}
                        >
                          <ExternalLink className="h-3 w-3" />
                          {isActive ? "Enter Match" : isCompleted ? "View Results" : "Open Match Room"}
                        </Link>
                      )}

                      {/* Admin score editor */}
                      {adminMode && revealTeams && onUpdateScore && (
                        <div className="mt-3 rounded-lg border border-slate-700/40 bg-slate-800/40 p-2">
                          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-slate-500">Score</p>
                          <div className="space-y-1.5">
                            {[
                              { label: match.teamA?.name || "Team A", key: "teamAScore" as const },
                              { label: match.teamB?.name || "Team B", key: "teamBScore" as const },
                            ].map(({ label, key }) => (
                              <div key={key} className="grid grid-cols-[1fr_auto] items-center gap-2">
                                <span className="truncate text-[11px] text-slate-400">{label}</span>
                                <input
                                  type="number"
                                  min={0}
                                  value={currentScores[key]}
                                  onChange={(e) =>
                                    setEditedScores((prev) => ({
                                      ...prev,
                                      [match.id]: { ...prev[match.id], [key]: e.target.value },
                                    }))
                                  }
                                  className="w-14 rounded-md border border-slate-600/50 bg-slate-700/50 px-2 py-1 text-xs text-right text-white"
                                  placeholder="0"
                                />
                              </div>
                            ))}
                          </div>
                          <button
                            onClick={() =>
                              onUpdateScore(
                                match,
                                currentScores.teamAScore === "" ? null : Number(currentScores.teamAScore),
                                currentScores.teamBScore === "" ? null : Number(currentScores.teamBScore),
                              )
                            }
                            className="mt-2 w-full rounded-md bg-slate-700 px-3 py-1 text-xs font-semibold text-white transition hover:bg-slate-600"
                          >
                            Save Score
                          </button>
                        </div>
                      )}

                      {/* Admin winner buttons */}
                      {adminMode && revealTeams && onDeclareWinner && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {match.teamAId && (
                            <button
                              onClick={() => onDeclareWinner(match, match.teamAId)}
                              className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px] font-bold text-emerald-400 transition hover:bg-emerald-500/20"
                            >
                              {match.teamA?.name || "A"} wins
                            </button>
                          )}
                          {match.teamBId && (
                            <button
                              onClick={() => onDeclareWinner(match, match.teamBId)}
                              className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px] font-bold text-emerald-400 transition hover:bg-emerald-500/20"
                            >
                              {match.teamB?.name || "B"} wins
                            </button>
                          )}
                          {match.winnerId && (
                            <button
                              onClick={() => onDeclareWinner(match, null)}
                              className="rounded-md border border-slate-600/30 bg-slate-700/30 px-2 py-1 text-[11px] font-bold text-slate-400 transition hover:bg-slate-700/50"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      )}

                      {/* Admin start match button + schedule input */}
                      {adminMode && revealTeams && onStartMatch && match.teamAId && match.teamBId && !isCompleted && (
                        <div className="mt-2 space-y-1.5">
                          {/* Scheduled start datetime */}
                          {!isActive && !match.session && (
                            <input
                              type="datetime-local"
                              value={scheduleInputs[match.id] ?? ""}
                              onChange={(e) =>
                                setScheduleInputs((p) => ({ ...p, [match.id]: e.target.value }))
                              }
                              className="w-full rounded-md border border-slate-600/40 bg-slate-700/40 px-2 py-1 text-[11px] text-slate-300"
                              title="Leave blank to start immediately"
                            />
                          )}
                          {match.session?.status === "SCHEDULED" && (
                            <p className="text-[10px] text-amber-400 text-center">
                              Scheduled — countdown running in match room
                            </p>
                          )}
                          <button
                            onClick={() => {
                              const raw = scheduleInputs[match.id];
                              const scheduled = raw ? new Date(raw).toISOString() : null;
                              onStartMatch(match, scheduled);
                            }}
                            disabled={isActive || match.session?.status === "SCHEDULED"}
                            className={`flex w-full items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-bold transition ${
                              isActive || match.session?.status === "SCHEDULED"
                                ? "border border-cyan-500/20 bg-cyan-500/5 text-cyan-500 cursor-not-allowed"
                                : "border border-cyan-500/30 bg-cyan-500/15 text-cyan-400 hover:bg-cyan-500/25"
                            }`}
                          >
                            {isActive ? (
                              <><Clock className="h-3 w-3" /> Match Running</>
                            ) : match.session?.status === "SCHEDULED" ? (
                              <><Clock className="h-3 w-3" /> Scheduled</>
                            ) : (
                              <><Play className="h-3 w-3 fill-current" /> {scheduleInputs[match.id] ? "Schedule Match" : "Start Now"}</>
                            )}
                          </button>
                        </div>
                      )}

                      {/* Admin: view match link */}
                      {adminMode && match.teamAId && match.teamBId && (
                        <Link
                          href={`/match/${match.id}`}
                          target="_blank"
                          className="mt-1.5 flex items-center justify-center gap-1 text-[10px] text-slate-500 hover:text-slate-400 transition"
                        >
                          <ExternalLink className="h-2.5 w-2.5" /> View match room
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
