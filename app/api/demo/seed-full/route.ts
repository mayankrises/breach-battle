import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { regenerateFixturesFromTeams } from "@/lib/fixtures";

// ── 10 realistic CTF challenges ──────────────────────────────────────────────
const SAMPLE_CHALLENGES = [
  {
    title: "Cookie Monster",
    description:
      "The login page looks simple, but something smells wrong with how it validates sessions.\n\nNavigate to the challenge URL and inspect the cookies set after visiting `/login`. One of them contains a base64-encoded JSON object. Decode it, flip the `admin` field to `true`, re-encode it, and set it back. Then visit `/flag`.",
    category: "Web",
    difficulty: "Easy",
    points: 100,
    flag: "CTF{c00k13_m0nst3r_str1k3s_ag41n}",
  },
  {
    title: "RSA Warm-up",
    description:
      "We intercepted a short encrypted message. The public key has a suspiciously small modulus — small enough to factor by hand (or with a simple script).\n\nGiven:\n```\nn = 3233\ne = 17\nc = 2790\n```\nFactor `n` to find `p` and `q`, compute `d`, and decrypt `c` to get the plaintext ASCII value. Wrap it in the flag format.",
    category: "Crypto",
    difficulty: "Easy",
    points: 100,
    flag: "CTF{rsa_sm4ll_n_1s_n0_s3cr3t}",
  },
  {
    title: "Hidden in Plain Sight",
    description:
      "Someone hid a flag inside an innocent-looking PNG. The image is attached.\n\nRun `strings` on it, or check the metadata with `exiftool`. The flag is buried in the EXIF `Comment` field.",
    category: "Forensics",
    difficulty: "Easy",
    points: 100,
    flag: "CTF{3x1f_d4t4_n3v3r_l13s}",
  },
  {
    title: "SQL Injection 101",
    description:
      "The search endpoint passes user input directly into a SQL query:\n\n```\nSELECT * FROM products WHERE name = '<input>';\n```\n\nThere is a hidden `secrets` table with a `flag` column. Use a UNION-based injection to extract the flag.\n\nEndpoint: `GET /search?q=`",
    category: "Web",
    difficulty: "Medium",
    points: 200,
    flag: "CTF{un10n_s3l3ct_null_null_flag}",
  },
  {
    title: "Vigenère Revival",
    description:
      "The ciphertext below was encrypted with a Vigenère cipher. We know the key is a common English word of length 5.\n\nCiphertext:\n```\nLXFOP VEFSF HPJZR LGSTF HPLJ\n```\n\nBrute-force or use frequency analysis to recover the key and decrypt the message. The plaintext is the flag (lowercase, underscores for spaces).",
    category: "Crypto",
    difficulty: "Medium",
    points: 200,
    flag: "CTF{vigen3r3_k3y_is_lemon}",
  },
  {
    title: "Memory Dump Mayhem",
    description:
      "A suspicious process was running on a compromised machine. We captured a memory dump (attached: `dump.raw`).\n\nUse Volatility to list processes:\n```\nvolatility -f dump.raw --profile=Win7SP1x64 pslist\n```\nFind the rogue process named `evil.exe` and dump its memory. Search the dump for the flag pattern `CTF{...}`.",
    category: "Forensics",
    difficulty: "Medium",
    points: 200,
    flag: "CTF{v0l4t1l1ty_unl0cks_s3cr3ts}",
  },
  {
    title: "Buffer Overflow Baby",
    description:
      "A 32-bit ELF binary (attached: `vuln`) reads input with `gets()` into a 64-byte buffer. There is a function `win()` at address `0x08048456` that prints the flag.\n\nOverflow the buffer (64 bytes + 4-byte saved EBP) to redirect execution to `win()`.\n\n```\npython3 -c \"print('A'*68 + '\\x56\\x84\\x04\\x08')\" | ./vuln\n```",
    category: "Pwn",
    difficulty: "Hard",
    points: 300,
    flag: "CTF{buff3r_0v3rfl0w_pwn3d}",
  },
  {
    title: "Reverse the Binary",
    description:
      "The attached binary `crackme` accepts a password and prints 'Correct!' or 'Wrong!'.\n\nOpen it in Ghidra or `strings crackme` to find the hardcoded comparison. The password itself is the flag.",
    category: "Rev",
    difficulty: "Medium",
    points: 200,
    flag: "CTF{gh1dr4_m4k3s_r3v_345y}",
  },
  {
    title: "OSINT: Find the Dev",
    description:
      "A developer accidentally pushed credentials to a public GitHub repository before deleting the commit. The repo is `github.com/breach-battle-demo/leaked-configs`.\n\nCheck the commit history (`git log`) and find the deleted commit that contains a `.env` file. The `SECRET_KEY` value in that file is the flag.",
    category: "OSINT",
    difficulty: "Medium",
    points: 150,
    flag: "CTF{g1t_h1st0ry_n3v3r_f0rg3ts}",
  },
  {
    title: "XSS Reflector",
    description:
      "The search bar on the target site reflects user input unsanitized into the page HTML:\n\n```html\n<p>Results for: <input_here></p>\n```\n\nCraft a payload that triggers `alert(document.cookie)`. When you successfully execute the XSS, the flag will appear in an alert box on the challenge page.\n\nHint: `<script>` tags are filtered, but event handlers are not.",
    category: "Web",
    difficulty: "Hard",
    points: 300,
    flag: "CTF{xss_r3fl3ct3d_c00k13_st0l3n}",
  },
];

