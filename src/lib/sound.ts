// Tiny WebAudio chimes — no audio files needed. Browsers only allow sound after the
// user has interacted with the page, so every call is wrapped in a try/catch.

type Tone = "new" | "ready" | "paid" | "accepted";

let ctx: AudioContext | null = null;

const SEQUENCES: Record<Tone, { f: number; t: number; d: number }[]> = {
  new: [{ f: 880, t: 0, d: 0.16 }, { f: 1175, t: 0.18, d: 0.26 }],
  accepted: [{ f: 659, t: 0, d: 0.14 }, { f: 880, t: 0.16, d: 0.14 }, { f: 1047, t: 0.32, d: 0.3 }],
  ready: [
    { f: 784, t: 0, d: 0.18 }, { f: 988, t: 0.2, d: 0.18 }, { f: 1175, t: 0.4, d: 0.18 },
    { f: 1568, t: 0.6, d: 0.45 }, { f: 1175, t: 1.15, d: 0.18 }, { f: 1568, t: 1.35, d: 0.5 },
  ],
  paid: [{ f: 988, t: 0, d: 0.12 }, { f: 1319, t: 0.14, d: 0.28 }],
};

export function playChime(tone: Tone = "new") {
  try {
    if (typeof window === "undefined") return;
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx ??= new AC();
    if (ctx.state === "suspended") void ctx.resume();
    const now = ctx.currentTime;
    for (const n of SEQUENCES[tone]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = n.f;
      gain.gain.setValueAtTime(0.0001, now + n.t);
      gain.gain.exponentialRampToValueAtTime(0.22, now + n.t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.d);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.05);
    }
  } catch {
    /* audio is a nice-to-have */
  }
}

export function vibrate(pattern: number | number[]) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
  } catch {
    /* ignore */
  }
}
