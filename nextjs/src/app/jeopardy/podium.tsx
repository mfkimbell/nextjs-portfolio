"use client";
// Contestant podiums (score display over a drawn-name panel, like the show), the signature pad
// players draw their name on, and the flash that plays when someone gets a clue right.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import type { ScoreEvent, Team } from "@/lib/jeopardy";
import { CELL, DISPLAY, GOLD, hardShadow, money, type Snapshot } from "./shared";

type Player = Snapshot["players"][number];
export const sigUrl = (code: string, playerId: string) => `/api/jeopardy/${code}/sig/${playerId}`;

/** A player's drawn name, or their typed name if there's no drawing (e.g. they joined before drawings existed). */
export function Signature({ code, player, className = "" }: { code: string; player: Player; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed)
    return <span className={`${className} flex items-center justify-center truncate font-bold text-white`}>{player.name}</span>;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny dynamic PNGs, next/image adds nothing here
    <img src={sigUrl(code, player.id)} alt={player.name} onError={() => setFailed(true)} className={`${className} object-contain`} />
  );
}

const SIG_W = 600;
const SIG_H = 200;

/** Draw-your-name pad. Calls `onChange` with a PNG data URL (null when cleared). */
export function SignaturePad({ onChange }: { onChange: (png: string | null) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);

  const point = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * SIG_W, y: ((e.clientY - r.top) / r.height) * SIG_H };
  };
  const draw = (e: React.PointerEvent) => {
    if (!last.current) return;
    const ctx = canvas.current!.getContext("2d")!;
    const p = point(e);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 9;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(p.x + 0.01, p.y);
    ctx.stroke();
    last.current = p;
  };

  return (
    <div className="w-full max-w-sm flex flex-col gap-2">
      <canvas
        ref={canvas}
        width={SIG_W}
        height={SIG_H}
        className="w-full aspect-[3/1] bg-[#04086e] shadow-[inset_0_0_20px_rgba(0,0,0,0.7)] border-4 border-black rounded touch-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          last.current = point(e);
          draw(e);
        }}
        onPointerMove={draw}
        onPointerUp={() => {
          last.current = null;
          onChange(canvas.current!.toDataURL("image/png"));
        }}
      />
      <button
        type="button"
        className="self-end text-sm underline text-white/80"
        onClick={() => {
          canvas.current!.getContext("2d")!.clearRect(0, 0, SIG_W, SIG_H);
          onChange(null);
        }}
      >
        Clear
      </button>
    </div>
  );
}

/** One podium: lit score display on top, drawn names on the front panel, team name on the wood base. */
export function Podium({
  code,
  team,
  players,
  score,
  highlight,
  dim,
  big,
}: {
  code: string;
  team: Team;
  players: Player[];
  score?: number;
  highlight?: boolean;
  dim?: boolean;
  big?: boolean;
}) {
  const value = score ?? team.score;
  return (
    <div
      className={`flex flex-col rounded-t-md overflow-hidden transition ${big ? "w-[min(85vw,30rem)]" : "w-40 lg:w-52"} ${dim ? "opacity-40" : ""} ${highlight ? "ring-4 ring-[#E8B53D] shadow-[0_0_30px_rgba(232,181,61,0.6)]" : ""}`}
    >
      <div
        className={`${CELL} ${DISPLAY} border-b-4 border-black text-center font-bold tabular-nums leading-none ${big ? "text-7xl py-5" : "text-4xl py-3"} ${value < 0 ? "text-red-400" : "text-white"}`}
        style={hardShadow(big ? 4 : 3)}
      >
        {money(value)}
      </div>
      <div className={`bg-[#04086e] shadow-[inset_0_0_20px_rgba(0,0,0,0.7)] flex items-center justify-center gap-1 px-3 ${big ? "h-40" : "h-20 lg:h-24"}`}>
        {players.length ? (
          players.slice(0, 4).map((p) => (
            <Signature key={p.id} code={code} player={p} className="h-full min-w-0 flex-1 drop-shadow-[0_0_6px_rgba(255,255,255,0.35)]" />
          ))
        ) : (
          <span className="text-white/40 text-xs">no players yet</span>
        )}
      </div>
      <div
        className={`${DISPLAY} bg-[linear-gradient(180deg,#d8b27a,#a87b45_45%,#6e4a22)] text-[#2b1a08] font-bold uppercase tracking-wider text-center truncate px-2 ${big ? "text-2xl py-3" : "text-sm py-2"}`}
      >
        {team.name}
      </div>
    </div>
  );
}

