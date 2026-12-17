"use client";
import { use, useEffect, useRef, useState } from "react";
import { Podium, ScoreFlash, SignaturePad, useScoreFlash } from "../../podium";
import { playerIdFor, useGame, type Snapshot } from "../../shared";

// Real Jeopardy penalizes ringing in early; tapping before the buzzers open locks you out briefly.
const EARLY_LOCKOUT_MS = 250;

export default function PlayPage({ params }: { params: Promise<{ code: string }> }) {
  const code = use(params).code.toUpperCase();
  const [playerId, setPlayerId] = useState<string | null | undefined>(undefined);
  useEffect(() => setPlayerId(playerIdFor(code)), [code]);

  // When *this phone* first saw the buzzers open for a round. Reaction time is measured from
  // here, so a phone whose poll landed late isn't penalized for it.
  const openSeen = useRef<{ round: number; at: number } | null>(null);
  const onSnapshot = (s: Snapshot) => {
    if (s.state.phase === "open" && openSeen.current?.round !== s.state.round) {
      openSeen.current = { round: s.state.round, at: performance.now() };
    }
  };
  const { snap, error } = useGame(code, null, onSnapshot);
  const flash = useScoreFlash(snap);

  if (error === "no such game") return <Shell>No game with code {code}.</Shell>;
  if (!snap || playerId === undefined) return <Shell>Connecting…</Shell>;
  const me = snap.players.find((p) => p.id === playerId);
  if (!me) return <JoinForm code={code} snap={snap} onJoined={setPlayerId} />;
  return (
    <>
      <Buzzer code={code} snap={snap} me={me} openSeen={openSeen} error={error} />
      <ScoreFlash code={code} event={flash} snap={snap} />
    </>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-dvh bg-[#060CE9] text-white flex flex-col items-center justify-center gap-6 p-6 text-center text-2xl font-bold">
      {children}
    </main>
  );
}

function JoinForm({ code, snap, onJoined }: { code: string; snap: Snapshot; onJoined: (id: string) => void }) {
  const [name, setName] = useState("");
  const [signature, setSignature] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const join = async (teamId: string) => {
    const res = await fetch(`/api/jeopardy/${code}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, teamId, signature }),
    });
    const body = await res.json();
    if (!res.ok) return setErr(body.error);
    localStorage.setItem(`jeopardy-player-${code}`, body.playerId);
    onJoined(body.playerId);
  };
  return (
    <Shell>
      <div className="text-[#FFCC00] text-4xl font-black">ROOM {code}</div>
      <input
        value={name}
        onChange={(e) => setName(e.target.value.slice(0, 20))}
        placeholder="Your name"
        className="text-center text-2xl py-3 px-4 bg-white text-black rounded w-full max-w-xs"
      />
      <div className="text-base font-normal -mb-4">Draw your name with your finger</div>
      <SignaturePad onChange={setSignature} />
      <div className="text-base font-normal">Pick your team</div>
      <div className="flex flex-col gap-3 w-full max-w-xs">
        {snap.state.teams.map((t) => (
          <button key={t.id} disabled={!name.trim() || !signature} onClick={() => join(t.id)} className="bg-[#FFCC00] text-black font-black py-3 rounded disabled:opacity-40">
            {t.name}
          </button>
        ))}
      </div>
      {err && <div className="text-red-300 text-base">{err}</div>}
    </Shell>
  );
}

function Buzzer({
  code,
  snap,
  me,
  openSeen,
  error,
}: {
  code: string;
  snap: Snapshot;
  me: Snapshot["players"][number];
  openSeen: React.RefObject<{ round: number; at: number } | null>;
  error: string | null;
}) {
  const s = snap.state;
  const team = s.teams.find((t) => t.id === me.teamId);
  const [buzzedRound, setBuzzedRound] = useState(-1);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [, rerender] = useState(0);

  const wonIt = s.phase === "judging" && s.winner?.playerId === me.id;
  useEffect(() => {
    if (wonIt) navigator.vibrate?.(200);
  }, [wonIt]);

  const teamLocked = s.lockedTeams.includes(me.teamId) && (s.phase === "open" || s.phase === "reading");
  const open = s.phase === "open" && !teamLocked;
  const alreadyBuzzed = buzzedRound === s.round && s.phase === "open";

  const tap = () => {
    const now = performance.now();
    if (now < lockedUntil) return;
    if (s.phase === "reading" && !teamLocked) {
      setLockedUntil(now + EARLY_LOCKOUT_MS);
      setTimeout(() => rerender((n) => n + 1), EARLY_LOCKOUT_MS);
      return;
    }
    if (!open || alreadyBuzzed || openSeen.current?.round !== s.round) return;
    setBuzzedRound(s.round);
    fetch(`/api/jeopardy/${code}/buzz`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerId: me.id, round: s.round, reactionMs: now - openSeen.current.at }),
    });
  };

  let label = "WAIT";
  let color = "bg-gray-600";
  if (performance.now() < lockedUntil) [label, color] = ["TOO EARLY", "bg-red-700"];
  else if (teamLocked) [label, color] = ["LOCKED OUT", "bg-gray-800"];
  else if (alreadyBuzzed) [label, color] = ["BUZZED!", "bg-[#FFCC00] text-black"];
  else if (open) [label, color] = ["BUZZ", "bg-red-600 active:bg-red-800"];
  else if (wonIt) [label, color] = ["YOU'RE UP!", "bg-green-600"];
  else if (s.phase === "judging" && s.winner) [label, color] = [`${s.winner.name.toUpperCase()} BUZZED`, "bg-gray-700"];

  return (
    <main className="h-dvh bg-black text-white flex flex-col select-none touch-manipulation">
      {team && (
        <div className="flex justify-center pt-4">
          <Podium code={code} team={team} players={[me]} highlight={s.winner?.playerId === me.id} />
        </div>
      )}
      <button
        onPointerDown={tap}
        className={`flex-1 m-4 rounded-3xl text-5xl font-black transition-colors ${color}`}
        style={{ WebkitTapHighlightColor: "transparent" }}
      >
        {label}
      </button>
      <div className="text-center text-sm text-white/50 pb-3 h-8">{error ?? `Room ${code}`}</div>
    </main>
  );
}
