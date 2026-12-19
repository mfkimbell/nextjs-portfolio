"use client";
import { useEffect, useRef, useState } from "react";
import { currentClue } from "@/lib/jeopardy";
import type { Snapshot } from "./shared";

// TV-screen audio: a looping "thinking" tune and sound effects. Each one plays from
// public/jeopardy-local/<name>.mp3 if that file exists (gitignored, for your own copies),
// else a synthesized stand-in. Browsers stay silent until a click, so nothing plays before `enable`.
let ctx: AudioContext | null = null;
const LOCAL = "/jeopardy-local/";
const files: Partial<Record<keyof typeof SFX | "think", HTMLAudioElement>> = {};

async function loadFiles() {
  await Promise.all(
    (["think", ...Object.keys(SFX)] as (keyof typeof files)[]).map(async (name) => {
      const url = `${LOCAL}${name}.mp3`;
      const res = await fetch(url, { method: "HEAD" }).catch(() => null);
      if (res?.ok) files[name] = new Audio(url);
    }),
  );
}

// Melody as [midi note, beats]; one bass root per 4-beat bar.
const MELODY: [number, number][] = [
  [65, 1], [69, 1], [72, 1], [69, 1],
  [70, 1], [74, 1], [72, 2],
  [67, 1], [70, 1], [74, 1], [70, 1],
  [69, 1], [72, 1], [65, 2],
  [74, 1], [72, 1], [70, 1], [69, 1],
  [67, 1], [69, 1], [70, 1], [67, 1],
  [65, 1], [69, 1], [67, 1], [64, 1],
  [65, 4],
];
const BASS = [41, 46, 43, 41, 46, 48, 48, 41];
const BEAT = 0.32; // seconds
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

function note(ac: AudioContext, out: AudioNode, midi: number, at: number, len: number, type: OscillatorType, vol: number) {
  const osc = ac.createOscillator();
  const env = ac.createGain();
  osc.type = type;
  osc.frequency.value = hz(midi);
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(vol, at + 0.02);
  env.gain.exponentialRampToValueAtTime(0.001, at + len * 0.9);
  osc.connect(env).connect(out);
  osc.start(at);
  osc.stop(at + len);
}

/** Sound effects as [midi note, start beat, length in beats] on one waveform. */
const SFX: Record<"buzz" | "correct" | "wrong" | "timesup" | "special", { type: OscillatorType; vol: number; beat: number; notes: [number, number, number][] }> = {
  buzz: { type: "square", vol: 0.25, beat: 0.08, notes: [[84, 0, 1], [88, 1, 1.5]] },
  correct: { type: "triangle", vol: 0.5, beat: 0.11, notes: [[72, 0, 1], [76, 1, 1], [79, 2, 1], [84, 3, 4]] },
  wrong: { type: "sawtooth", vol: 0.25, beat: 0.5, notes: [[40, 0, 1.4], [39, 0, 1.4]] },
  timesup: { type: "triangle", vol: 0.45, beat: 0.22, notes: [[67, 0, 1], [64, 1, 1], [60, 2, 1], [55, 3, 3]] },
  special: { type: "square", vol: 0.2, beat: 0.12, notes: [[60, 0, 1], [64, 1, 1], [67, 2, 1], [72, 3, 1], [67, 4, 1], [72, 5, 4], [76, 5, 4]] },
};

function play(name: keyof typeof SFX) {
  if (!ctx) return;
  const file = files[name];
  if (file) {
    file.currentTime = 0;
    return void file.play();
  }
  const { type, vol, beat, notes } = SFX[name];
  const t = ctx.currentTime + 0.02;
  for (const [midi, start, len] of notes) note(ctx, ctx.destination, midi, t + start * beat, len * beat, type, vol);
}

/** Plays a sound effect when the game moves: buzz-in, right, wrong, nobody got it, special clue. */
export function useSoundEffects(snap: Snapshot | null) {
  const prev = useRef<Snapshot | null>(null);
  useEffect(() => {
    const a = prev.current;
    prev.current = snap;
    if (!a || !snap) return;
    const [s, p] = [snap.state, a.state];
    if (s.lastScore && s.lastScore.seq !== p.lastScore?.seq) play("correct");
    else if (s.lockedTeams.length > p.lockedTeams.length) play("wrong");
    else if (s.phase === "answer" && p.phase !== "answer") play("timesup");
    else if ((snap.buzzed && !a.buzzed) || (s.phase === "judging" && p.phase === "open")) play("buzz");
    else if (s.phase === "open" && p.phase === "board" && currentClue(s)?.multiplier) play("special");
  }, [snap]);
}

/** Loops the thinking music while `playing`. */
export function useThinkMusic(playing: boolean) {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const file = files.think;
    if (!file || !enabled) return;
    file.loop = true;
    if (playing && enabled) {
      file.currentTime = 0; // each clue starts the song from the top
      void file.play();
    } else file.pause();
  }, [playing, enabled]);

  useEffect(() => {
    const ac = ctx;
    if (!playing || !enabled || !ac || files.think) return;
    const out = ac.createGain();
    out.gain.value = 0.18;
    out.connect(ac.destination);
    let t = ac.currentTime + 0.05;
    let i = 0;
    let beat = 0;
    let timer: ReturnType<typeof setTimeout>;
    // Schedule a second ahead, topping up every 250ms (setTimeout alone would drift).
    const schedule = () => {
      while (t < ac.currentTime + 1) {
        const [midi, beats] = MELODY[i];
        if (beat % 4 === 0) note(ac, out, BASS[(beat / 4) % BASS.length], t, 4 * BEAT, "sine", 0.5);
        note(ac, out, midi, t, beats * BEAT, "triangle", 0.6);
        t += beats * BEAT;
        beat += beats;
        i = (i + 1) % MELODY.length;
        if (i === 0) beat = 0;
      }
      timer = setTimeout(schedule, 250);
    };
    schedule();
    return () => {
      clearTimeout(timer);
      out.gain.setTargetAtTime(0, ac.currentTime, 0.05);
      setTimeout(() => out.disconnect(), 400);
    };
  }, [playing, enabled]);

  const enable = async () => {
    ctx ??= new AudioContext();
    void ctx.resume();
    await loadFiles();
    setEnabled(true);
  };
  return { enabled, enable };
}
