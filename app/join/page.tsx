"use client";

import { useMemo, useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";

function JoinTeamContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { status } = useSession();
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState("");

  const code = useMemo(() => (searchParams.get("code") || "").trim().toUpperCase(), [searchParams]);
  const callbackUrl = `/join?code=${encodeURIComponent(code)}`;

  const handleJoin = async () => {
    if (!code) {
      setError("Join code is missing.");
      return;
    }

    setJoining(true);
    setError("");

    const res = await fetch("/api/team/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ joinCode: code }),
    });

    if (res.ok) {
      router.push("/");
      router.refresh();
      return;
    }

    const data = await res.json().catch(() => ({}));
    setError(data.error || "Could not join this team.");
    setJoining(false);
  };

  if (status === "loading") {
    return <div className="min-h-screen bg-slate-950 p-6 text-sm text-slate-300">Loading invite...</div>;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <div className="mx-auto max-w-xl p-6">
        <div className="rounded-2xl border border-cyan-500/20 bg-slate-900/70 p-6">
          <h1 className="text-xl font-black">Team Invite</h1>
          <p className="mt-1 text-sm text-slate-400">
            You were invited to join a team using code{" "}
            <span className="font-mono font-semibold text-cyan-300">{code || "—"}</span>.
          </p>

          {status !== "authenticated" ? (
            <div className="mt-4">
              <Link
                href={`/auth/signin?callbackUrl=${encodeURIComponent(callbackUrl)}`}
                className="inline-flex rounded-xl border border-cyan-500/30 bg-cyan-500/15 px-4 py-2 text-sm font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
              >
                Sign in to join
              </Link>
            </div>
          ) : (
            <div className="mt-4">
              <button
                onClick={handleJoin}
                disabled={joining || !code}
                className="rounded-xl border border-cyan-500/30 bg-cyan-500/15 px-4 py-2 text-sm font-semibold text-cyan-200 transition hover:bg-cyan-500/25 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {joining ? "Joining..." : "Join team"}
              </button>
            </div>
          )}

          {error && <p className="mt-3 text-sm text-rose-400">{error}</p>}
        </div>
      </div>
    </div>
  );
}

export default function JoinTeamPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-950 p-6 text-sm text-slate-300">Loading...</div>}>
      <JoinTeamContent />
    </Suspense>
  );
}
