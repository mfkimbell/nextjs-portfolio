"use client";
import { use, useEffect, useRef, useState } from "react";
import { Podium, ScoreFlash, SignaturePad, useScoreFlash } from "../../podium";
import { DISPLAY, GOLD, hardShadow, Logo, playerIdFor, useGame, type Snapshot } from "../../shared";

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
    <main className="min-h-dvh bg-[radial-gradient(ellipse_at_top,#1b28ff,#060CE9_45%,#02055e)] flex flex-col items-center justify-center gap-5 p-6 text-center text-2xl font-bold">
      {children}
    </main>
  );
}

const LABEL = `${DISPLAY} uppercase tracking-wider text-white/80 text-base`;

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
      <Logo small />
      <input
        value={name}
        onChange={(e) => setName(e.target.value.slice(0, 20))}
        placeholder="Your name"
        className={`${DISPLAY} text-center text-2xl uppercase tracking-wide py-3 px-4 bg-white text-black rounded w-full max-w-sm`}
      />
      <div className={`${LABEL} -mb-3`}>Sign in — draw your name</div>
      <SignaturePad onChange={setSignature} />
      <div className={LABEL}>Pick your team</div>
      <div className="flex flex-col gap-3 w-full max-w-sm">
        {snap.state.teams.map((t) => (
          <button
            key={t.id}
            disabled={!name.trim() || !signature}
            onClick={() => join(t.id)}
            className={`${DISPLAY} uppercase tracking-wider bg-[#E8B53D] text-black font-bold text-2xl py-3 rounded disabled:opacity-40`}
          >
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

  const wonIt = s.phase === "judging" && s.winner?.playerId === me.id;
  useEffect(() => {
    if (wonIt) navigator.vibrate?.(200);
  }, [wonIt]);

  const teamLocked = s.lockedTeams.includes(me.teamId) && s.phase === "open";
  const open = s.phase === "open" && !teamLocked;
  const alreadyBuzzed = buzzedRound === s.round && s.phase === "open";

  const tap = () => {
    const now = performance.now();
    if (!open || alreadyBuzzed || openSeen.current?.round !== s.round) return;
    setBuzzedRound(s.round);
    fetch(`/api/jeopardy/${code}/buzz`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerId: me.id, round: s.round, reactionMs: now - openSeen.current.at }),
    });
  };

  let label = "Wait";
  let look = "bg-[#04086e] text-white/40";
  if (teamLocked) [label, look] = ["Locked out", "bg-neutral-800 text-white/40"];
  else if (alreadyBuzzed) [label, look] = ["Buzzed!", "bg-[#E8B53D] text-black"];
  else if (open)
    [label, look] = [
      "Buzz",
      "bg-[radial-gradient(circle_at_50%_40%,#ff4d4d,#c40000_60%,#7a0000)] text-white shadow-[0_0_60px_rgba(255,0,0,0.5)] active:scale-[0.97]",
    ];
  else if (wonIt) [label, look] = ["You're up!", "bg-green-600 text-white"];
  else if (s.phase === "judging" && s.winner) [label, look] = [`${s.winner.name} buzzed`, "bg-[#04086e] text-white/70"];

  return (
    <main className="h-dvh flex flex-col select-none touch-manipulation">
      {team && (
        <div className="flex justify-center pt-4">
          <Podium code={code} team={team} players={[me]} highlight={s.winner?.playerId === me.id} />
        </div>
      )}
      <button
        onPointerDown={tap}
        className={`${DISPLAY} flex-1 m-4 rounded-[2rem] border-4 border-black uppercase font-bold tracking-wider text-6xl transition ${look}`}
        style={{ WebkitTapHighlightColor: "transparent", ...hardShadow(open && !alreadyBuzzed ? 3 : 0) }}
      >
        {label}
      </button>
      <div className={`${DISPLAY} ${GOLD} text-center text-sm uppercase tracking-wider pb-3 h-8`}>{error ?? `Room ${code}`}</div>
    </main>
  );
}
