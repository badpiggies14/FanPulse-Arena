"use client";

import { SlidersHorizontal, Square, Volume2, VolumeX } from "lucide-react";

export type CommentaryFrequency = "low" | "normal" | "high";
export type VoiceStatus = "Off" | "On" | "Muted" | "Speaking";

const frequencyOptions: CommentaryFrequency[] = ["low", "normal", "high"];

export function SoundControl({
  voiceEnabled,
  soundEffectsEnabled,
  voiceStatus,
  frequency,
  onEnableSound,
  onMute,
  onStopVoice,
  onToggleEffects,
  onFrequencyChange,
}: {
  voiceEnabled: boolean;
  soundEffectsEnabled: boolean;
  voiceStatus: VoiceStatus;
  frequency: CommentaryFrequency;
  onEnableSound: () => void;
  onMute: () => void;
  onStopVoice: () => void;
  onToggleVoice: (enabled: boolean) => void;
  onToggleEffects: (enabled: boolean) => void;
  onFrequencyChange: (frequency: CommentaryFrequency) => void;
}) {
  return (
    <section className="rounded-[8px] border border-white/10 bg-white/[0.075] p-5 shadow-[0_18px_80px_rgba(0,0,0,0.34)] backdrop-blur-xl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Volume2 className="size-5 text-cyan-200" aria-hidden />
            <h3 className="text-lg font-black text-white">Broadcast Sound</h3>
          </div>
          <p className="mt-2 text-xs leading-5 text-slate-400">
            Voice commentary is generated locally from TxLINE data signals. It
            is not betting advice.
          </p>
        </div>
        <div className="rounded-[6px] border border-white/10 bg-black/24 px-3 py-2 text-xs font-black text-slate-100">
          Voice: {voiceStatus}
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={onEnableSound}
          className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-[8px] px-4 text-sm font-black transition ${
            voiceEnabled
              ? "border border-emerald-300/40 bg-emerald-300/14 text-emerald-50"
              : "bg-gradient-to-r from-emerald-300 to-cyan-300 text-slate-950 hover:scale-[1.01]"
          }`}
        >
          <Volume2 className="size-4" aria-hidden />
          {voiceEnabled ? "Voice Enabled" : "Enable Voice"}
        </button>
        <button
          type="button"
          onClick={onMute}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[8px] border border-white/10 bg-white/10 px-4 text-sm font-bold text-white transition hover:bg-white/16"
        >
          <VolumeX className="size-4" aria-hidden />
          Mute Voice
        </button>
        <button
          type="button"
          onClick={onStopVoice}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[8px] border border-white/10 bg-black/24 px-4 text-sm font-bold text-white transition hover:bg-white/10"
        >
          <Square className="size-4" aria-hidden />
          Stop Voice
        </button>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        <label className="flex items-center justify-between gap-3 rounded-[8px] border border-white/10 bg-black/24 p-4 text-sm font-bold text-white">
          <span className="flex items-center gap-2">
            <Volume2 className="size-4 text-cyan-200" aria-hidden />
            Sound Effects
          </span>
          <input
            type="checkbox"
            checked={soundEffectsEnabled}
            onChange={(event) => onToggleEffects(event.target.checked)}
            className="size-5 accent-cyan-300"
          />
        </label>
        <div className="rounded-[8px] border border-white/10 bg-black/24 p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
            <SlidersHorizontal className="size-4 text-amber-200" aria-hidden />
            Commentary Frequency
          </div>
          <div className="grid grid-cols-3 gap-2">
            {frequencyOptions.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => onFrequencyChange(option)}
                className={`rounded-[6px] px-2 py-2 text-xs font-black capitalize transition ${
                  frequency === option
                    ? "bg-emerald-300 text-slate-950"
                    : "bg-white/10 text-slate-200 hover:bg-white/16"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
