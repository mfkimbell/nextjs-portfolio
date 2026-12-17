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
const shadow = { textShadow: "3px 3px 0 #000" };

export function Board({ state, onPick }: { state: GameState; onPick?: (cat: number, clue: number) => void }) {
  const rows = Math.max(...state.board.map((c) => c.clues.length));
  return (
    <div className="grid gap-1.5 w-full" style={{ gridTemplateColumns: `repeat(${state.board.length}, minmax(0, 1fr))` }}>
      {state.board.map((c, ci) => (
        <div key={ci} className="bg-[#060CE9] text-white font-bold uppercase text-center flex items-center justify-center p-2 min-h-[4.5rem] text-sm sm:text-base lg:text-xl leading-tight">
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
              className="bg-[#060CE9] text-[#FFCC00] font-black text-2xl sm:text-3xl lg:text-5xl min-h-[4.5rem] lg:min-h-[6.5rem] enabled:hover:bg-[#2a30ff] enabled:cursor-pointer disabled:cursor-default"
              style={shadow}
            >
              {used ? "" : `$${clue.value}`}
            </button>
          );
        }),
      )}
    </div>
  );
}

export function ClueCard({ state, showAnswer }: { state: GameState; showAnswer?: boolean }) {
  const clue = state.current ? state.board[state.current.cat]?.clues[state.current.clue] : null;
  if (!clue) return null;
  const special = multiplierName(clue.multiplier);
  return (
    <div className="bg-[#060CE9] text-white w-full flex-1 flex flex-col items-center justify-center text-center p-8 gap-6 min-h-[50vh]">
      <div className="text-[#FFCC00] font-bold text-xl lg:text-2xl uppercase">
        {state.board[state.current!.cat].name} · ${clue.value}
        {clue.multiplier ? ` × ${clue.multiplier}` : ""}
      </div>
      {special && (
        <div className="text-[#FFCC00] font-black text-4xl lg:text-7xl animate-pulse" style={shadow}>
          {special}
        </div>
      )}
      <div className="font-bold uppercase text-3xl lg:text-6xl leading-tight max-w-5xl" style={shadow}>
        {clue.question}
      </div>
      {(showAnswer || state.phase === "answer") && clue.answer && (
        <div className="text-[#FFCC00] font-bold text-2xl lg:text-4xl">{clue.answer}</div>
      )}
    </div>
  );
}

export function Scores({
  state,
  players,
  onAdjust,
}: {
  state: GameState;
  players: Snapshot["players"];
  onAdjust?: (teamId: string, delta: number) => void;
}) {
  return (
    <div className="flex flex-wrap gap-3 justify-center w-full">
      {state.teams.map((t) => {
        const members = players.filter((p) => p.teamId === t.id).map((p) => p.name);
        const buzzed = state.winner?.teamId === t.id;
        const locked = state.lockedTeams.includes(t.id) && state.phase !== "board";
        return (
          <div
            key={t.id}
            className={`bg-[#060CE9] text-white px-5 py-3 min-w-40 text-center border-4 ${buzzed ? "border-[#FFCC00]" : "border-transparent"} ${locked ? "opacity-50" : ""}`}
          >
            <div className="font-bold uppercase">{t.name}</div>
            <div className={`font-black text-3xl ${t.score < 0 ? "text-red-400" : ""}`}>{money(t.score)}</div>
            <div className="text-xs text-white/70 max-w-48 truncate">{members.join(", ") || "no players yet"}</div>
            {onAdjust && (
              <div className="flex gap-2 justify-center mt-1">
                <button className="px-2 bg-white/15 hover:bg-white/30" onClick={() => onAdjust(t.id, -100)}>
                  −100
                </button>
                <button className="px-2 bg-white/15 hover:bg-white/30" onClick={() => onAdjust(t.id, 100)}>
                  +100
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
