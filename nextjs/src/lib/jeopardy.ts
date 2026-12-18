// Jeopardy party game: pure game logic shared by the API routes and the pages.
// No sockets: every screen polls GET /api/jeopardy/[code]. State changes only via
// `applyHostAction` (host) and `resolveBuzzes` (whoever polls after the buzz window).

import { PICKED_BOARD } from "./jeopardy-board.ts";

export type Clue = {
  value: number;
  question: string;
  answer: string;
  /** 2 = Double Jeopardy, 3 = Triple, 4 = Quadruple. Applies to both a right and a wrong answer. */
  multiplier?: number;
};
export type Category = { name: string; clues: Clue[] };
export type Team = { id: string; name: string; score: number };
export type Buzz = { playerId: string; reactionMs: number; receivedAt: number };

export type Phase =
  | "setup" // host is naming teams; phones can already join
  | "board" // choosing a clue
  | "open" // clue on screen, buzzers live
  | "judging" // someone buzzed first, host marks right/wrong
  | "answer"; // answer revealed, back to board next

export type GameState = {
  phase: Phase;
  teams: Team[];
  board: Category[];
  used: string[]; // "cat-clue" keys
  current: { cat: number; clue: number } | null;
  /** Increments every time buzzers open; phones tag buzzes with it so stale taps are ignored. */
  round: number;
  /** Teams that already answered this clue wrong. */
  lockedTeams: string[];
  winner: { playerId: string; teamId: string; name: string; reactionMs: number } | null;
  /** Latest correct answer. Screens play the podium flash when `seq` changes. */
  lastScore?: ScoreEvent;
  /** Host toggle: keep the question off the TV (the host reads it aloud). Sticks across clues. */
  hideQuestion?: boolean;
};

export type ScoreEvent = { seq: number; teamId: string; playerId: string | null; from: number; to: number };

/** Collect buzzes for this long after the first one arrives, then pick the fastest reaction. */
export const BUZZ_WINDOW_MS = 800;
export const POLL_MS = 400;

const MULTIPLIER_NAMES: Record<number, string> = { 2: "DOUBLE", 3: "TRIPLE", 4: "QUADRUPLE" };
export const multiplierName = (m?: number) => (m && MULTIPLIER_NAMES[m] ? `${MULTIPLIER_NAMES[m]} JEOPARDY!` : null);

// The six picked categories, generated from the question picker.
export const DEFAULT_BOARD: Category[] = PICKED_BOARD;

/**
 * The double, triple and quadruple Jeopardy clues. They aren't part of any category's
 * five: placeSpecials drops each onto a random square, replacing the clue there.
 */
export const SPECIALS: (Omit<Clue, "value"> & { multiplier: number })[] = [
  { multiplier: 2, question: "According to the NORAD Santa Tracker, how tall is Santa?", answer: "57 (inches)" },
  {
    multiplier: 3,
    question:
      "How many calories are in five homemade chocolate chip cookies, each 2¼ inches in diameter, and one 16-ounce glass of whole milk?",
    // USDA: 2¼" cookie made with butter = 78 cal (×5 = 390); whole milk 149 cal/cup (16 oz = 298).
    answer: "688 (5 × 78 + 298)",
  },
  {
    multiplier: 4,
    question: "How much money was spent producing the live-action How the Grinch Stole Christmas (2000)?",
    answer: "$123 million",
  },
];

export const DEFAULT_TEAMS: Team[] = [
  { id: "t1", name: "Team 1", score: 0 },
  { id: "t2", name: "Team 2", score: 0 },
  { id: "t3", name: "Team 3", score: 0 },
];

/**
 * Put the 2x, 3x and 4x clues on three random squares, like Daily Doubles on the show:
 * never two in one column and never on the top ($100) row. Each special clue replaces
 * the regular clue on its square and keeps that square's value. Returns a new board.
 */
export function placeSpecials(board: Category[], rand: () => number = Math.random): Category[] {
  const pick = <T,>(xs: T[]) => xs.splice(Math.floor(rand() * xs.length), 1)[0];
  const cols = board.map((_, i) => i).filter((i) => board[i].clues.length > 1);
  const out = board.map((c) => ({ ...c, clues: c.clues.map(({ value, question, answer }): Clue => ({ value, question, answer })) }));
  for (const special of SPECIALS) {
    if (!cols.length) break;
    const col = pick(cols);
    const row = 1 + Math.floor(rand() * (out[col].clues.length - 1));
    out[col].clues[row] = { ...special, value: out[col].clues[row].value };
  }
  return out;
}

export const newGameState = (): GameState => ({
  phase: "setup",
  teams: DEFAULT_TEAMS.map((t) => ({ ...t })),
  board: placeSpecials(DEFAULT_BOARD),
  used: [],
  current: null,
  round: 0,
  lockedTeams: [],
  winner: null,
});

export const clueKey = (cat: number, clue: number) => `${cat}-${clue}`;
export const currentClue = (s: GameState) => (s.current ? s.board[s.current.cat]?.clues[s.current.clue] ?? null : null);
const points = (c: Clue) => c.value * (c.multiplier ?? 1);
/** What the clue on screen is worth (value × multiplier), or null on the board. */
export const currentPoints = (s: GameState) => {
  const c = currentClue(s);
  return c ? points(c) : null;
};