/** The row of podiums along the bottom. `step` sets the host's −/+ buttons (current clue's worth). */
export function Podiums({
  code,
  state,
  players,
  onAdjust,
  step = 100,
}: {
  code: string;
  state: Snapshot["state"];
  players: Player[];
  onAdjust?: (teamId: string, delta: number) => void;
  step?: number;
}) {
  return (
    <div className="flex flex-wrap gap-5 justify-center items-end w-full">
      {state.teams.map((t) => (
        <div key={t.id} className="flex flex-col items-center gap-2">
          <Podium
            code={code}
            team={t}
            players={players.filter((p) => p.teamId === t.id)}
            highlight={state.winner?.teamId === t.id}
            dim={state.lockedTeams.includes(t.id) && state.phase !== "board" && state.phase !== "answer"}
          />
          {onAdjust && (
            <div className={`${DISPLAY} flex gap-2 w-full`}>
              <button className="flex-1 py-1.5 rounded bg-red-800/80 hover:bg-red-700 font-bold" onClick={() => onAdjust(t.id, -step)}>
                −{money(step)}
              </button>
              <button className="flex-1 py-1.5 rounded bg-green-800/80 hover:bg-green-700 font-bold" onClick={() => onAdjust(t.id, step)}>
                +{money(step)}
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

const FLASH_MS = 4500;

/** Returns the score event to flash, for FLASH_MS after a new one arrives. Ignores the one present on load. */
export function useScoreFlash(snap: Snapshot | null) {
  const seen = useRef<number | null>(null);
  const [flash, setFlash] = useState<ScoreEvent | null>(null);
  const ev = snap?.state.lastScore;
  const seq = snap ? (ev?.seq ?? 0) : null;
  useEffect(() => {
    if (seq === null) return;
    if (seen.current === null) seen.current = seq;
    if (!ev || seq === seen.current) return;
    seen.current = seq;
    setFlash(ev);
    navigator.vibrate?.([80, 60, 80]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fire once per new event, not per poll
  }, [seq]);
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), FLASH_MS);
    return () => clearTimeout(t);
  }, [flash]);
  return flash;
}

function useCountUp(from: number, to: number, ms: number, delayMs: number) {
  const [v, setV] = useState(from);
  useEffect(() => {
    let raf = 0;
    const start = performance.now() + delayMs;
    const step = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - start) / ms));
      setV(Math.round(from + (to - from) * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [from, to, ms, delayMs]);
  return v;
}

/** Full-screen flash: the scorer's podium with their drawn name, score counting up. */
export function ScoreFlash({ code, event, snap }: { code: string; event: ScoreEvent | null; snap: Snapshot }) {
  return (
    <AnimatePresence>
      {event && <FlashBody key={event.seq} code={code} event={event} snap={snap} />}
    </AnimatePresence>
  );
}

function FlashBody({ code, event, snap }: { code: string; event: ScoreEvent; snap: Snapshot }) {
  const team = snap.state.teams.find((t) => t.id === event.teamId);
  const score = useCountUp(event.from, event.to, 1400, 500);
  if (!team) return null;
  const scorer = snap.players.find((p) => p.id === event.playerId);
  const shown = scorer ? [scorer] : snap.players.filter((p) => p.teamId === team.id);
  return (
    <motion.div
      className="fixed inset-0 z-50 bg-[radial-gradient(ellipse_at_center,rgba(6,12,233,0.55),rgba(0,0,0,0.92)_65%)] flex flex-col items-center justify-center gap-6 p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className={`${DISPLAY} ${GOLD} font-bold text-6xl lg:text-8xl`}
        style={hardShadow(5)}
        initial={{ y: 30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.3 }}
      >
        +{money(event.to - event.from)}
      </motion.div>
      <motion.div
        initial={{ scale: 0.6, y: 80 }}
        animate={{ scale: [0.6, 1.06, 1], y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <Podium code={code} team={team} players={shown} score={score} highlight big />
      </motion.div>
      {scorer && (
        <div className={`${DISPLAY} uppercase tracking-wider text-3xl lg:text-5xl font-bold`} style={hardShadow(3)}>
          {scorer.name}
        </div>
      )}
    </motion.div>
  );
}
