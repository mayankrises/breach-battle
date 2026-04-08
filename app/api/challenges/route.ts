import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const challenges = await prisma.challenge.findMany({
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json(challenges);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { title, description, category, difficulty, points, flag, round } = body;

  if (!title?.trim() || !description?.trim() || !flag?.trim()) {
    return NextResponse.json({ error: "Title, description, and flag are required." }, { status: 400 });
  }

  const challenge = await prisma.challenge.create({
    data: {
      title: title.trim(),
      description: description.trim(),
      category: category?.trim() || "Misc",
      difficulty: difficulty?.trim() || "Medium",
      points: Number(points) || 100,
      flag: flag.trim(),
      fileUrls: [],
      round: round != null && round !== "" ? Number(round) : null,
    },
  });

  return NextResponse.json(challenge, { status: 201 });
}
