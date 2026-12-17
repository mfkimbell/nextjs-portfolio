import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { loadGame } from "../../store";

export async function POST(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const game = await loadGame((await params).code);
  if (!game) return NextResponse.json({ error: "no such game" }, { status: 404 });
  const { playerId, round, reactionMs } = await req.json();
  // A tap meant for an earlier round, or after the buzz was already settled, doesn't count.
  if (game.state.phase !== "open" || round !== game.state.round) return NextResponse.json({ accepted: false });
  const ms = Math.round(Number(reactionMs));
  if (!Number.isFinite(ms) || ms < 0 || ms > 60_000) return NextResponse.json({ error: "bad reaction time" }, { status: 400 });
  const player = await prisma.jeopardyPlayer.findFirst({ where: { id: String(playerId), code: game.code } });
  if (!player) return NextResponse.json({ error: "not in this game" }, { status: 403 });
  // A team that already answered this clue wrong sits out (the phone hides the button too).
  if (game.state.lockedTeams.includes(player.teamId)) return NextResponse.json({ accepted: false });
  await prisma.jeopardyBuzz
    // createdAt from this server's clock, the same clock the buzz window is checked against
    // (the database's own clock can drift from it).
    .create({ data: { code: game.code, round, playerId: player.id, reactionMs: ms, createdAt: new Date() } })
    .catch(() => {}); // unique(code, round, playerId): first tap per round wins
  return NextResponse.json({ accepted: true });
}
