import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const challenge = await prisma.challenge.findUnique({ where: { id: params.id } });
  if (!challenge) return NextResponse.json({ error: "Challenge not found" }, { status: 404 });

  const formData = await req.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);

  const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const uploadDir = path.join(process.cwd(), "public", "challenge-files", params.id);
  await mkdir(uploadDir, { recursive: true });

  const filePath = path.join(uploadDir, sanitizedName);
  await writeFile(filePath, buffer);

  const fileUrl = `/challenge-files/${params.id}/${sanitizedName}`;

  const updated = await prisma.challenge.update({
    where: { id: params.id },
    data: { fileUrls: { push: fileUrl } },
  });

  return NextResponse.json({ fileUrl, challenge: updated });
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { fileUrl } = body;

  const challenge = await prisma.challenge.findUnique({ where: { id: params.id } });
  if (!challenge) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const updated = await prisma.challenge.update({
    where: { id: params.id },
    data: { fileUrls: challenge.fileUrls.filter((u) => u !== fileUrl) },
  });

  return NextResponse.json(updated);
}
