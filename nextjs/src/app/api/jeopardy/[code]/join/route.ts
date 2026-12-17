import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { loadGame } from "../../store";

export async function POST(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const game = await loadGame((await params).code);
  if (!game) return NextResponse.json({ error: "no such game" }, { status: 404 });
  const { name, teamId, signature } = await req.json();
  const clean = String(name ?? "").trim().slice(0, 20);
  if (!clean) return NextResponse.json({ error: "name required" }, { status: 400 });
  if (!game.state.teams.some((t) => t.id === teamId)) return NextResponse.json({ error: "pick a team" }, { status: 400 });
  const sig = typeof signature === "string" && signature.startsWith("data:image/png;base64,") ? signature : null;
  if (!sig) return NextResponse.json({ error: "draw your name" }, { status: 400 });
  if (sig.length > 300_000) return NextResponse.json({ error: "drawing too large" }, { status: 413 });
  const player = await prisma.jeopardyPlayer.create({ data: { code: game.code, name: clean, teamId, signature: sig } });
  return NextResponse.json({ playerId: player.id });
}
