import { describe, expect, it } from "vitest";
import { VOICE_SAMPLE_TEXT, defaultVoice, voiceFromSample, voiceHash, voiceParamsFor } from "./voice";

describe("voice signatures", () => {
  it("hashes deterministically and differs between seeds", () => {
    expect(voiceHash("u_ben")).toBe(voiceHash("u_ben"));
    expect(voiceHash("u_ben")).not.toBe(voiceHash("u_alice"));
  });

  it("keeps fallback pitch and rate inside a natural range", () => {
    for (const seed of ["u_ben", "u_maya", "u_omar", "u_alice", ""]) {
      const voice = defaultVoice(seed);
      expect(voice.pitch).toBeGreaterThanOrEqual(0.85);
      expect(voice.pitch).toBeLessThanOrEqual(1.15);
      expect(voice.rate).toBeGreaterThanOrEqual(0.92);
      expect(voice.rate).toBeLessThanOrEqual(1.08);
    }
  });

  it("derives a stable voice from a recorded sample", () => {
    expect(voiceFromSample("data:audio/webm;base64,AAAA")).toEqual(
      voiceFromSample("data:audio/webm;base64,AAAA"),
    );
    expect(voiceFromSample("sample-a")).not.toEqual(voiceFromSample("sample-b"));
  });

  it("uses the saved profile when active and clamps out-of-range values", () => {
    expect(
      voiceParamsFor({
        id: "u_ben",
        voiceProfile: { active: true, pitch: 1.4, rate: 0.9, updatedAt: 1 },
      }),
    ).toEqual({ pitch: 1.4, rate: 0.9 });

    expect(
      voiceParamsFor({
        id: "u_ben",
        voiceProfile: { active: true, pitch: 9, rate: 0.1, updatedAt: 1 },
      }),
    ).toEqual({ pitch: 2, rate: 0.5 });
  });

  it("falls back to the deterministic signature when no profile is active", () => {
    expect(voiceParamsFor({ id: "u_ben" })).toEqual(defaultVoice("u_ben"));
    expect(
      voiceParamsFor({
        id: "u_ben",
        voiceProfile: { active: false, pitch: 1.5, rate: 1.5, updatedAt: 1 },
      }),
    ).toEqual(defaultVoice("u_ben"));
  });

  it("ships a preview sentence", () => {
    expect(VOICE_SAMPLE_TEXT.length).toBeGreaterThan(20);
  });
});
