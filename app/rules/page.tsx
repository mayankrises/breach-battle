export default function RulesPage() {
  return (
    <main className="min-h-screen bg-slate-950 px-6 py-12 text-white">
      <div className="mx-auto w-full max-w-4xl rounded-3xl border border-white/10 bg-white/5 p-8 shadow-2xl shadow-black/30">
        <h1 className="text-3xl font-black tracking-tight">Breach Battle Rules</h1>
        <p className="mt-3 text-slate-300">
          Official format and operating rules for the tournament platform.
        </p>

        <section className="mt-8 space-y-6 text-sm text-slate-200">
          <div>
            <h2 className="text-lg font-bold text-white">1) Eligibility & Login</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>OAuth sign-in is restricted to approved organization accounts.</li>
              <li>Admin accounts are configured separately and routed to admin panel.</li>
              <li>A participant can belong to exactly one team at a time.</li>
            </ul>
          </div>

          <div>
            <h2 className="text-lg font-bold text-white">2) Team Rules</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Each team can have maximum 3 participants.</li>
              <li>Team join requires a separate join code (not the team name).</li>
              <li>Participants can rename their own team from participant view.</li>
            </ul>
          </div>

          <div>
            <h2 className="text-lg font-bold text-white">3) Bracket & Fixtures</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Fixtures are generated from currently registered teams.</li>
              <li>Round-1 receives minimum required byes; later rounds do not introduce byes.</li>
              <li>Admin can declare winners directly from bracket cards.</li>
            </ul>
          </div>

          <div>
            <h2 className="text-lg font-bold text-white">4) Visibility & Countdown</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Participant-side fixture identities remain locked until countdown ends.</li>
              <li>Admin controls countdown start and fixture progression.</li>
              <li>Participants see outcome status cards (win/lose/champion/pending).</li>
            </ul>
          </div>
        </section>
      </div>
    </main>
  );
}
