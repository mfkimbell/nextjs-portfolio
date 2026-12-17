import { prisma } from "@/lib/prisma";

/** A player's drawn name as a PNG. Player ids are never reused, so it caches forever. */
export async function GET(_req: Request, { params }: { params: Promise<{ code: string; playerId: string }> }) {
  const { code, playerId } = await params;
  const p = await prisma.jeopardyPlayer.findFirst({ where: { id: playerId, code: code.toUpperCase() }, select: { signature: true } });
  if (!p?.signature) return new Response("not found", { status: 404 });
  return new Response(Buffer.from(p.signature.split(",")[1], "base64"), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
