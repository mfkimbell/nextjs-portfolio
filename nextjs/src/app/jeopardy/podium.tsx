"use client";
// Contestant podiums (score display over a drawn-name panel, like the show), the signature pad
// players draw their name on, and the flash that plays when someone gets a clue right.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import type { ScoreEvent, Team } from "@/lib/jeopardy";
import { money, type Snapshot } from "./shared";

type Player = Snapshot["players"][number];
export const sigUrl = (code: string, playerId: string) => `/api/jeopardy/${code}/sig/${playerId}`;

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
        className="w-full aspect-[3/1] bg-[#0a1a9e] border-4 border-[#1d1d6b] rounded touch-none"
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

/** One podium: lit score box on top, drawn names on the front panel, team name on the base. */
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
  return (
    <div className={`flex flex-col ${big ? "w-[min(85vw,30rem)]" : "w-44 lg:w-56"} ${dim ? "opacity-50" : ""}`}>
      <div
        className={`bg-[#060CE9] border-[6px] ${highlight ? "border-[#FFCC00]" : "border-[#1d1d6b]"} text-center font-black tabular-nums ${big ? "text-6xl py-4" : "text-3xl py-2"} ${(score ?? team.score) < 0 ? "text-red-400" : "text-white"}`}
        style={{ textShadow: "2px 2px 0 #000" }}
      >
        {money(score ?? team.score)}
      </div>
      <div className={`bg-[#0a1a9e] border-x-[6px] border-[#1d1d6b] flex items-center justify-center gap-1 px-2 ${big ? "h-40" : "h-20 lg:h-24"}`}>
        {players.length ? (
          players.slice(0, 4).map((p) => (
            // eslint-disable-next-line @next/next/no-img-element -- tiny dynamic PNGs, next/image adds nothing here
            <img key={p.id} src={sigUrl(code, p.id)} alt={p.name} className="h-full min-w-0 flex-1 object-contain" />
          ))
        ) : (
          <span className="text-white/40 text-xs">no players yet</span>
        )}
      </div>
      <div className={`bg-gradient-to-b from-[#c9a46c] to-[#7d5a30] text-black font-bold uppercase text-center truncate px-2 ${big ? "text-2xl py-3" : "text-xs py-2"}`}>
        {team.name}
      </div>
    </div>
  );
}

/** The row of podiums along the bottom of the screen. */
export function Podiums({
  code,
  state,
  players,
  onAdjust,
}: {
  code: string;
  state: Snapshot["state"];
  players: Player[];
  onAdjust?: (teamId: string, delta: number) => void;
}) {
  return (
    <div className="flex flex-wrap gap-4 justify-center items-end w-full">
      {state.teams.map((t) => (
        <div key={t.id} className="flex flex-col items-center gap-1">
          <Podium
            code={code}
            team={t}
            players={players.filter((p) => p.teamId === t.id)}
            highlight={state.winner?.teamId === t.id}
            dim={state.lockedTeams.includes(t.id) && state.phase !== "board" && state.phase !== "answer"}
          />
          {onAdjust && (
            <div className="flex gap-2">
              <button className="px-2 bg-white/15 hover:bg-white/30 text-white" onClick={() => onAdjust(t.id, -100)}>
                −100
              </button>
              <button className="px-2 bg-white/15 hover:bg-white/30 text-white" onClick={() => onAdjust(t.id, 100)}>
                +100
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
      className="fixed inset-0 z-50 bg-black/85 flex flex-col items-center justify-center gap-6 p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="text-[#FFCC00] font-black text-5xl lg:text-7xl"
        style={{ textShadow: "4px 4px 0 #000" }}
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
        className="drop-shadow-[0_0_40px_rgba(255,204,0,0.55)]"
      >
        <Podium code={code} team={team} players={shown} score={score} highlight big />
      </motion.div>
      {scorer && <div className="text-white text-2xl lg:text-4xl font-bold">{scorer.name}</div>}
    </motion.div>
  );
}
