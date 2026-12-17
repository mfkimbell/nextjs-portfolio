import { prisma } from "@/lib/prisma";
import { newGameState, resolveBuzzes, type GameState } from "@/lib/jeopardy";
import type { Prisma } from "@prisma/client";

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // no I/O, easy to read off a TV

export async function createGame() {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join("");
    const hostKey = crypto.randomUUID();
    try {
      await prisma.jeopardyGame.create({ data: { code, hostKey, state: newGameState() as unknown as Prisma.InputJsonValue } });
      return { code, hostKey };
    } catch {
      // code collision, try another
    }
  }
  throw new Error("could not allocate a game code");
}

export const normCode = (code: string) => code.trim().toUpperCase();

export async function loadGame(code: string) {
  const row = await prisma.jeopardyGame.findUnique({ where: { code: normCode(code) } });
  return row && { ...row, state: row.state as unknown as GameState };
}

/** Optimistic write: succeeds only if nobody else wrote since `version` was read. */
export async function saveGame(code: string, version: number, state: GameState) {
  const { count } = await prisma.jeopardyGame.updateMany({
    where: { code, version },
    data: { state: state as unknown as Prisma.InputJsonValue, version: version + 1 },
  });
  return count === 1;
}

export const listPlayers = (code: string) =>
  prisma.jeopardyPlayer.findMany({ where: { code }, select: { id: true, name: true, teamId: true }, orderBy: { createdAt: "asc" } });

/** Load the game and, if the buzz window has closed, settle who buzzed first. */
export async function loadAndResolve(code: string) {
  const game = await loadGame(code);
  if (!game) return null;
  const players = await listPlayers(game.code);
  if (game.state.phase !== "open") return { game, players, buzzed: false };
  const rows = await prisma.jeopardyBuzz.findMany({ where: { code: game.code, round: game.state.round } });
  const buzzes = rows.map((r) => ({ playerId: r.playerId, reactionMs: r.reactionMs, receivedAt: r.createdAt.getTime() }));
  // Only buzzes that can win count (a locked-out team's tap must not hide the question).
  const teamOf = new Map(players.map((p) => [p.id, p.teamId]));
  const buzzed = rows.some((r) => !game.state.lockedTeams.includes(teamOf.get(r.playerId) ?? ""));
  const next = resolveBuzzes(game.state, buzzes, players, Date.now());
  if (!next) return { game, players, buzzed };
  // If another poller resolved it first, our write is a no-op; reread either way.
  await saveGame(game.code, game.version, next);
  return { game: (await loadGame(game.code))!, players, buzzed: true };
}
