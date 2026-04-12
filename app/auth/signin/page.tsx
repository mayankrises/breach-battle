"use client";

import Link from "next/link";
import { signIn } from "next-auth/react";
import { Shield, Users, Trophy, Timer, BadgeCheck } from "lucide-react";

export default function SignInPage() {
  return (
    <main className="min-h-screen bg-slate-950 px-6 py-12 text-white">
      <div className="mx-auto grid w-full max-w-6xl gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-white/10 via-white/5 to-red-500/10 p-8 shadow-2xl shadow-black/30 backdrop-blur">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(248,113,113,0.22),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(59,130,246,0.12),transparent_40%)]" />
          <div className="relative">
            <div className="inline-flex items-center gap-2 rounded-full border border-red-300/40 bg-red-500/15 px-4 py-2 text-sm font-bold uppercase tracking-[0.25em] text-red-100 shadow-sm shadow-red-950/20">
              <Shield className="h-4 w-4" /> Event
            </div>

            <h1 className="mt-6 text-5xl font-black tracking-tight text-white sm:text-6xl">
              Breach Battle
            </h1>

            <p className="mt-3 max-w-2xl text-xl font-semibold text-red-100 sm:text-2xl">
              Bracket-style cybersecurity elimination showdown
            </p>

            <p className="mt-4 max-w-2xl text-base leading-7 text-slate-200 sm:text-lg">
              Teams face identical challenges in direct head-to-head rounds. Solve faster,
              eliminate your opponent, and advance through increasingly harder rounds until one
              team remains champion.
            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-black/25 p-4 shadow-lg shadow-black/10">
                <Users className="h-5 w-5 text-cyan-300" />
                <p className="mt-3 text-sm font-medium text-slate-200">Teams of up to 3 participants</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/25 p-4 shadow-lg shadow-black/10">
                <Timer className="h-5 w-5 text-amber-300" />
                <p className="mt-3 text-sm font-medium text-slate-200">Time-bound challenge rounds</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/25 p-4 shadow-lg shadow-black/10">
                <Trophy className="h-5 w-5 text-yellow-300" />
                <p className="mt-3 text-sm font-medium text-slate-200">Knockout bracket to final champion</p>
              </div>
            </div>

            <div className="mt-8 rounded-2xl border border-indigo-300/20 bg-slate-950/45 p-5 shadow-lg shadow-black/10">
              <h3 className="text-sm font-bold uppercase tracking-[0.22em] text-indigo-200">Rules Snapshot</h3>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-indigo-100">
                <li>• Only institute accounts are allowed for OAuth login.</li>
                <li>• One participant can belong to only one team.</li>
                <li>• Fixtures are generated from current teams with minimum byes.</li>
                <li>• Team identities in fixtures unlock after countdown completion.</li>
              </ul>
              <Link href="/rules" className="mt-4 inline-block text-sm font-semibold text-indigo-200 underline underline-offset-4 transition hover:text-white">
                Read full rules and format
              </Link>
            </div>
          </div>
        </section>

        <section className="flex h-full flex-col justify-center rounded-3xl border border-white/10 bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 p-10 text-center shadow-2xl shadow-black/35">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-400/20 bg-emerald-500/10 shadow-lg shadow-emerald-950/20">
            <BadgeCheck className="h-7 w-7 text-emerald-300" />
          </div>

          <h2 className="mt-5 text-3xl font-black tracking-tight text-white">Sign in</h2>
          <p className="mt-3 text-sm leading-6 text-slate-400">
            Use your @iiitl.ac.in Google account.
          </p>

          <button
            onClick={() => signIn("google", { callbackUrl: "/" }, { prompt: "select_account", hd: "iiitl.ac.in" })}
            className="mx-auto mt-8 flex w-full max-w-md cursor-pointer items-center justify-center gap-3 rounded-2xl bg-white px-5 py-4 font-semibold text-slate-900 shadow-lg shadow-black/20 transition hover:-translate-y-0.5 hover:bg-slate-50 active:translate-y-0"
          >
            <BadgeCheck className="h-4 w-4" /> Continue with Google
          </button>

          <div className="mx-auto mt-6 flex w-full max-w-md flex-col gap-3">
            <div className="flex items-center gap-4 py-2">
              <div className="h-px flex-1 bg-white/10"></div>
              <span className="text-xs font-bold uppercase tracking-widest text-slate-500">Development Bypass</span>
              <div className="h-px flex-1 bg-white/10"></div>
            </div>
            
            <button
              onClick={() => signIn("test-account", { email: "rajeevmanocha74@gmail.com", callbackUrl: "/" })}
              className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10 hover:shadow-lg active:scale-[0.98]"
            >
              <Users className="h-4 w-4 text-cyan-400" /> Login as Test Participant
            </button>

            <button
              onClick={() => signIn("test-admin-account", { email: "rajeevmanocha74@gmail.com", callbackUrl: "/" })}
              className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10 hover:shadow-lg active:scale-[0.98]"
            >
              <Shield className="h-4 w-4 text-emerald-400" /> Login as Test Admin
            </button>
          </div>

        </section>
      </div>
    </main>
  );
}
