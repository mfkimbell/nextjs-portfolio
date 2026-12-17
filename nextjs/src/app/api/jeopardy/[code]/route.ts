import { NextRequest, NextResponse } from "next/server";
import { publicState } from "@/lib/jeopardy";
import { loadAndResolve } from "../store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const loaded = await loadAndResolve((await params).code);
  if (!loaded) return NextResponse.json({ error: "no such game" }, { status: 404 });
  const { game, players, buzzed } = loaded;
  const isHost = req.nextUrl.searchParams.get("key") === game.hostKey;
  return NextResponse.json({
    code: game.code,
    version: game.version,
    buzzed,
    state: isHost ? game.state : publicState(game.state, buzzed),
    players,
  });
}
