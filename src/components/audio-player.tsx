import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw, RotateCw } from "lucide-react";
import { formatDuration } from "@/lib/clan/upload";
import { cn } from "./ui";

/** Deterministic pseudo-waveform: the same recording always draws the same bars. */
export function waveBars(seed: string, count: number) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const bars: number[] = [];
  for (let i = 0; i < count; i += 1) {
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    const noise = ((h >>> 0) % 1000) / 1000;
    const envelope = 0.45 + 0.55 * Math.sin((i / count) * Math.PI);
    bars.push(Math.max(0.12, Math.min(1, envelope * (0.35 + noise * 0.75))));
  }
  return bars;
}

export function Waveform({
  seed,
  count = 48,
  progress = 0,
  tone = "light",
  className,
  onSeek,
}: {
  seed: string;
  count?: number;
  progress?: number;
  tone?: "light" | "dark";
  className?: string;
  onSeek?: (fraction: number) => void;
}) {
  const bars = useMemo(() => waveBars(seed, count), [seed, count]);
  const played = tone === "light" ? "bg-white" : "bg-accent";
  const rest = tone === "light" ? "bg-white/35" : "bg-accent/25";
  return (
    <div
      className={cn("flex h-10 items-center gap-[3px]", onSeek ? "cursor-pointer" : "", className)}
      onClick={(event) => {
        if (!onSeek) return;
        const rect = event.currentTarget.getBoundingClientRect();
        onSeek(Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)));
      }}
      aria-hidden
    >
      {bars.map((value, index) => (
        <span
          key={index}
          className={cn("wave-bar w-[3px] flex-1 rounded-full", index / bars.length < progress ? played : rest)}
          style={{ height: `${value * 100}%` }}
        />
      ))}
    </div>
  );
}

const SPEEDS = [1, 1.25, 1.5, 2, 0.75];

function useAudio(src: string, knownDuration: number | null) {
  const ref = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(knownDuration ?? 0);
  const [rate, setRate] = useState(1);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "metadata";
    audio.src = src;
    ref.current = audio;
    const onTime = () => setTime(audio.currentTime);
    const onMeta = () => {
      if (Number.isFinite(audio.duration)) setDuration(audio.duration);
    };
    const onEnd = () => setPlaying(false);
    const onPause = () => setPlaying(false);
    const onPlay = () => setPlaying(true);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("ended", onEnd);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("play", onPlay);
    return () => {
      audio.pause();
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("ended", onEnd);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("play", onPlay);
      ref.current = null;
    };
  }, [src]);

  return {
    playing,
    time,
    duration,
    rate,
    toggle() {
      const audio = ref.current;
      if (!audio) return;
      if (audio.paused) void audio.play().catch(() => setPlaying(false));
      else audio.pause();
    },
    skip(delta: number) {
      const audio = ref.current;
      if (!audio) return;
      audio.currentTime = Math.min(Math.max(0, audio.currentTime + delta), duration || audio.duration || 0);
      setTime(audio.currentTime);
    },
    seek(fraction: number) {
      const audio = ref.current;
      const total = duration || audio?.duration || 0;
      if (!audio || !total) return;
      audio.currentTime = fraction * total;
      setTime(audio.currentTime);
    },
    cycleRate() {
      const next = SPEEDS[(SPEEDS.indexOf(rate) + 1) % SPEEDS.length];
      if (ref.current) ref.current.playbackRate = next;
      setRate(next);
    },
  };
}

/** The dark-green voice card from the memory view. */
export function AudioPlayer({ src, durationSec, label }: { src: string; durationSec: number | null; label: string }) {
  const audio = useAudio(src, durationSec);
  const progress = audio.duration ? audio.time / audio.duration : 0;
  return (
    <section className="grid gap-3 rounded-2xl bg-accent p-4 text-accent-fg sm:p-5" aria-label="Аудио тоглуулагч">
      <div className="flex items-center justify-between gap-3">
        <p className="truncate text-[13px] font-medium text-accent-fg/85">{label}</p>
        <button
          type="button"
          onClick={audio.cycleRate}
          className="rounded-md bg-white/12 px-2 py-0.5 text-xs font-semibold tabular-nums hover:bg-white/20"
          aria-label={`Хурд ${audio.rate}x`}
        >
          {audio.rate}x
        </button>
      </div>
      <Waveform seed={src} count={56} progress={progress} onSeek={audio.seek} className="h-12" />
      <div className="flex justify-between text-xs tabular-nums text-accent-fg/75">
        <span>{formatDuration(audio.time)}</span>
        <span>{formatDuration(audio.duration)}</span>
      </div>
      <div className="flex items-center justify-center gap-8">
        <button
          type="button"
          onClick={() => audio.skip(-15)}
          className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10"
          aria-label="15 секунд буцаах"
        >
          <RotateCcw size={20} aria-hidden />
        </button>
        <button
          type="button"
          onClick={audio.toggle}
          className="grid h-14 w-14 place-items-center rounded-full bg-white text-accent shadow-lg"
          aria-label={audio.playing ? "Түр зогсоох" : "Тоглуулах"}
        >
          {audio.playing ? <Pause size={24} fill="currentColor" aria-hidden /> : <Play size={24} fill="currentColor" className="ml-0.5" aria-hidden />}
        </button>
        <button
          type="button"
          onClick={() => audio.skip(15)}
          className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10"
          aria-label="15 секунд урагшлуулах"
        >
          <RotateCw size={20} aria-hidden />
        </button>
      </div>
    </section>
  );
}

/** Compact play button + bars, used over the home hero image. */
export function InlineAudio({ src, durationSec }: { src: string; durationSec: number | null }) {
  const audio = useAudio(src, durationSec);
  const progress = audio.duration ? audio.time / audio.duration : 0;
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={audio.toggle}
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-accent"
        aria-label={audio.playing ? "Түр зогсоох" : "Тоглуулах"}
      >
        {audio.playing ? <Pause size={18} fill="currentColor" aria-hidden /> : <Play size={18} fill="currentColor" className="ml-0.5" aria-hidden />}
      </button>
      <Waveform seed={src} count={36} progress={progress} onSeek={audio.seek} className="h-8 w-40 flex-none sm:w-52" />
      <span className="text-xs text-white/85 tabular-nums">
        {formatDuration(audio.playing || audio.time ? audio.time : audio.duration)} · Сонсох
      </span>
    </div>
  );
}
