"use client";

import { useState, useEffect, useRef } from "react";
import { myVoiceProfile, removeVoiceProfile, saveVoiceProfile, setVoiceProfileActive } from "@/lib/actions";
import { VOICE_SAMPLE_TEXT, voiceFromSample } from "@/lib/voice";
import type { VoiceProfile } from "@/lib/types";

const CARD = "rounded-2xl border border-slate-200 bg-white p-6 shadow-sm";
const BTN_IDLE = "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50";

export default function SettingsPage() {
  const [mode, setMode] = useState("light");
  const [fontScale, setFontScale] = useState(1);
  const [highContrast, setHighContrast] = useState(false);
  const [colorBlind, setColorBlind] = useState("none");
  const [blindMode, setBlindMode] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [screenReader, setScreenReader] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recorded, setRecorded] = useState(false);
  const [readReceipt, setReadReceipt] = useState(false);
  const [gradeShow, setGradeShow] = useState(false);
  const [saved, setSaved] = useState(false);

  const [voice, setVoice] = useState<VoiceProfile | null>(null);
  const [voiceDraft, setVoiceDraft] = useState<{ pitch: number; rate: number } | null>(null);
  const [voiceSample, setVoiceSample] = useState("");
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [voiceStatus, setVoiceStatus] = useState("");
  const [speaking, setSpeaking] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const secondsRef = useRef(0);

  useEffect(() => {
    let alive = true;
    myVoiceProfile()
      .then((profile) => {
        if (alive) setVoice(profile);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  function stopVoiceTimer() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  function stopVoiceTracks() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }

  useEffect(() => {
    return () => {
      stopVoiceTimer();
      stopVoiceTracks();
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== "inactive") recorder.stop();
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  function stopVoiceRecording() {
    stopVoiceTimer();
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    recorderRef.current = null;
    setRecording(false);
  }

  async function startVoiceRecording() {
    setVoiceError("");
    setVoiceStatus("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setVoiceError("Voice recording isn't supported in this browser. Try Chrome or Edge.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        const reader = new FileReader();
        reader.onloadend = () => {
          const data = String(reader.result ?? "");
          if (data) {
            setVoiceSample(data);
            setVoiceDraft(voiceFromSample(data));
            setRecorded(true);
            setVoiceStatus("Sample captured — create your voice profile to use it.");
          }
        };
        reader.readAsDataURL(blob);
        stopVoiceTracks();
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecorded(false);
      setVoiceDraft(null);
      setVoiceSample("");
      setVoiceSeconds(0);
      secondsRef.current = 0;
      setRecording(true);
      timerRef.current = setInterval(() => {
        secondsRef.current += 1;
        setVoiceSeconds(secondsRef.current);
        if (secondsRef.current >= 15) stopVoiceRecording();
      }, 1000);
    } catch {
      setVoiceError(
        "Microphone permission was blocked. Allow mic access in your browser settings and try again.",
      );
      stopVoiceTracks();
      setRecording(false);
    }
  }

  function toggleVoicePlayback() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setVoiceError("Speech playback isn't supported in this browser. Try Chrome or Edge.");
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    setVoiceError("");
    const params = voiceDraft ?? voice ?? { pitch: 1, rate: 1 };
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(VOICE_SAMPLE_TEXT);
    utterance.pitch = params.pitch;
    utterance.rate = params.rate;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  async function createVoiceProfile() {
    const params = voiceDraft ?? voice;
    if (!params) {
      setVoiceError("Record a sample first.");
      return;
    }
    setVoiceBusy(true);
    setVoiceError("");
    setVoiceStatus("");
    try {
      const fd = new FormData();
      fd.set("pitch", String(params.pitch));
      fd.set("rate", String(params.rate));
      const result = await saveVoiceProfile(fd);
      if (result && !result.ok) {
        setVoiceError(result.error ?? "Could not save your voice profile.");
        return;
      }
      const profile = await myVoiceProfile();
      setVoice(profile);
      setVoiceDraft(null);
      setVoiceSample("");
      setRecorded(false);
      setVoiceStatus("Voice profile active. Friends can now hear your DMs aloud.");
    } catch {
      setVoiceError("Could not save your voice profile.");
    } finally {
      setVoiceBusy(false);
    }
  }

  async function resetVoiceProfile() {
    setVoiceBusy(true);
    setVoiceError("");
    setVoiceStatus("");
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
    try {
      const result = await removeVoiceProfile();
      if (result && !result.ok) {
        setVoiceError(result.error ?? "Could not reset your voice profile.");
        return;
      }
      const profile = await myVoiceProfile();
      setVoice(profile);
      setVoiceDraft(null);
      setVoiceSample("");
      setRecorded(false);
      setVoiceStatus("Voice profile reset to the default voice.");
    } catch {
      setVoiceError("Could not reset your voice profile.");
    } finally {
      setVoiceBusy(false);
    }
  }

  async function toggleVoiceActive() {
    if (!voice) return;
    const next = !voice.active;
    setVoiceBusy(true);
    setVoiceError("");
    setVoiceStatus("");
    if (speaking) {
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
      setSpeaking(false);
    }
    try {
      const fd = new FormData();
      fd.set("active", next ? "1" : "0");
      const result = await setVoiceProfileActive(fd);
      if (result && !result.ok) {
        setVoiceError(result.error ?? "Could not update your voice profile.");
        return;
      }
      const profile = await myVoiceProfile();
      setVoice(profile);
      setVoiceStatus(
        profile.active
          ? "Voice enabled. Friends will hear your voice in direct messages."
          : "Voice disabled. Direct messages use the default Sorum voice until you turn it back on.",
      );
    } catch {
      setVoiceError("Could not update your voice profile.");
    } finally {
      setVoiceBusy(false);
    }
  }

  useEffect(() => {
    try {
      const s = localStorage.getItem("cc-settings");
      if (s) {
        const obj = JSON.parse(s);
        setMode(obj.mode || "light");
        setFontScale(obj.fontScale || 1);
        setHighContrast(obj.highContrast || false);
        setColorBlind(obj.colorBlind || "none");
        setBlindMode(obj.blindMode || false);
        setReducedMotion(obj.reducedMotion || false);
        setScreenReader(obj.screenReader || false);
        setReadReceipt(obj.readReceipt || false);
        setGradeShow(obj.gradeShow || false);
        apply(obj);
      }
    } catch {}
  }, []);

  const save = (patch: Record<string, unknown>) => {
    const newState = {
      mode,
      fontScale,
      highContrast,
      colorBlind,
      blindMode,
      reducedMotion,
      screenReader,
      readReceipt,
      gradeShow,
      ...patch,
    };
    try {
      localStorage.setItem("cc-settings", JSON.stringify(newState));
    } catch {}
    apply(newState);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1400);
  };

  const apply = (s: Record<string, unknown>) => {
    const scale = Number(s.fontScale) || 1;
    const root = document.documentElement;
    root.style.fontSize = `${scale * 100}%`;
    root.classList.toggle("dark-mode", s.mode === "dark");
    root.classList.toggle("high-contrast", Boolean(s.highContrast));
    root.classList.toggle("blind-mode", Boolean(s.blindMode));
    root.classList.toggle("reduced-motion", Boolean(s.reducedMotion));
    root.classList.toggle("screen-reader", Boolean(s.screenReader));
    const cb = String(s.colorBlind || "none");
    root.classList.remove("cb-protanopia", "cb-deuteranopia", "cb-tritanopia");
    if (cb === "protanopia") root.classList.add("cb-protanopia");
    if (cb === "deuteranopia") root.classList.add("cb-deuteranopia");
    if (cb === "tritanopia") root.classList.add("cb-tritanopia");
  };

  const toggleRow = (on: boolean) => (on ? "border-emerald-400 bg-emerald-50" : `${BTN_IDLE}`);
  const hasProfile = (voice?.updatedAt ?? 0) > 0;

  return (
    <div className="mx-auto max-w-3xl py-2">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-3xl font-extrabold tracking-tight text-transparent">
            Accessibility &amp; Settings
          </h1>
          <p className="mt-1 text-slate-500">
            Make Sorum comfortable for everyone. Social, privacy, and AI voice settings below.
          </p>
        </div>
        {saved && (
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">
            Saved
          </span>
        )}
      </div>

      <div className="grid gap-6">
        <section className={CARD}>
          <h2 className="mb-4 text-xl font-bold text-navy">Theme</h2>
          <div className="flex flex-wrap gap-3">
            {[
              { key: "light", label: "☀️ Light" },
              { key: "dark", label: "🌙 Dark" },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => {
                  setMode(t.key);
                  save({ mode: t.key });
                }}
                className={`rounded-xl border px-4 py-2 font-semibold transition ${
                  mode === t.key
                    ? "border-blue-500 bg-blue-50 text-blue-700 ring-2 ring-blue-500/20"
                    : BTN_IDLE
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </section>

        <section className={CARD}>
          <h2 className="mb-4 text-xl font-bold text-navy">Font Size</h2>
          <div className="flex flex-wrap gap-3">
            {[0.85, 1, 1.15, 1.25, 1.35].map((s) => (
              <button
                key={s}
                onClick={() => {
                  setFontScale(s);
                  save({ fontScale: s });
                }}
                className={`rounded-xl border px-4 py-2 font-semibold transition ${
                  fontScale === s
                    ? "border-violet-500 bg-violet-50 text-violet-700 ring-2 ring-violet-500/20"
                    : BTN_IDLE
                }`}
              >
                {s === 0.85 ? "Small" : s === 1 ? "Normal" : s === 1.15 ? "Large" : s === 1.25 ? "XL" : "2XL"}
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-slate-400">
            Font size applies across the whole app, not just this page.
          </p>
        </section>

        <section className={CARD}>
          <h2 className="mb-4 text-xl font-bold text-navy">Color Blind Modes</h2>
          <div className="flex flex-wrap gap-3">
            {[
              { key: "none", label: "Normal" },
              { key: "protanopia", label: "Protanopia (Red-blind)" },
              { key: "deuteranopia", label: "Deuteranopia (Green-blind)" },
              { key: "tritanopia", label: "Tritanopia (Blue-blind)" },
            ].map((c) => (
              <button
                key={c.key}
                onClick={() => {
                  setColorBlind(c.key);
                  save({ colorBlind: c.key });
                }}
                className={`rounded-xl border px-4 py-2 font-semibold transition ${
                  colorBlind === c.key
                    ? "border-amber-500 bg-amber-50 text-amber-700 ring-2 ring-amber-500/20"
                    : BTN_IDLE
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </section>

        <section className={CARD}>
          <h2 className="mb-4 text-xl font-bold text-navy">Vision &amp; Motion</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {[
              {
                label: "Blind / Screen Reader Mode",
                desc: "Enhances focus indicators and announcements.",
                state: blindMode,
                set: setBlindMode,
                key: "blindMode",
              },
              {
                label: "High Contrast",
                desc: "Stronger borders and text contrast for low vision.",
                state: highContrast,
                set: setHighContrast,
                key: "highContrast",
              },
              {
                label: "Reduced Motion",
                desc: "Removes animations for vestibular comfort.",
                state: reducedMotion,
                set: setReducedMotion,
                key: "reducedMotion",
              },
              {
                label: "Screen Reader Tags",
                desc: "Adds aria-live regions to feed updates.",
                state: screenReader,
                set: setScreenReader,
                key: "screenReader",
              },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => {
                  t.set(!t.state);
                  save({ [t.key]: !t.state });
                }}
                className={`rounded-xl border p-4 text-left transition ${toggleRow(t.state)}`}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-800">{t.label}</span>
                  <span
                    className={`flex h-6 w-10 items-center rounded-full px-1 transition ${t.state ? "justify-end bg-emerald-500" : "justify-start bg-slate-300"}`}
                  >
                    <span className="h-4 w-4 rounded-full bg-white shadow" />
                  </span>
                </div>
                <p className="text-sm text-slate-500">{t.desc}</p>
              </button>
            ))}
          </div>
        </section>

        <section className={CARD}>
          <h2 className="mb-4 text-xl font-bold text-navy">Social &amp; Privacy</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <button
              onClick={() => {
                setReadReceipt(!readReceipt);
                save({ readReceipt: !readReceipt });
              }}
              className={`rounded-xl border p-4 text-left transition ${readReceipt ? "border-rose-400 bg-rose-50" : BTN_IDLE}`}
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="font-bold text-slate-800">Read Receipts</span>
                <span
                  className={`flex h-6 w-10 items-center rounded-full px-1 transition ${readReceipt ? "justify-end bg-rose-500" : "justify-start bg-slate-300"}`}
                >
                  <span className="h-4 w-4 rounded-full bg-white shadow" />
                </span>
              </div>
              <div className="text-sm text-slate-500">Others see if you have read their messages.</div>
            </button>
            <button
              onClick={() => {
                setGradeShow(!gradeShow);
                save({ gradeShow: !gradeShow });
              }}
              className={`rounded-xl border p-4 text-left transition ${gradeShow ? "border-violet-400 bg-violet-50" : BTN_IDLE}`}
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="font-bold text-slate-800">Grade Distinction</span>
                <span
                  className={`flex h-6 w-10 items-center rounded-full px-1 transition ${gradeShow ? "justify-end bg-violet-500" : "justify-start bg-slate-300"}`}
                >
                  <span className="h-4 w-4 rounded-full bg-white shadow" />
                </span>
              </div>
              <div className="text-sm text-slate-500">Show your grade on profile to other students.</div>
            </button>
          </div>
        </section>

        <section className="rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 to-blue-50 p-6 shadow-sm">
          <h2 className="mb-2 flex items-center gap-2 text-xl font-bold text-navy">
            Voice Profile
            <span className="rounded-full border border-violet-300 bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-700">
              AI Powered
            </span>
          </h2>
          <p className="mb-4 text-sm text-slate-600">
            Record samples of your voice. Our AI will synthesize your messages so students can hear them in
            your voice.
          </p>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <button
              onClick={() => (recording ? stopVoiceRecording() : startVoiceRecording())}
              className={`rounded-xl px-5 py-2.5 font-bold text-white transition ${recording ? "animate-pulse bg-rose-600" : "bg-violet-600 hover:bg-violet-500"}`}
            >
              {recording ? `Stop Recording (${voiceSeconds}s)` : "Record Voice Sample"}
            </button>
            {(!hasProfile || voiceDraft) && (
              <button
                disabled={voiceBusy || recording || !voiceDraft}
                onClick={createVoiceProfile}
                className={`rounded-xl px-5 py-2.5 font-bold transition ${
                  voiceDraft
                    ? "bg-emerald-500 text-white hover:bg-emerald-400"
                    : "bg-slate-200 text-slate-400"
                } disabled:opacity-60`}
              >
                {voiceBusy ? "Saving…" : "Create Voice Profile"}
              </button>
            )}
            <button
              onClick={toggleVoicePlayback}
              className={`rounded-xl border px-5 py-2.5 font-bold transition ${
                speaking
                  ? "border-rose-300 bg-rose-50 text-rose-600"
                  : "border-violet-300 bg-white text-violet-700 hover:bg-violet-50"
              }`}
            >
              {speaking ? "Stop Preview" : "Preview Voice"}
            </button>
            {hasProfile && (
              <button
                onClick={resetVoiceProfile}
                disabled={voiceBusy}
                className="text-xs font-semibold text-slate-500 underline-offset-2 hover:text-rose-600 hover:underline"
              >
                Delete voice profile
              </button>
            )}
          </div>

          {hasProfile && (
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(voice?.active)}
              disabled={voiceBusy}
              onClick={toggleVoiceActive}
              className={`mb-4 flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition ${
                voice?.active
                  ? "border-emerald-400 bg-emerald-50"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              } disabled:opacity-60`}
            >
              <span>
                <span className="block text-sm font-bold text-slate-800">
                  Use my voice in direct messages
                </span>
                <span className="block text-xs text-slate-500">
                  {voice?.active
                    ? "On — friends hear your recorded voice when they tap Listen."
                    : "Off — your messages play in the default Sorum voice."}
                </span>
              </span>
              <span
                className={`flex h-6 w-10 shrink-0 items-center rounded-full px-1 transition ${
                  voice?.active ? "justify-end bg-emerald-500" : "justify-start bg-slate-300"
                }`}
              >
                <span className="h-4 w-4 rounded-full bg-white shadow" />
              </span>
            </button>
          )}

          <p className="mb-3 text-xs font-medium text-slate-500">
            {recording
              ? "Recording… say something natural (up to 15 seconds)."
              : recorded || voiceSample
                ? "Sample ready. Preview it, then create your voice profile."
                : hasProfile && !voice?.active
                  ? "Your voice profile is saved but turned off. Your DMs use the default voice."
                  : voice?.active
                    ? "Your voice profile is active. Open any direct message and tap Listen to hear it."
                    : "No voice sample yet — record one or keep the default voice."}
          </p>

          {voiceError && (
            <p role="alert" className="mb-3 text-xs font-medium text-rose-600">
              {voiceError}
            </p>
          )}
          {voiceStatus && !voiceError && (
            <p className="mb-3 text-xs font-medium text-emerald-600">{voiceStatus}</p>
          )}

          <div className="grid gap-3 text-xs md:grid-cols-3">
            <div className="rounded-xl border border-violet-200 bg-white/80 p-3">
              <b>How it works</b>
              <br />
              Sorum samples your recording and uses it to read your direct messages aloud.
            </div>
            <div className="rounded-xl border border-violet-200 bg-white/80 p-3">
              <b>Private by design</b>
              <br />
              Voice playback is only available inside one-to-one chats — never on posts or the feed.
            </div>
            <div className="rounded-xl border border-violet-200 bg-white/80 p-3">
              <b>Try it</b>
              <br />
              &quot;{VOICE_SAMPLE_TEXT}&quot;
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Demo note: playback uses your browser&apos;s built-in speech engine with your saved pitch and
            speed signature. An external TTS provider (ElevenLabs/Azure) can be connected later without
            changing this interface.
          </p>
        </section>
      </div>
    </div>
  );
}
