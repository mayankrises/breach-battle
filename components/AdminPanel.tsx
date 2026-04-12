"use client";
import {
  Play, ShieldCheck, Save, Plus, UserCog, UserPlus, Trash2, LogIn,
  Flag, Upload, Edit3, X, ChevronDown, ChevronUp, Zap,
  Users, Swords, Trophy, Clock, UserX, ArrowRightLeft, AlertTriangle,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { signIn, signOut } from "next-auth/react";
import FixtureBracket from "@/components/FixtureBracket";

type BasicEntity = { id: string; email?: string; name?: string | null };

type Challenge = {
  id: string;
  title: string;
  description: string;
  category: string;
  difficulty: string;
  points: number;
  flag: string;
  fileUrls: string[];
  round: number | null;
};

const CATEGORIES = ["Web", "Crypto", "Forensics", "Pwn", "Rev", "OSINT", "Misc"];
const DIFFICULTIES = ["Easy", "Medium", "Hard"];

const diffColor: Record<string, string> = {
  Easy: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
  Medium: "text-amber-400 border-amber-500/30 bg-amber-500/10",
  Hard: "text-rose-400 border-rose-500/30 bg-rose-500/10",
};
const catColor: Record<string, string> = {
  Web: "text-cyan-400 border-cyan-500/30 bg-cyan-500/10",
  Crypto: "text-purple-400 border-purple-500/30 bg-purple-500/10",
  Forensics: "text-blue-400 border-blue-500/30 bg-blue-500/10",
  Pwn: "text-rose-400 border-rose-500/30 bg-rose-500/10",
  Rev: "text-orange-400 border-orange-500/30 bg-orange-500/10",
  OSINT: "text-teal-400 border-teal-500/30 bg-teal-500/10",
  Misc: "text-slate-400 border-slate-500/30 bg-slate-500/10",
};

// ----- Challenge Manager Sub-Component -----
function ChallengeManager({ challenges, onRefresh }: { challenges: Challenge[]; onRefresh: () => void }) {
  const [form, setForm] = useState({
    title: "", description: "", category: "Web", difficulty: "Medium", points: 100, flag: "", round: "" as number | "",
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [uploadStatus, setUploadStatus] = useState<Record<string, string>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [roundInput, setRoundInput] = useState(1);
  const [assignStatus, setAssignStatus] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingUploadChallengeId, setPendingUploadChallengeId] = useState<string | null>(null);

  const resetForm = () => {
    setForm({ title: "", description: "", category: "Web", difficulty: "Medium", points: 100, flag: "", round: "" });
    setEditingId(null);
    setStatus("");
  };

  const saveChallenge = async () => {
    if (!form.title || !form.flag) { setStatus("Title and flag are required."); return; }
    setStatus("Saving...");

    const url = editingId ? `/api/challenges/${editingId}` : "/api/challenges";
    const method = editingId ? "PUT" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });

    if (res.ok) {
      setStatus(editingId ? "Challenge updated." : "Challenge created.");
      resetForm();
      onRefresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setStatus(data.error || "Save failed.");
    }
  };

  const deleteChallenge = async (id: string) => {
    if (!confirm("Delete this challenge? This cannot be undone.")) return;
    await fetch(`/api/challenges/${id}`, { method: "DELETE" });
    onRefresh();
  };

  const startEdit = (c: Challenge) => {
    setForm({ title: c.title, description: c.description, category: c.category, difficulty: c.difficulty, points: c.points, flag: c.flag, round: c.round ?? "" });
    setEditingId(c.id);
    setExpandedId(null);
  };

  const uploadFile = async (challengeId: string, file: File) => {
    setUploadStatus((prev) => ({ ...prev, [challengeId]: "Uploading..." }));
    const fd = new FormData();
    fd.append("file", file);

    const res = await fetch(`/api/challenges/${challengeId}/upload`, { method: "POST", body: fd });
    if (res.ok) {
      setUploadStatus((prev) => ({ ...prev, [challengeId]: "Uploaded!" }));
      onRefresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setUploadStatus((prev) => ({ ...prev, [challengeId]: data.error || "Upload failed." }));
    }
  };

  const deleteFile = async (challengeId: string, fileUrl: string) => {
    await fetch(`/api/challenges/${challengeId}/upload`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileUrl }),
    });
    onRefresh();
  };

  const assignRoundChallenges = async () => {
    setAssignStatus("Assigning challenges to round...");
    const res = await fetch(`/api/rounds/${roundInput}/assign`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setAssignStatus(`Round ${roundInput}: assigned ${data.poolSize} pool → ${data.assignments?.length ?? 0} matches updated.`);
      onRefresh();
    } else {
      setAssignStatus(data.error || "Assignment failed.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Round Assignment */}
      <div className="rounded-2xl border border-cyan-500/20 bg-cyan-500/5 p-4">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-cyan-300">
          <Zap className="h-4 w-4" /> Assign Challenges to Round
        </h3>
        <p className="mb-3 text-xs text-slate-400">
          Distributes challenges tagged for that round across its matches (no repeats). Falls back to untagged challenges if none are tagged for the round.
        </p>
        <div className="flex gap-2">
          <input
            type="number"
            min={1}
            value={roundInput}
            onChange={(e) => setRoundInput(Number(e.target.value))}
            className="w-24 rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-2 text-sm text-white"
            placeholder="Round"
          />
          <button
            onClick={assignRoundChallenges}
            className="flex-1 rounded-xl border border-cyan-500/30 bg-cyan-500/15 px-4 py-2 text-sm font-bold text-cyan-300 transition hover:bg-cyan-500/25"
          >
            Assign Round {roundInput} Challenges
          </button>
        </div>
        {assignStatus && (
          <p className="mt-2 text-xs text-cyan-300">{assignStatus}</p>
        )}
      </div>

      {/* Challenge Form */}
      <div className="rounded-2xl border border-slate-700/50 bg-slate-800/40 p-4">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
          {editingId ? <Edit3 className="h-4 w-4 text-amber-400" /> : <Plus className="h-4 w-4 text-emerald-400" />}
          {editingId ? "Edit Challenge" : "New Challenge"}
        </h3>
        <div className="space-y-3">
          <input
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="Challenge title"
            className="w-full rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-cyan-500/50 focus:outline-none"
          />
          <textarea
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Challenge description / prompt"
            rows={4}
            className="w-full rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-cyan-500/50 focus:outline-none resize-none"
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <select
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              className="rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-2 text-sm text-white"
            >
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
            <select
              value={form.difficulty}
              onChange={(e) => setForm((p) => ({ ...p, difficulty: e.target.value }))}
              className="rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-2 text-sm text-white"
            >
              {DIFFICULTIES.map((d) => <option key={d}>{d}</option>)}
            </select>
            <input
              type="number"
              value={form.points}
              onChange={(e) => setForm((p) => ({ ...p, points: Number(e.target.value) }))}
              placeholder="Points"
              className="rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-2 text-sm text-white"
            />
            <input
              type="number"
              min={1}
              value={form.round}
              onChange={(e) => setForm((p) => ({ ...p, round: e.target.value === "" ? "" : Number(e.target.value) }))}
              placeholder="Round (optional)"
              title="Restrict this challenge to a specific round. Leave blank to make it available to all rounds."
              className="rounded-xl border border-purple-500/30 bg-purple-500/5 px-3 py-2 text-sm text-purple-300 placeholder-slate-500"
            />
            <input
              value={form.flag}
              onChange={(e) => setForm((p) => ({ ...p, flag: e.target.value }))}
              placeholder="CTF{flag_here}"
              className="rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-2 font-mono text-sm text-emerald-400 placeholder-slate-600"
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={saveChallenge}
              className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-4 py-2 text-sm font-bold text-emerald-300 transition hover:bg-emerald-500/25"
            >
              <Save className="h-4 w-4" />
              {editingId ? "Update" : "Create Challenge"}
            </button>
            {editingId && (
              <button onClick={resetForm} className="rounded-xl border border-slate-600/30 bg-slate-700/30 px-4 py-2 text-sm font-semibold text-slate-400 transition hover:bg-slate-700/50">
                Cancel
              </button>
            )}
          </div>
          {status && <p className="text-xs text-slate-300">{status}</p>}
        </div>
      </div>

      {/* Challenge List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-sm font-bold text-white">
            Challenge Bank <span className="text-slate-400">({challenges.length})</span>
          </p>
          <p className="text-xs text-slate-500">{challenges.length}/35 challenges</p>
        </div>

        {challenges.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-700/50 bg-slate-800/20 px-4 py-8 text-center text-slate-500 text-sm">
            No challenges yet. Create your first challenge above.
          </div>
        )}

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file && pendingUploadChallengeId) {
              uploadFile(pendingUploadChallengeId, file);
            }
            e.target.value = "";
          }}
        />

        {challenges.map((c) => (
          <div key={c.id} className="rounded-xl border border-slate-700/40 bg-slate-800/30 overflow-hidden">
            <div className="flex items-center gap-3 p-3">
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                  <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${catColor[c.category] ?? catColor.Misc}`}>
                    {c.category}
                  </span>
                  <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${diffColor[c.difficulty] ?? diffColor.Medium}`}>
                    {c.difficulty}
                  </span>
                  <span className="text-[10px] text-slate-500">{c.points}pts</span>
                  {c.round != null
                    ? <span className="rounded border border-purple-500/40 bg-purple-500/10 px-1.5 py-0.5 text-[10px] font-bold text-purple-400">R{c.round}</span>
                    : <span className="rounded border border-slate-600/30 bg-slate-700/20 px-1.5 py-0.5 text-[10px] text-slate-500">any round</span>
                  }
                </div>
                <p className="text-sm font-semibold text-white truncate">{c.title}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => {
                    setPendingUploadChallengeId(c.id);
                    fileInputRef.current?.click();
                  }}
                  className="rounded-lg border border-slate-600/30 bg-slate-700/30 p-1.5 text-slate-400 transition hover:bg-slate-700/50 hover:text-cyan-400"
                  title="Upload file"
                >
                  <Upload className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => startEdit(c)}
                  className="rounded-lg border border-slate-600/30 bg-slate-700/30 p-1.5 text-slate-400 transition hover:bg-slate-700/50 hover:text-amber-400"
                  title="Edit"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => deleteChallenge(c.id)}
                  className="rounded-lg border border-slate-600/30 bg-slate-700/30 p-1.5 text-slate-400 transition hover:bg-rose-500/20 hover:text-rose-400"
                  title="Delete"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => setExpandedId(expandedId === c.id ? null : c.id)}
                  className="rounded-lg border border-slate-600/30 bg-slate-700/30 p-1.5 text-slate-400 transition hover:bg-slate-700/50"
                >
                  {expandedId === c.id ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            {expandedId === c.id && (
              <div className="border-t border-slate-700/40 bg-slate-900/40 p-3 space-y-2">
                <p className="text-xs text-slate-300 whitespace-pre-wrap">{c.description}</p>
                <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-1.5">
                  <Flag className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  <span className="font-mono text-xs text-emerald-400">{c.flag}</span>
                </div>
                {c.fileUrls.length > 0 && (
                  <div className="space-y-1">
                    {c.fileUrls.map((url, i) => (
                      <div key={i} className="flex items-center justify-between rounded-lg border border-slate-700/30 bg-slate-800/40 px-3 py-1.5">
                        <span className="font-mono text-[11px] text-slate-400 truncate">{url}</span>
                        <button
                          onClick={() => deleteFile(c.id, url)}
                          className="ml-2 text-rose-400 shrink-0 hover:text-rose-300"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {uploadStatus[c.id] && <p className="text-xs text-cyan-300">{uploadStatus[c.id]}</p>}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ----- Match Challenge Editor (per-round manual assignment + extend) -----
function MatchChallengeEditor({
  fixtures,
  challenges,
  onRefresh,
}: {
  fixtures: any[];
  challenges: Challenge[];
  onRefresh: () => void;
}) {
  // Group fixtures by round
  const rounds = fixtures.reduce<Record<number, any[]>>((acc, m) => {
    if (!acc[m.round]) acc[m.round] = [];
    acc[m.round].push(m);
    return acc;
  }, {});
  const roundNumbers = Object.keys(rounds).map(Number).sort((a, b) => a - b);
  const totalRounds = roundNumbers[roundNumbers.length - 1] ?? 1;

  const getRoundLabel = (r: number) => {
    if (r === totalRounds) return `Round ${r} — Final`;
    if (r === totalRounds - 1) return `Round ${r} — Semi Finals`;
    if (r === totalRounds - 2) return `Round ${r} — Quarter Finals`;
    return `Round ${r}`;
  };

  // Per-round state
  const [challengesPerMatch, setChallengesPerMatch] = useState<Record<number, number>>({});
  const [autoStatus, setAutoStatus] = useState<Record<number, string>>({});

  // Per-match state: selected challenge IDs (indexed by slot)
  const [manualSelections, setManualSelections] = useState<Record<string, string[]>>({});
  const [saveStatus, setSaveStatus] = useState<Record<string, string>>({});
  const [extendMinutes, setExtendMinutes] = useState<Record<string, string>>({});
  const [extendStatus, setExtendStatus] = useState<Record<string, string>>({});

  // Initialise manualSelections from existing matchChallenges
  useEffect(() => {
    const initial: Record<string, string[]> = {};
    for (const m of fixtures) {
      const sorted = [...(m.matchChallenges ?? [])].sort((a: any, b: any) => a.orderNum - b.orderNum);
      initial[m.id] = sorted.map((mc: any) => mc.challengeId ?? "");
    }
    setManualSelections(initial);
  }, [fixtures]);

  const autoAssign = async (round: number) => {
    const cpm = challengesPerMatch[round] ?? 2;
    setAutoStatus((p) => ({ ...p, [round]: "Assigning..." }));
    const res = await fetch(`/api/rounds/${round}/assign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ challengesPerMatch: cpm }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setAutoStatus((p) => ({ ...p, [round]: `Done — ${data.assignments?.length ?? 0} matches updated` }));
      onRefresh();
    } else {
      setAutoStatus((p) => ({ ...p, [round]: data.error || "Failed" }));
    }
  };

  const saveManual = async (matchId: string) => {
    const ids = (manualSelections[matchId] ?? []).filter(Boolean);
    if (!ids.length) { setSaveStatus((p) => ({ ...p, [matchId]: "Select at least 1 challenge." })); return; }
    setSaveStatus((p) => ({ ...p, [matchId]: "Saving..." }));
    const res = await fetch(`/api/matches/${matchId}/challenges`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ challengeIds: ids }),
    });
    const data = await res.json().catch(() => ({}));
    setSaveStatus((p) => ({ ...p, [matchId]: res.ok ? "Saved!" : (data.error || "Failed") }));
    if (res.ok) onRefresh();
  };

  const extendMatch = async (matchId: string) => {
    const mins = Number(extendMinutes[matchId]);
    if (!mins || mins < 1) { setExtendStatus((p) => ({ ...p, [matchId]: "Enter minutes > 0" })); return; }
    setExtendStatus((p) => ({ ...p, [matchId]: "Extending..." }));
    const res = await fetch(`/api/matches/${matchId}/extend`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ extraMinutes: mins }),
    });
    const data = await res.json().catch(() => ({}));
    setExtendStatus((p) => ({ ...p, [matchId]: res.ok ? `+${mins} min added!` : (data.error || "Failed") }));
    if (res.ok) onRefresh();
  };

  const setSlot = (matchId: string, slotIdx: number, challengeId: string) => {
    setManualSelections((p) => {
      const slots = [...(p[matchId] ?? [])];
      slots[slotIdx] = challengeId;
      return { ...p, [matchId]: slots };
    });
  };

  const addSlot = (matchId: string) =>
    setManualSelections((p) => ({ ...p, [matchId]: [...(p[matchId] ?? []), ""] }));

  const removeSlot = (matchId: string, slotIdx: number) =>
    setManualSelections((p) => {
      const slots = [...(p[matchId] ?? [])];
      slots.splice(slotIdx, 1);
      return { ...p, [matchId]: slots };
    });

  return (
    <div className="space-y-6">
      {roundNumbers.map((round) => {
        const matchesInRound = rounds[round].sort((a: any, b: any) => a.order - b.order);
        const liveMatches = matchesInRound.filter((m: any) => m.teamAId && m.teamBId);
        const cpm = challengesPerMatch[round] ?? 2;

        return (
          <div key={round} className="rounded-2xl border border-slate-700/40 bg-slate-900/60 p-5">
            {/* Round header */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-white">{getRoundLabel(round)}</h3>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 rounded-xl border border-slate-600/40 bg-slate-800/60 px-3 py-1.5">
                  <span className="text-xs text-slate-400">Challenges / match:</span>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={cpm}
                    onChange={(e) => setChallengesPerMatch((p) => ({ ...p, [round]: Number(e.target.value) }))}
                    className="w-12 rounded-lg border border-slate-600/40 bg-slate-700/60 px-2 py-0.5 text-center text-sm font-bold text-white"
                  />
                </div>
                <button
                  onClick={() => autoAssign(round)}
                  disabled={liveMatches.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/15 px-4 py-1.5 text-xs font-bold text-cyan-300 transition hover:bg-cyan-500/25 disabled:opacity-40"
                >
                  <Zap className="h-3.5 w-3.5" /> Auto-distribute
                </button>
              </div>
            </div>
            {autoStatus[round] && (
              <p className="mb-3 text-xs text-cyan-300">{autoStatus[round]}</p>
            )}

            {liveMatches.length === 0 && (
              <p className="text-xs text-slate-500 italic">No matches with both teams in this round yet.</p>
            )}

            <div className="space-y-4">
              {liveMatches.map((match: any) => {
                const slots = manualSelections[match.id] ?? [];
                const session = match.session;
                const isActive = session?.status === "ACTIVE";
                const isScheduled = session?.status === "SCHEDULED";
                const hasSession = Boolean(session);

                return (
                  <div key={match.id} className="rounded-xl border border-slate-700/30 bg-slate-800/30 p-4 space-y-3">
                    {/* Match header */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-bold text-white">
                        {match.teamA?.name ?? "TBD"} <span className="text-slate-500 font-normal">vs</span> {match.teamB?.name ?? "TBD"}
                      </p>
                      <div className="flex items-center gap-2">
                        {isActive && (
                          <span className="flex items-center gap-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-bold text-cyan-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" /> LIVE
                          </span>
                        )}
                        {isScheduled && (
                          <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-400">
                            SCHEDULED
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Challenge slots */}
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
                        Challenge Slots
                      </p>
                      {slots.map((selected, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <span className="w-5 shrink-0 text-center text-xs font-bold text-slate-500">{idx + 1}</span>
                          <select
                            value={selected}
                            onChange={(e) => setSlot(match.id, idx, e.target.value)}
                            className="flex-1 rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-2 text-sm text-white"
                          >
                            <option value="">— pick challenge —</option>
                            {challenges.map((c) => (
                              <option key={c.id} value={c.id}>
                                [{c.category}] {c.title} ({c.difficulty}, {c.points}pts)
                              </option>
                            ))}
                          </select>
                          <button
                            onClick={() => removeSlot(match.id, idx)}
                            className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-1.5 text-rose-400 transition hover:bg-rose-500/20"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                      <div className="flex gap-2 pt-1">
                        <button
                          onClick={() => addSlot(match.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600/30 bg-slate-700/30 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-slate-700/60"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add slot
                        </button>
                        <button
                          onClick={() => saveManual(match.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-4 py-1.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25"
                        >
                          <Save className="h-3.5 w-3.5" /> Save
                        </button>
                        {saveStatus[match.id] && (
                          <span className="flex items-center text-xs text-slate-300">{saveStatus[match.id]}</span>
                        )}
                      </div>
                    </div>

                    {/* Extend duration */}
                    {hasSession && (
                      <div className="flex flex-wrap items-center gap-2 border-t border-slate-700/30 pt-3">
                        <span className="text-xs text-slate-400 shrink-0">Extend duration:</span>
                        <input
                          type="number"
                          min={1}
                          max={120}
                          placeholder="min"
                          value={extendMinutes[match.id] ?? ""}
                          onChange={(e) => setExtendMinutes((p) => ({ ...p, [match.id]: e.target.value }))}
                          className="w-20 rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-1.5 text-sm text-white"
                        />
                        <button
                          onClick={() => extendMatch(match.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/20"
                        >
                          <Clock className="h-3.5 w-3.5" /> Add Time
                        </button>
                        {extendStatus[match.id] && (
                          <span className="text-xs text-amber-300">{extendStatus[match.id]}</span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ----- Team Manager Sub-Component -----
function TeamManager({ teams, fixtures, onRefresh }: { teams: any[]; fixtures: any[]; onRefresh: () => void }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [moveTarget, setMoveTarget] = useState<Record<string, string>>({}); // userId -> targetTeamId
  const [actionStatus, setActionStatus] = useState<Record<string, string>>({});

  const setStatus = (teamId: string, msg: string) =>
    setActionStatus((p) => ({ ...p, [teamId]: msg }));

  // Build match record per team from fixtures
  const matchRecord = (teamId: string) => {
    let wins = 0, losses = 0;
    for (const f of fixtures) {
      const isA = f.teamAId === teamId;
      const isB = f.teamBId === teamId;
      if (!isA && !isB) continue;
      if (!f.winnerId) continue;
      if (f.winnerId === teamId) wins++;
      else losses++;
    }
    return { wins, losses };
  };

  const removeMember = async (teamId: string, userId: string) => {
    setStatus(teamId, "Removing member...");
    const res = await fetch("/api/team/remove-member", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    const data = await res.json().catch(() => ({}));
    setStatus(teamId, res.ok ? "Member removed." : (data.error || "Failed."));
    if (res.ok) onRefresh();
  };

  const moveMember = async (teamId: string, userId: string) => {
    const targetTeamId = moveTarget[userId];
    if (!targetTeamId) { setStatus(teamId, "Select a destination team first."); return; }
    setStatus(teamId, "Moving member...");
    const res = await fetch("/api/team/move-member", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, targetTeamId }),
    });
    const data = await res.json().catch(() => ({}));
    setStatus(teamId, res.ok ? "Member moved." : (data.error || "Failed."));
    if (res.ok) { setMoveTarget((p) => { const n = { ...p }; delete n[userId]; return n; }); onRefresh(); }
  };

  const disqualifyTeam = async (teamId: string, teamName: string) => {
    if (!confirm(`Disqualify "${teamName}"? Their opponent will advance in the bracket.`)) return;
    setStatus(teamId, "Disqualifying...");
    const res = await fetch("/api/team/disqualify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teamId }),
    });
    const data = await res.json().catch(() => ({}));
    setStatus(teamId, res.ok ? `Disqualified. ${data.matchesResolved} match(es) resolved.` : (data.error || "Failed."));
    if (res.ok) onRefresh();
  };

  const otherTeams = (currentTeamId: string) => teams.filter((t) => t.id !== currentTeamId && !t.disqualified);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold text-white">
          All Teams <span className="text-slate-400">({teams.length})</span>
        </p>
        <p className="text-xs text-slate-500">{teams.filter((t) => t.disqualified).length} disqualified</p>
      </div>

      {teams.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-700/50 bg-slate-800/20 py-10 text-center text-sm text-slate-500">
          No teams registered yet.
        </div>
      )}

      {teams.map((team: any) => {
        const { wins, losses } = matchRecord(team.id);
        const isExpanded = expandedId === team.id;
        return (
          <div
            key={team.id}
            className={`rounded-2xl border overflow-hidden transition-all ${
              team.disqualified
                ? "border-rose-500/20 bg-rose-500/5"
                : "border-slate-700/40 bg-slate-900/60"
            }`}
          >
            {/* Row header */}
            <div className="flex items-center gap-3 p-4">
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-0.5">
                  <p className="font-bold text-white text-sm truncate">{team.name}</p>
                  {team.disqualified && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-400">
                      <AlertTriangle className="h-2.5 w-2.5" /> Disqualified
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                  <span className="font-mono">Join: {team.joinCode}</span>
                  <span>{team.members.length}/3 members</span>
                  <span className="text-emerald-400 font-semibold">{wins}W</span>
                  <span className="text-rose-400 font-semibold">{losses}L</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {!team.disqualified && (
                  <button
                    onClick={() => disqualifyTeam(team.id, team.name)}
                    className="flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-bold text-rose-400 transition hover:bg-rose-500/20"
                    title="Disqualify team"
                  >
                    <UserX className="h-3.5 w-3.5" /> DQ
                  </button>
                )}
                <button
                  onClick={() => setExpandedId(isExpanded ? null : team.id)}
                  className="rounded-xl border border-slate-600/30 bg-slate-700/30 p-1.5 text-slate-400 transition hover:bg-slate-700/60"
                >
                  {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Status message */}
            {actionStatus[team.id] && (
              <p className="px-4 pb-2 text-xs text-slate-300">{actionStatus[team.id]}</p>
            )}

            {/* Expanded: member list */}
            {isExpanded && (
              <div className="border-t border-slate-700/40 bg-slate-900/50 p-4 space-y-2">
                {team.members.length === 0 && (
                  <p className="text-xs text-slate-500 italic">No members in this team.</p>
                )}
                {team.members.map((member: any) => (
                  <div
                    key={member.id}
                    className="rounded-xl border border-slate-700/30 bg-slate-800/40 p-3 space-y-2"
                  >
                    {/* Member info */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-white">{member.name || "—"}</p>
                        <p className="text-xs text-slate-400 font-mono">{member.email}</p>
                      </div>
                      <button
                        onClick={() => removeMember(team.id, member.id)}
                        className="flex items-center gap-1 rounded-lg border border-rose-500/20 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold text-rose-400 transition hover:bg-rose-500/20"
                      >
                        <X className="h-3 w-3" /> Remove
                      </button>
                    </div>

                    {/* Move member row */}
                    <div className="flex items-center gap-2">
                      <ArrowRightLeft className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                      <select
                        value={moveTarget[member.id] ?? ""}
                        onChange={(e) =>
                          setMoveTarget((p) => ({ ...p, [member.id]: e.target.value }))
                        }
                        className="flex-1 rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-1.5 text-xs text-white"
                      >
                        <option value="">Move to team...</option>
                        {otherTeams(team.id).map((t: any) => (
                          <option key={t.id} value={t.id}>
                            {t.name} ({t.members.length}/3)
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={() => moveMember(team.id, member.id)}
                        disabled={!moveTarget[member.id]}
                        className="rounded-xl border border-cyan-500/30 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-300 transition hover:bg-cyan-500/25 disabled:opacity-40"
                      >
                        Move
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ----- Main Admin Panel -----
export default function AdminPanel({ teams, fixtures, tournamentState, adminAccounts, testUsers, challenges }: any) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"overview" | "teams" | "challenges" | "bracket">("overview");
  const [now, setNow] = useState<number | null>(null);
  const [countdownEndInput, setCountdownEndInput] = useState("");

  // Statuses
  const [seedStatus, setSeedStatus] = useState("");
  const [generationStatus, setGenerationStatus] = useState("");
  const [seedUsersStatus, setSeedUsersStatus] = useState("");
  const [fullSeedStatus, setFullSeedStatus] = useState("");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newTestUserEmail, setNewTestUserEmail] = useState("");
  const [newTestUserName, setNewTestUserName] = useState("");
  const [adminStatus, setAdminStatus] = useState("");
  const [testUserStatus, setTestUserStatus] = useState("");
  const [teamActionStatus, setTeamActionStatus] = useState("");
  const [testLoginStatus, setTestLoginStatus] = useState("");
  const [matchStartStatus, setMatchStartStatus] = useState("");
  const [newMatch, setNewMatch] = useState({ teamAId: "", teamBId: "", teamAScore: "", teamBScore: "", round: 1, order: fixtures.length });

  const toDateTimeLocalValue = (value: Date) => {
    const offset = value.getTimezoneOffset();
    const local = new Date(value.getTime() - offset * 60000);
    return local.toISOString().slice(0, 16);
  };

  useEffect(() => {
    setNow(Date.now()); // only set on client — avoids SSR/hydration mismatch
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
    if (now === null) return "—";
    if (!tournamentState?.countdownEndsAt) return "Not started";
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
    if (res.ok) { router.refresh(); return; }
    const data = await res.json().catch(() => ({}));
    setGenerationStatus(data?.error || "Failed to update fixture.");
  };

  const startMatch = async (match: any, scheduledStartAt: string | null) => {
    setMatchStartStatus(scheduledStartAt ? "Scheduling match..." : "Starting match...");
    const res = await fetch(`/api/matches/${match.id}/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(scheduledStartAt ? { scheduledStartAt } : {}),
    });
    if (res.ok) {
      setMatchStartStatus(scheduledStartAt ? "Match scheduled!" : "Match started!");
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setMatchStartStatus(data.error || "Failed to start match.");
    }
  };

  const teamOptions = teams.map((t: any) => ({ id: t.id, name: t.name }));

  const declareWinner = async (match: any, winnerId: string | null) => {
    await updateFixture({ matchId: match.id, teamAId: match.teamAId, teamBId: match.teamBId, teamAScore: match.teamAScore, teamBScore: match.teamBScore, winnerId, nextMatchId: match.nextMatchId, round: match.round, order: match.order });
  };

  const updateScore = async (match: any, teamAScore: number | null, teamBScore: number | null) => {
    await updateFixture({ matchId: match.id, teamAId: match.teamAId, teamBId: match.teamBId, teamAScore, teamBScore, winnerId: match.winnerId, nextMatchId: match.nextMatchId, round: match.round, order: match.order });
  };

  const TABS = [
    { id: "overview", label: "Overview", icon: Users },
    { id: "teams", label: `Teams (${teams.length})`, icon: UserCog },
    { id: "challenges", label: `Challenges (${challenges?.length ?? 0})`, icon: Flag },
    { id: "bracket", label: "Bracket", icon: Trophy },
  ] as const;

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Ambient effects */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-60 left-1/2 -translate-x-1/2 h-96 w-96 rounded-full bg-red-500/5 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-64 w-64 rounded-full bg-cyan-500/4 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
        {/* Header */}
        <header className="rounded-2xl border border-red-500/20 bg-slate-900/80 p-5 backdrop-blur">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <ShieldCheck className="h-6 w-6 text-red-400" />
                <h1 className="text-xl font-black tracking-tight text-white">BREACH BATTLE</h1>
                <span className="rounded-md border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-[10px] font-bold text-red-400 uppercase tracking-widest">Admin</span>
              </div>
              <p className="text-xs text-slate-500">Control center · Teams, challenges, and bracket management</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {/* Stats */}
              <div className="rounded-xl border border-slate-700/50 bg-slate-800/60 px-3 py-2 text-center">
                <p className="text-[10px] uppercase tracking-widest text-slate-500">Teams</p>
                <p className="text-lg font-black text-white">{teams.length}</p>
              </div>
              <div className="rounded-xl border border-slate-700/50 bg-slate-800/60 px-3 py-2 text-center">
                <p className="text-[10px] uppercase tracking-widest text-slate-500">Challenges</p>
                <p className="text-lg font-black text-white">{challenges?.length ?? 0}</p>
              </div>
              <div className="rounded-xl border border-slate-700/50 bg-slate-800/60 px-3 py-2 text-center">
                <p className="text-[10px] uppercase tracking-widest text-slate-500">Matches</p>
                <p className="text-lg font-black text-white">{fixtures.length}</p>
              </div>
              <button
                onClick={() => signOut({ callbackUrl: "/auth/signin" })}
                className="rounded-xl border border-slate-600/40 bg-slate-700/30 px-4 py-2 text-sm font-semibold text-slate-300 transition hover:bg-slate-700/60"
              >
                Sign out
              </button>
            </div>
          </div>

          {/* Countdown row */}
          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-700/30 pt-4">
            <div className="rounded-xl border border-slate-700/50 bg-slate-800/60 px-4 py-2">
              <p className="text-[10px] uppercase tracking-widest text-slate-500">Reveal Countdown</p>
              <p className="font-mono text-lg font-black text-emerald-400">{countdownText}</p>
            </div>
            <input
              type="datetime-local"
              value={countdownEndInput}
              onChange={(e) => setCountdownEndInput(e.target.value)}
              className="rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-2 text-sm text-white"
            />
            <button
              onClick={startCountdown}
              className="inline-flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/15 px-5 py-2 text-sm font-bold text-red-300 transition hover:bg-red-500/25"
            >
              <Play className="h-4 w-4 fill-current" /> Start Countdown
            </button>
            <button onClick={() => { setSeedStatus("Seeding..."); fetch("/api/demo/seed", { method: "POST" }).then(r => { setSeedStatus(r.ok ? "Demo fixture ready." : "Failed."); router.refresh(); }); }}
              className="rounded-xl border border-emerald-500/20 bg-emerald-500/8 px-4 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/15">
              Seed demo
            </button>
            <button onClick={() => { setGenerationStatus("Generating..."); fetch("/api/fixtures/generate", { method: "POST" }).then(r => { setGenerationStatus(r.ok ? "Bracket generated." : "Failed."); router.refresh(); }); }}
              className="rounded-xl border border-cyan-500/20 bg-cyan-500/8 px-4 py-2 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500/15">
              Generate bracket
            </button>
            <button onClick={() => { setSeedUsersStatus("Seeding..."); fetch("/api/demo/seed-users", { method: "POST" }).then(r => { setSeedUsersStatus(r.ok ? "9 users seeded." : "Failed."); router.refresh(); }); }}
              className="rounded-xl border border-violet-500/20 bg-violet-500/8 px-4 py-2 text-xs font-semibold text-violet-300 transition hover:bg-violet-500/15">
              Seed test users
            </button>
            <button
              onClick={async () => {
                setFullSeedStatus("Seeding full demo...");
                const res = await fetch("/api/demo/seed-full", { method: "POST" });
                const data = await res.json().catch(() => ({}));
                if (res.ok) {
                  setFullSeedStatus(`✓ ${data.challengesSeeded} challenges · ${data.teamsSeeded} teams · ${data.usersSeeded} users · match ready`);
                } else {
                  setFullSeedStatus(data.error || "Full seed failed.");
                }
                router.refresh();
              }}
              className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs font-bold text-amber-300 transition hover:bg-amber-500/20"
            >
              ⚡ Full Demo Seed
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            {seedStatus && <span className="text-emerald-400">{seedStatus}</span>}
            {generationStatus && <span className="text-cyan-400">{generationStatus}</span>}
            {seedUsersStatus && <span className="text-violet-400">{seedUsersStatus}</span>}
            {matchStartStatus && <span className="text-amber-400">{matchStartStatus}</span>}
            {fullSeedStatus && <span className="text-amber-300">{fullSeedStatus}</span>}
          </div>
        </header>

        {/* Tabs */}
        <div className="flex gap-1 rounded-2xl border border-slate-700/30 bg-slate-900/50 p-1">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                activeTab === id
                  ? "bg-slate-700/80 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </div>

        {/* Tab: Overview */}
        {activeTab === "overview" && (
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Teams */}
            <div className="rounded-2xl border border-slate-700/40 bg-slate-900/60 p-5">
              <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-white">
                <Users className="h-4 w-4 text-cyan-400" /> Registered Teams
                <span className="ml-auto text-xs text-slate-500">{teams.length} teams</span>
              </h2>
              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {teams.map((team: any) => (
                  <div key={team.id} className="rounded-xl border border-slate-700/30 bg-slate-800/40 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-white text-sm">{team.name}</p>
                        <p className="font-mono text-[11px] text-slate-500">Join: {team.joinCode}</p>
                      </div>
                      <button
                        onClick={async () => {
                          setTeamActionStatus("Deleting...");
                          const res = await fetch("/api/team/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ teamId: team.id }) });
                          setTeamActionStatus(res.ok ? "Deleted." : "Failed.");
                          router.refresh();
                        }}
                        className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-1.5 text-rose-400 transition hover:bg-rose-500/20"
                        title="Delete team"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {team.members.map((m: any) => (
                        <span key={m.id} className="rounded-full border border-slate-600/30 bg-slate-700/30 px-2.5 py-0.5 text-xs text-slate-300">
                          {m.name || m.email}
                        </span>
                      ))}
                    </div>
                    <p className="mt-2 text-[11px] text-slate-500">{team.members.length}/3 members</p>
                  </div>
                ))}
              </div>
              {teamActionStatus && <p className="mt-2 text-xs text-rose-400">{teamActionStatus}</p>}
            </div>

            {/* Right column: admin + test users */}
            <div className="space-y-4">
              {/* Admin accounts */}
              <div className="rounded-2xl border border-slate-700/40 bg-slate-900/60 p-4">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
                  <UserCog className="h-4 w-4 text-rose-400" /> Admin Accounts
                </h3>
                <div className="flex gap-2 mb-2">
                  <input
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="admin@iiitl.ac.in"
                    className="flex-1 rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-2 text-sm text-white placeholder-slate-500"
                  />
                  <button
                    onClick={async () => {
                      setAdminStatus("Adding...");
                      const res = await fetch("/api/admin/accounts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: newAdminEmail }) });
                      setAdminStatus(res.ok ? "Added." : "Failed.");
                      setNewAdminEmail("");
                      router.refresh();
                    }}
                    className="rounded-xl border border-rose-500/30 bg-rose-500/15 px-4 py-2 text-sm font-bold text-rose-300 transition hover:bg-rose-500/25"
                  >
                    Add
                  </button>
                </div>
                {adminStatus && <p className="mb-2 text-xs text-rose-400">{adminStatus}</p>}
                <div className="space-y-1.5">
                  {adminAccounts.map((a: BasicEntity) => (
                    <div key={a.id} className="flex items-center justify-between rounded-xl border border-slate-700/30 bg-slate-800/30 px-3 py-2 text-xs text-slate-300">
                      <span>{a.email}</span>
                      <button onClick={async () => { await fetch("/api/admin/accounts", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: a.email }) }); router.refresh(); }} className="text-rose-400 hover:text-rose-300">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Test users */}
              <div className="rounded-2xl border border-slate-700/40 bg-slate-900/60 p-4">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
                  <UserPlus className="h-4 w-4 text-violet-400" /> Test Login Users
                </h3>
                <div className="space-y-2 mb-2">
                  <input value={newTestUserEmail} onChange={(e) => setNewTestUserEmail(e.target.value)} placeholder="test@iiitl.ac.in" className="w-full rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-2 text-sm text-white placeholder-slate-500" />
                  <input value={newTestUserName} onChange={(e) => setNewTestUserName(e.target.value)} placeholder="Display name (optional)" className="w-full rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-2 text-sm text-white placeholder-slate-500" />
                  <button
                    onClick={async () => {
                      setTestUserStatus("Adding...");
                      const res = await fetch("/api/admin/test-users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: newTestUserEmail, name: newTestUserName }) });
                      setTestUserStatus(res.ok ? "Added." : "Failed.");
                      setNewTestUserEmail(""); setNewTestUserName("");
                      router.refresh();
                    }}
                    className="w-full rounded-xl border border-violet-500/30 bg-violet-500/15 px-4 py-2 text-sm font-bold text-violet-300 transition hover:bg-violet-500/25"
                  >
                    Add test user
                  </button>
                </div>
                {testUserStatus && <p className="mb-2 text-xs text-violet-400">{testUserStatus}</p>}
                {testLoginStatus && <p className="mb-2 text-xs text-emerald-400">{testLoginStatus}</p>}
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {testUsers.map((u: BasicEntity) => (
                    <div key={u.id} className="flex items-center justify-between rounded-xl border border-slate-700/30 bg-slate-800/30 px-3 py-2">
                      <span className="text-xs text-slate-300 truncate">{u.email}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={async () => {
                            setTestLoginStatus(`Logging in as ${u.email}...`);
                            const result = await signIn("test-account", { redirect: false, callbackUrl: "/", email: u.email, name: u.name || "Test User" });
                            if (result?.error) { setTestLoginStatus(result.error); return; }
                            window.location.href = result?.url || "/";
                          }}
                          className="flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
                        >
                          <LogIn className="h-3.5 w-3.5" /> Login
                        </button>
                        <button onClick={async () => { await fetch("/api/admin/test-users", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: u.email }) }); router.refresh(); }} className="text-rose-400 hover:text-rose-300">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab: Teams */}
        {activeTab === "teams" && (
          <TeamManager teams={teams} fixtures={fixtures} onRefresh={() => router.refresh()} />
        )}

        {/* Tab: Challenges */}
        {activeTab === "challenges" && (
          <ChallengeManager challenges={challenges ?? []} onRefresh={() => router.refresh()} />
        )}

        {/* Tab: Bracket */}
        {activeTab === "bracket" && (
          <div className="space-y-6">
            <FixtureBracket
              fixtures={fixtures}
              revealTeams={true}
              adminMode={true}
              onDeclareWinner={declareWinner}
              onUpdateScore={updateScore}
              onStartMatch={startMatch}
            />

            {/* Detailed match editor */}
            <div className="rounded-2xl border border-slate-700/40 bg-slate-900/60 p-5">
              <h3 className="mb-4 flex items-center gap-2 text-base font-bold text-white">
                <Swords className="h-4 w-4 text-cyan-400" /> Match Editor
              </h3>
              <div className="space-y-3">
                {fixtures.map((match: any) => {
                  const winnerOptions = [match.teamA, match.teamB].filter(Boolean);
                  return (
                    <div key={match.id} className="grid gap-2 rounded-xl border border-slate-700/30 bg-slate-800/30 p-3 md:grid-cols-[1fr_auto_1fr_auto_auto] md:items-center">
                      <select
                        value={match.teamAId || ""}
                        onChange={(e) => updateFixture({ matchId: match.id, teamAId: e.target.value || null, teamBId: match.teamBId, teamAScore: match.teamAScore, teamBScore: match.teamBScore, round: match.round, order: match.order, winnerId: match.winnerId, nextMatchId: match.nextMatchId })}
                        className="rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-2 text-sm text-white"
                      >
                        <option value="">Team A</option>
                        {teamOptions.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
                      </select>
                      <span className="hidden text-center text-xs font-black text-slate-600 md:block">VS</span>
                      <select
                        value={match.teamBId || ""}
                        onChange={(e) => updateFixture({ matchId: match.id, teamAId: match.teamAId, teamBId: e.target.value || null, teamAScore: match.teamAScore, teamBScore: match.teamBScore, round: match.round, order: match.order, winnerId: match.winnerId, nextMatchId: match.nextMatchId })}
                        className="rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-2 text-sm text-white"
                      >
                        <option value="">Team B</option>
                        {teamOptions.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
                      </select>
                      <select
                        value={match.winnerId || ""}
                        onChange={(e) => updateFixture({ matchId: match.id, teamAId: match.teamAId, teamBId: match.teamBId, teamAScore: match.teamAScore, teamBScore: match.teamBScore, winnerId: e.target.value || null, nextMatchId: match.nextMatchId, round: match.round, order: match.order })}
                        className="rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-2 text-sm text-white"
                      >
                        <option value="">Winner</option>
                        {winnerOptions.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
                      </select>
                      <button
                        onClick={() => updateFixture({ matchId: match.id, teamAId: match.teamAId, teamBId: match.teamBId, teamAScore: match.teamAScore, teamBScore: match.teamBScore, winnerId: match.winnerId, nextMatchId: match.nextMatchId, round: match.round, order: match.order })}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-600/30 bg-slate-700/30 px-4 py-2 text-sm font-bold text-white transition hover:bg-slate-700/60"
                      >
                        <Save className="h-3.5 w-3.5" /> Save
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Add fixture */}
            <div className="rounded-2xl border border-slate-700/40 bg-slate-900/60 p-5">
              <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-white">
                <Plus className="h-4 w-4 text-emerald-400" /> Add Fixture
              </h3>
              <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
                <select className="rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-2 text-sm text-white" value={newMatch.teamAId} onChange={(e) => setNewMatch((p) => ({ ...p, teamAId: e.target.value }))}>
                  <option value="">Team A</option>
                  {teamOptions.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
                <select className="rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-2 text-sm text-white" value={newMatch.teamBId} onChange={(e) => setNewMatch((p) => ({ ...p, teamBId: e.target.value }))}>
                  <option value="">Team B</option>
                  {teamOptions.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
                <input type="number" min={0} className="rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-2 text-sm text-white" value={newMatch.teamAScore} onChange={(e) => setNewMatch((p) => ({ ...p, teamAScore: e.target.value }))} placeholder="Score A" />
                <input type="number" min={0} className="rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-2 text-sm text-white" value={newMatch.teamBScore} onChange={(e) => setNewMatch((p) => ({ ...p, teamBScore: e.target.value }))} placeholder="Score B" />
                <input type="number" min={1} className="rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-2 text-sm text-white" value={newMatch.round} onChange={(e) => setNewMatch((p) => ({ ...p, round: Number(e.target.value) }))} placeholder="Round" />
                <input type="number" min={0} className="rounded-xl border border-slate-600/50 bg-slate-800/80 px-3 py-2 text-sm text-white" value={newMatch.order} onChange={(e) => setNewMatch((p) => ({ ...p, order: Number(e.target.value) }))} placeholder="Order" />
              </div>
              <button
                onClick={() => updateFixture({ ...newMatch, teamAScore: newMatch.teamAScore === "" ? null : Number(newMatch.teamAScore), teamBScore: newMatch.teamBScore === "" ? null : Number(newMatch.teamBScore), matchId: undefined })}
                className="mt-3 inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-5 py-2.5 text-sm font-bold text-emerald-300 transition hover:bg-emerald-500/25"
              >
                <Plus className="h-4 w-4" /> Save Fixture
              </button>
            </div>

            {/* Challenge Assignment & Match Controls */}
            <MatchChallengeEditor
              fixtures={fixtures}
              challenges={challenges ?? []}
              onRefresh={() => router.refresh()}
            />
          </div>
        )}
      </div>
    </div>
  );
}
