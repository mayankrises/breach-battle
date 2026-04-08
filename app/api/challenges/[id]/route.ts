import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const challenge = await prisma.challenge.findUnique({ where: { id: params.id } });
  if (!challenge) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json(challenge);
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { title, description, category, difficulty, points, flag } = body;

  const challenge = await prisma.challenge.update({
    where: { id: params.id },
    data: {
      ...(title && { title: title.trim() }),
      ...(description && { description: description.trim() }),
      ...(category && { category: category.trim() }),
      ...(difficulty && { difficulty: difficulty.trim() }),
      ...(points !== undefined && { points: Number(points) }),
      ...(flag && { flag: flag.trim() }),
      ...("round" in body && { round: body.round != null && body.round !== "" ? Number(body.round) : null }),
    },
  });

  return NextResponse.json(challenge);
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await prisma.challenge.delete({ where: { id: params.id } });
  return NextResponse.json({ success: true });
}
