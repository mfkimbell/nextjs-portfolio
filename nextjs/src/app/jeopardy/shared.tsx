"use client";
import { useEffect, useRef, useState } from "react";
import { clueKey, multiplierName, POLL_MS, type GameState } from "@/lib/jeopardy";

export type Snapshot = {
  code: string;
  version: number;
  /** Someone has buzzed this round but the window hasn't settled yet. */
  buzzed: boolean;
  state: GameState;
  players: { id: string; name: string; teamId: string }[];
};

export const hostKeyFor = (code: string) => localStorage.getItem(`jeopardy-host-${code}`);
export const playerIdFor = (code: string) => localStorage.getItem(`jeopardy-player-${code}`);

/** Polls the game every POLL_MS. `onSnapshot` sees every poll result the moment it lands. */
export function useGame(code: string, key?: string | null, onSnapshot?: (s: Snapshot) => void) {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const onSnapshotRef = useRef(onSnapshot);
  onSnapshotRef.current = onSnapshot;

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const res = await fetch(`/api/jeopardy/${code}${key ? `?key=${encodeURIComponent(key)}` : ""}`, { cache: "no-store" });
        const body = await res.json();
        if (stop) return;
        if (!res.ok) setError(body.error ?? "error");
        else {
          setError(null);
          onSnapshotRef.current?.(body);
          setSnap((prev) => (prev && prev.version === body.version && prev.buzzed === body.buzzed && prev.players.length === body.players.length ? prev : body));
        }
      } catch {
        if (!stop) setError("connection lost, retrying…");
      }
      if (!stop) timer = setTimeout(tick, POLL_MS);
    };
    tick();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [code, key]);
  return { snap, error };
}

export const money = (n: number) => `${n < 0 ? "-" : ""}$${Math.abs(n).toLocaleString()}`;

// Look of the show: deep-blue CRT cells on black gridlines, gold dollar values, white serif clues.
export const DISPLAY = "font-[family-name:var(--font-jeo-display)]";
export const SERIF = "font-[family-name:var(--font-jeo-clue)]";
export const GOLD = "text-[#E8B53D]";
export const CELL =
  "bg-[radial-gradient(ellipse_at_center,#1b28ff_0%,#060CE9_60%,#0208a6_100%)] shadow-[inset_0_0_24px_rgba(0,0,0,0.55)]";
export const hardShadow = (px: number) => ({ textShadow: `${px}px ${px}px 0 #000` });

export function Logo({ small }: { small?: boolean }) {
  return (
    <h1
      className={`${DISPLAY} font-bold uppercase italic tracking-tight text-white leading-none ${small ? "text-6xl" : "text-[clamp(4rem,12vw,11rem)]"}`}
      style={{ textShadow: "3px 3px 0 #060CE9, 6px 6px 0 #04086e, 9px 9px 0 #000" }}
    >
      Jeopardy!
    </h1>
  );
}

export function Board({ state, onPick }: { state: GameState; onPick?: (cat: number, clue: number) => void }) {
  const rows = Math.max(...state.board.map((c) => c.clues.length));
  return (
    <div
      className="grid gap-[5px] bg-black w-full flex-1 min-h-0"
      style={{
        gridTemplateColumns: `repeat(${state.board.length}, minmax(0, 1fr))`,
        gridTemplateRows: `minmax(0, 1.15fr) repeat(${rows}, minmax(0, 1fr))`,
      }}
    >
      {state.board.map((c, ci) => (
        <div
          key={ci}
          className={`${CELL} ${DISPLAY} mb-[6px] flex items-center justify-center text-center px-2 py-2 uppercase font-bold leading-[1.05] tracking-wide text-[clamp(0.8rem,1.9vw,2.2rem)]`}
          style={hardShadow(2)}
        >
          {c.name}
        </div>
      ))}
      {Array.from({ length: rows }, (_, qi) =>
        state.board.map((c, ci) => {
          const clue = c.clues[qi];
          const used = !clue || state.used.includes(clueKey(ci, qi));
          return (
            <button
              key={`${ci}-${qi}`}
              disabled={used || !onPick}
              onClick={() => onPick?.(ci, qi)}
              className={`${CELL} ${DISPLAY} ${GOLD} font-bold flex items-center justify-center text-[clamp(1.5rem,5vw,5.5rem)] leading-none enabled:cursor-pointer enabled:hover:brightness-125 disabled:cursor-default transition`}
              style={hardShadow(4)}
            >
              {used ? "" : `$${clue.value}`}
            </button>
          );
        }),
      )}
    </div>
  );
}

/** Full-screen clue text size: long clues get smaller so the card never overflows the screen. */
const clueSize = (chars: number) =>
  chars > 160
    ? "text-[clamp(1.2rem,min(2.6vw,4.6vh),3rem)]"
    : chars > 100
      ? "text-[clamp(1.4rem,min(3.2vw,5.6vh),3.6rem)]"
      : "text-[clamp(1.6rem,min(4vw,7vh),4.25rem)]";

/** The full-screen clue. `answer` shows the answer underneath (host always; everyone once revealed). */
export function ClueCard({ state, answer, compact }: { state: GameState; answer?: boolean; compact?: boolean }) {
  const clue = state.current ? state.board[state.current.cat]?.clues[state.current.clue] : null;
  if (!clue) return null;
  const special = multiplierName(clue.multiplier);
  const showAnswer = (answer || state.phase === "answer") && clue.answer;
  return (
    <div className={`${CELL} w-full flex-1 min-h-0 flex flex-col items-center justify-center text-center px-[6vw] py-8 gap-[3vh]`}>
      <div className={`${DISPLAY} ${GOLD} uppercase tracking-wider text-[clamp(1rem,1.8vw,1.8rem)]`} style={hardShadow(2)}>
        {state.board[state.current!.cat].name} — ${clue.value}
        {clue.multiplier ? ` × ${clue.multiplier}` : ""}
      </div>
      {special && (
        <div
          className={`${DISPLAY} ${GOLD} font-bold uppercase leading-none ${compact ? "text-4xl" : "text-[clamp(2.5rem,7vw,7rem)]"}`}
          style={hardShadow(5)}
        >
          {special}
        </div>
      )}
      {clue.question && (
        <div
          className={`${SERIF} uppercase leading-[1.25] max-w-[60ch] ${compact ? "text-[clamp(1.1rem,2.2vw,2rem)]" : clueSize(clue.question.length)}`}
          style={hardShadow(compact ? 2 : 4)}
        >
          {clue.question}
        </div>
      )}
      {showAnswer && (
        <div className={`${SERIF} ${GOLD} uppercase ${compact ? "text-2xl" : "text-[clamp(1.4rem,3vw,3rem)]"}`} style={hardShadow(3)}>
          {clue.answer}
        </div>
      )}
    </div>
  );
}
