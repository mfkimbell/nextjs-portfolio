import { NextRequest, NextResponse } from "next/server";
import { applyHostAction, type HostAction } from "@/lib/jeopardy";
import { loadAndResolve, saveGame } from "../../store";

export async function POST(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code;
  const { key, action } = (await req.json()) as { key: string; action: HostAction };
  // Retry on version conflicts (a phone poll may have just settled a buzz).
  for (let attempt = 0; attempt < 4; attempt++) {
    const loaded = await loadAndResolve(code);
    if (!loaded) return NextResponse.json({ error: "no such game" }, { status: 404 });
    const { game } = loaded;
    if (key !== game.hostKey) return NextResponse.json({ error: "not the host" }, { status: 403 });
    const next = applyHostAction(game.state, action);
    if (typeof next === "string") return NextResponse.json({ error: next }, { status: 409 });
    if (await saveGame(game.code, game.version, next)) return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "busy, try again" }, { status: 503 });
}
