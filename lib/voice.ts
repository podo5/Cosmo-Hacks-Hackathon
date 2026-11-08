import type { SchoolUser } from "./types";

/**
 * Voice helpers for the DM "listen" feature.
 *
 * This demo uses the browser's SpeechSynthesis API as the playback engine. A
 * student's voice profile is a small `{ pitch, rate }` signature sampled from
 * their recorded sample — the same signature a hosted TTS/cloning provider
 * (ElevenLabs, Azure) would receive in production.
 */

export type VoiceParams = { pitch: number; rate: number };

export const VOICE_SAMPLE_TEXT = "Hey everyone, this is how I sound on Sorum. Catch you around campus!";

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round2 = (value: number) => Math.round(value * 100) / 100;

/** Stable 32-bit FNV-1a hash. */
export function voiceHash(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Deterministic fallback signature so every student already has a voice before
 * they record a sample (pitch 0.85–1.15, rate 0.92–1.08).
 */
export function defaultVoice(seed: string): VoiceParams {
  const hash = voiceHash(seed || "sorum");
  return {
    pitch: round2(0.85 + ((hash % 1000) / 1000) * 0.3),
    rate: round2(0.92 + (((hash >>> 10) % 1000) / 1000) * 0.16),
  };
}

/** Derives a signature from a recorded sample. Demo stand-in for voice cloning. */
export function voiceFromSample(sample: string): VoiceParams {
  return defaultVoice(`sample:${sample.length}:${voiceHash(sample.slice(0, 4096))}`);
}

/** The signature used to read a student's messages aloud. */
export function voiceParamsFor(user: Pick<SchoolUser, "id" | "voiceProfile">): VoiceParams {
  const profile = user.voiceProfile;
  if (profile?.active) {
    return {
      pitch: clamp(profile.pitch, 0.5, 2),
      rate: clamp(profile.rate, 0.5, 2),
    };
  }
  return defaultVoice(user.id);
}
