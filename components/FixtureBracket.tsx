"use client";

import { useEffect, useState } from "react";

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
};

const getRoundLabel = (round: number, totalRounds: number) => {
  if (round === totalRounds) return "Final";
  if (round === totalRounds - 1) return "Semi Finals";
  if (round === totalRounds - 2) return "Quarter Finals";
  return `Round ${round}`;
};

export default function FixtureBracket({
  fixtures,
  revealTeams,
  adminMode = false,
  onDeclareWinner,
  onUpdateScore,
}: {
  fixtures: BracketMatch[];
  revealTeams: boolean;
  adminMode?: boolean;
  onDeclareWinner?: (match: BracketMatch, winnerId: string | null) => void;
  onUpdateScore?: (match: BracketMatch, teamAScore: number | null, teamBScore: number | null) => void;
}) {
  const [editedScores, setEditedScores] = useState<Record<string, { teamAScore: string; teamBScore: string }>>({});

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
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-6 text-sm text-slate-500">
        No fixtures generated yet.
      </div>
    );
  }

  const rounds = fixtures.reduce<Record<number, BracketMatch[]>>((accumulator, fixture) => {
    if (!accumulator[fixture.round]) {
      accumulator[fixture.round] = [];
    }
    accumulator[fixture.round].push(fixture);
    return accumulator;
  }, {});

  const orderedRoundNumbers = Object.keys(rounds)
    .map(Number)
    .sort((left, right) => left - right);

  const totalRounds = orderedRoundNumbers[orderedRoundNumbers.length - 1];

  return (
    <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-gradient-to-b from-white to-slate-50 p-4 shadow-sm">
      <div className="grid min-w-[920px] auto-cols-fr grid-flow-col gap-5">
        {orderedRoundNumbers.map((roundNumber) => {
          const matches = rounds[roundNumber].sort((left, right) => left.order - right.order);
          return (
            <div key={roundNumber} className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <div className="mb-3 rounded-xl bg-slate-900 px-3 py-2 text-center text-xs font-semibold uppercase tracking-[0.2em] text-slate-100">
                {getRoundLabel(roundNumber, totalRounds)}
              </div>
              <div className="space-y-4">
                {matches.map((match, index) => {
                  const currentScores = editedScores[match.id] || {
                    teamAScore: match.teamAScore === null || match.teamAScore === undefined ? "" : String(match.teamAScore),
                    teamBScore: match.teamBScore === null || match.teamBScore === undefined ? "" : String(match.teamBScore),
                  };
                  const isByeMatch = roundNumber === 1 && Boolean(match.teamAId) !== Boolean(match.teamBId);
                  const winnerName =
                    match.winnerId === match.teamAId
                      ? match.teamA?.name
                      : match.winnerId === match.teamBId
                        ? match.teamB?.name
                        : null;
                  const teamAText = revealTeams
                    ? match.teamA?.name || (isByeMatch && !match.teamAId ? "BYE" : "TBD")
                    : "Locked Team";
                  const teamBText = revealTeams
                    ? match.teamB?.name || (isByeMatch && !match.teamBId ? "BYE" : "TBD")
                    : "Locked Team";
                  return (
                    <div key={match.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">Match {index + 1}</p>
                      <div className={`flex items-center justify-between rounded-md px-2 py-1 text-sm ${match.winnerId && match.winnerId === match.teamAId ? "bg-emerald-100 font-semibold text-emerald-700" : "bg-white text-slate-700"}`}>
                        <span>{teamAText}</span>
                        {revealTeams && match.teamAScore !== null && match.teamAScore !== undefined ? (
                          <span className="font-bold tabular-nums">{match.teamAScore}</span>
                        ) : null}
                      </div>
                      <div className="my-1 text-center text-[11px] font-bold uppercase tracking-[0.25em] text-slate-400">
                        vs
                      </div>
                      <div className={`flex items-center justify-between rounded-md px-2 py-1 text-sm ${match.winnerId && match.winnerId === match.teamBId ? "bg-emerald-100 font-semibold text-emerald-700" : "bg-white text-slate-700"}`}>
                        <span>{teamBText}</span>
                        {revealTeams && match.teamBScore !== null && match.teamBScore !== undefined ? (
                          <span className="font-bold tabular-nums">{match.teamBScore}</span>
                        ) : null}
                      </div>
                      {revealTeams && winnerName ? (
                        <p className="mt-2 text-xs font-semibold text-emerald-700">Winner: {winnerName}</p>
                      ) : null}
                      {revealTeams && isByeMatch ? (
                        <p className="mt-2 text-xs font-medium text-emerald-700">Auto-advance by BYE</p>
                      ) : null}
                      {adminMode && revealTeams && onUpdateScore ? (
                        <div className="mt-3 rounded-lg border border-slate-200 bg-white p-2">
                          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Update Score</p>
                          <div className="space-y-2">
                            <div className="grid grid-cols-[1fr_auto] items-center gap-2">
                              <span className="truncate text-[11px] font-medium text-slate-600">{match.teamA?.name || "Team A"}</span>
                              <input
                                type="number"
                                min={0}
                                value={currentScores.teamAScore}
                                onChange={(event) =>
                                  setEditedScores((prev) => ({
                                    ...prev,
                                    [match.id]: {
                                      teamAScore: event.target.value,
                                      teamBScore: prev[match.id]?.teamBScore ?? currentScores.teamBScore,
                                    },
                                  }))
                                }
                                className="w-20 rounded-md border border-slate-300 px-2 py-1 text-xs text-right"
                                placeholder="0"
                              />
                            </div>
                            <div className="grid grid-cols-[1fr_auto] items-center gap-2">
                              <span className="truncate text-[11px] font-medium text-slate-600">{match.teamB?.name || "Team B"}</span>
                              <input
                                type="number"
                                min={0}
                                value={currentScores.teamBScore}
                                onChange={(event) =>
                                  setEditedScores((prev) => ({
                                    ...prev,
                                    [match.id]: {
                                      teamAScore: prev[match.id]?.teamAScore ?? currentScores.teamAScore,
                                      teamBScore: event.target.value,
                                    },
                                  }))
                                }
                                className="w-20 rounded-md border border-slate-300 px-2 py-1 text-xs text-right"
                                placeholder="0"
                              />
                            </div>
                          </div>
                          <div className="mt-2 flex justify-end">
                            <button
                              onClick={() =>
                                onUpdateScore(
                                  match,
                                  currentScores.teamAScore === "" ? null : Number(currentScores.teamAScore),
                                  currentScores.teamBScore === "" ? null : Number(currentScores.teamBScore),
                                )
                              }
                              className="rounded-md bg-slate-900 px-3 py-1 text-xs font-semibold text-white"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      ) : null}
                      {adminMode && revealTeams && onDeclareWinner ? (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {match.teamAId ? (
                            <button
                              onClick={() => onDeclareWinner(match, match.teamAId)}
                              className="rounded-md bg-slate-900 px-2 py-1 text-xs font-semibold text-white"
                            >
                              {match.teamA?.name || "Team A"} wins
                            </button>
                          ) : null}
                          {match.teamBId ? (
                            <button
                              onClick={() => onDeclareWinner(match, match.teamBId)}
                              className="rounded-md bg-slate-900 px-2 py-1 text-xs font-semibold text-white"
                            >
                              {match.teamB?.name || "Team B"} wins
                            </button>
                          ) : null}
                          {match.winnerId ? (
                            <button
                              onClick={() => onDeclareWinner(match, null)}
                              className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700"
                            >
                              Clear winner
                            </button>
                          ) : null}
                        </div>
                      ) : null}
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