// ── 15 test users across 5 teams ─────────────────────────────────────────────
const DEMO_TEAMS = [
  {
    name: "Ghost Protocol",
    joinCode: "GH0ST1",
    users: [
      { email: "ghost1@iiitl.ac.in", name: "Aryan Shah" },
      { email: "ghost2@iiitl.ac.in", name: "Priya Nair" },
      { email: "ghost3@iiitl.ac.in", name: "Rohan Mehta" },
    ],
  },
  {
    name: "Zero Day Squad",
    joinCode: "ZR0D4Y",
    users: [
      { email: "zero1@iiitl.ac.in", name: "Kavya Reddy" },
      { email: "zero2@iiitl.ac.in", name: "Siddharth Rao" },
      { email: "zero3@iiitl.ac.in", name: "Tanvi Gupta" },
    ],
  },
  {
    name: "Null Pointer",
    joinCode: "NULLP7",
    users: [
      { email: "null1@iiitl.ac.in", name: "Vikram Joshi" },
      { email: "null2@iiitl.ac.in", name: "Sneha Iyer" },
      { email: "null3@iiitl.ac.in", name: "Aditya Kumar" },
    ],
  },
  {
    name: "Root Access",
    joinCode: "R00TAX",
    users: [
      { email: "root1@iiitl.ac.in", name: "Ishaan Verma" },
      { email: "root2@iiitl.ac.in", name: "Pooja Singh" },
      { email: "root3@iiitl.ac.in", name: "Rahul Das" },
    ],
  },
  {
    name: "Byte Bandits",
    joinCode: "BYTEBD",
    users: [
      { email: "byte1@iiitl.ac.in", name: "Ananya Mishra" },
      { email: "byte2@iiitl.ac.in", name: "Karan Sharma" },
      { email: "byte3@iiitl.ac.in", name: "Divya Patel" },
    ],
  },
];

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // ── 1. Seed challenges ───────────────────────────────────────────────────
  const createdChallenges = [];
  for (const c of SAMPLE_CHALLENGES) {
    const existing = await prisma.challenge.findFirst({ where: { title: c.title } });
    if (existing) {
      createdChallenges.push(existing);
    } else {
      const created = await prisma.challenge.create({
        data: { ...c, fileUrls: [] },
      });
      createdChallenges.push(created);
    }
  }

  // ── 2. Seed teams + users ────────────────────────────────────────────────
  const createdTeams = [];
  for (const teamDef of DEMO_TEAMS) {
    const team = await prisma.team.upsert({
      where: { name: teamDef.name },
      update: { joinCode: teamDef.joinCode },
      create: { name: teamDef.name, joinCode: teamDef.joinCode },
    });
    createdTeams.push({ ...team, users: teamDef.users });

    for (const u of teamDef.users) {
      await prisma.user.upsert({
        where: { email: u.email },
        update: { name: u.name, teamId: team.id },
        create: { email: u.email, name: u.name, teamId: team.id },
      });
      await prisma.testLoginUser.upsert({
        where: { email: u.email },
        update: { name: u.name },
        create: { email: u.email, name: u.name },
      });
    }
  }

  // ── 3. Generate full bracket from the 5 seeded teams ────────────────────
  const bracketInfo = await regenerateFixturesFromTeams();

  // ── 4. Assign 2 challenges to every Round 1 match that has both teams ───
  const pick1 = createdChallenges.find((c) => c.title === "Cookie Monster")!;
  const pick2 = createdChallenges.find((c) => c.title === "RSA Warm-up")!;

  const round1Matches = await prisma.matchup.findMany({
    where: { round: 1, NOT: { teamAId: null }, teamBId: { not: null } },
  });

  for (const match of round1Matches) {
    await prisma.matchChallenge.deleteMany({ where: { matchupId: match.id } });
    await prisma.matchChallenge.createMany({
      data: [
        { matchupId: match.id, challengeId: pick1.id, orderNum: 1 },
        { matchupId: match.id, challengeId: pick2.id, orderNum: 2 },
      ],
    });
  }

  return NextResponse.json({
    success: true,
    challengesSeeded: createdChallenges.length,
    teamsSeeded: createdTeams.length,
    usersSeeded: DEMO_TEAMS.flatMap((t) => t.users).length,
    bracketRounds: bracketInfo.rounds,
    bracketMatches: bracketInfo.matches,
    round1MatchesWithChallenges: round1Matches.length,
    loginHint: "Log in as ghost1-3, zero1-3, null1-3, root1-3, or byte1-3 @iiitl.ac.in to test.",
  });
}