export type HostAction =
  | { type: "setTeams"; names: string[] }
  | { type: "start" }
  | { type: "pick"; cat: number; clue: number }
  | { type: "judge"; correct: boolean }
  /** Host says who got the current clue right, buzzer or not. `playerId` null = the team as a whole. */
  | { type: "award"; teamId: string; playerId: string | null }
  | { type: "reveal" }
  | { type: "setHideQuestion"; hidden: boolean }
  | { type: "backToBoard" }
  | { type: "adjustScore"; teamId: string; delta: number };

/** Returns the next state, or an error string. Never mutates `s`. */
export function applyHostAction(s: GameState, a: HostAction): GameState | string {
  switch (a.type) {
    case "setTeams": {
      const names = a.names.map((n) => n.trim()).filter(Boolean);
      if (names.length < 1) return "need at least one team";
      // Keep ids stable by position so joined players stay on their team.
      return { ...s, teams: names.map((name, i) => ({ id: `t${i + 1}`, name, score: s.teams[i]?.score ?? 0 })) };
    }
    case "start":
      return { ...s, phase: "board" };
    case "pick": {
      if (s.phase !== "board") return "can only pick from the board";
      if (!s.board[a.cat]?.clues[a.clue]) return "no such clue";
      if (s.used.includes(clueKey(a.cat, a.clue))) return "clue already used";
      // Buzzers go live the moment the clue is up.
      return { ...s, phase: "open", round: s.round + 1, current: { cat: a.cat, clue: a.clue }, lockedTeams: [], winner: null };
    }
    case "judge": {
      const clue = currentClue(s);
      if (s.phase !== "judging" || !s.winner || !clue) return "nobody to judge";
      if (a.correct) return awardClue(s, s.winner.teamId, s.winner.playerId);
      const teams = s.teams.map((t) => (t.id === s.winner!.teamId ? { ...t, score: t.score - points(clue) } : t));
      // Wrong: lock that team out and reopen buzzers for everyone else (new round), or
      // reveal the answer if no team is left to try.
      const lockedTeams = [...s.lockedTeams, s.winner.teamId];
      const next = { ...s, teams, lockedTeams, winner: null };
      if (teams.every((t) => lockedTeams.includes(t.id))) return finishClue(next);
      return { ...next, phase: "open", round: s.round + 1 };
    }
    case "award":
      if (!currentClue(s) || s.phase === "board" || s.phase === "answer") return "no clue up to award";
      if (!s.teams.some((t) => t.id === a.teamId)) return "no such team";
      return awardClue(s, a.teamId, a.playerId);
    case "reveal":
      if (!s.current) return "no clue up";
      return finishClue(s);
    case "setHideQuestion":
      return { ...s, hideQuestion: a.hidden };
    case "backToBoard":
      return { ...s, phase: "board", current: null, winner: null, lockedTeams: [] };
    case "adjustScore":
      return { ...s, teams: s.teams.map((t) => (t.id === a.teamId ? { ...t, score: t.score + a.delta } : t)) };
  }
}

function awardClue(s: GameState, teamId: string, playerId: string | null): GameState {
  const from = s.teams.find((t) => t.id === teamId)!.score;
  const to = from + points(currentClue(s)!);
  return finishClue({
    ...s,
    teams: s.teams.map((t) => (t.id === teamId ? { ...t, score: to } : t)),
    lastScore: { seq: (s.lastScore?.seq ?? 0) + 1, teamId, playerId, from, to },
  });
}

function finishClue(s: GameState): GameState {
  const key = clueKey(s.current!.cat, s.current!.clue);
  return { ...s, phase: "answer", used: s.used.includes(key) ? s.used : [...s.used, key] };
}

/**
 * Fairness without sockets: each phone measures its own reaction time from the moment *it*
 * saw the buzzers open (so polling lag isn't held against anyone) and sends that with the tap.
 * Once the window after the first buzz has passed, the smallest reaction time wins.
 * Returns null while still waiting.
 */
export function resolveBuzzes(
  s: GameState,
  buzzes: Buzz[],
  players: { id: string; name: string; teamId: string }[],
  now: number,
): GameState | null {
  if (s.phase !== "open") return null;
  const byId = new Map(players.map((p) => [p.id, p]));
  const eligible = buzzes.filter((b) => {
    const p = byId.get(b.playerId);
    return p && !s.lockedTeams.includes(p.teamId);
  });
  if (!eligible.length) return null;
  const first = Math.min(...eligible.map((b) => b.receivedAt));
  if (now - first < BUZZ_WINDOW_MS) return null;
  const best = eligible.reduce((a, b) => (b.reactionMs < a.reactionMs ? b : a));
  const p = byId.get(best.playerId)!;
  return { ...s, phase: "judging", winner: { playerId: p.id, teamId: p.teamId, name: p.name, reactionMs: best.reactionMs } };
}

/**
 * What non-host screens see: answers stripped until revealed, and the question pulled the
 * moment anyone buzzes (`buzzed`), so it's gone while that player answers, or whenever the
 * host has hidden it.
 */
export function publicState(s: GameState, buzzed = false): GameState {
  const reveal = s.phase === "answer";
  const hideQ = s.hideQuestion || buzzed || s.phase === "judging";
  return {
    ...s,
    board: s.board.map((c, ci) => ({
      name: c.name,
      clues: c.clues.map((clue, qi) => {
        const isCurrent = s.current?.cat === ci && s.current?.clue === qi;
        const showQ = isCurrent && s.phase !== "board" && !hideQ;
        return {
          value: clue.value,
          multiplier: isCurrent ? clue.multiplier : undefined, // don't leak where the specials are
          question: showQ ? clue.question : "",
          answer: isCurrent && reveal ? clue.answer : "",
        };
      }),
    })),
  };
}
