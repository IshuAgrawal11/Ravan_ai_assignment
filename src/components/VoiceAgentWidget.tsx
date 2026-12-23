"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Mic,
  MicOff,
  Square,
  MessageSquareText,
  Sparkles,
  Loader2,
  RotateCcw,
  Volume2,
} from "lucide-react";
import { getCardFieldsStatus, voiceTools } from "@/lib/voiceTools";
import { NovaAvatar } from "@/components/NovaAvatar";
import { useStore } from "@/store/useStore";

type VoiceState =
  | "Idle"
  | "Connecting"
  | "Listening"
  | "Thinking"
  | "Speaking"
  | "Muted";

interface TranscriptEntry {
  id: string;
  speaker: "Nova" | "You";
  text: string;
}

interface ToolAction {
  type?: string;
  args?: Record<string, unknown>;
}

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  0: SpeechRecognitionAlternative;
}

interface SpeechRecognitionEvent extends Event {
  resultIndex?: number;
  results: ArrayLike<SpeechRecognitionResult>;
}

interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: Event & { error?: string }) => void) | null;
  onend: (() => void) | null;
}

const NOVA_GREETING =
  "Hi! I'm Nova from Ecity UAE. What product would you like to purchase or see today, and what is your budget in AED?";

function getSpeechRecognitionCtor():
  | (new () => SpeechRecognitionInstance)
  | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition;
}

function base64ToAudioUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || "audio/wav" });
  return URL.createObjectURL(blob);
}

export function VoiceAgentWidget() {
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname || "/");
  const [voiceState, setVoiceState] = useState<VoiceState>("Idle");
  const [showTranscript, setShowTranscript] = useState(false);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [interimText, setInterimText] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [commandInput, setCommandInput] = useState("");
  const [isRecordingFallback, setIsRecordingFallback] = useState(false);
  const [speechLang, setSpeechLang] = useState<"en-IN" | "hi-IN">("en-IN");
  const [mouthOpen, setMouthOpen] = useState(0);

  const speechLangRef = useRef<"en-IN" | "hi-IN">("en-IN");
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const fallbackLipTimerRef = useRef<ReturnType<typeof setInterval> | null>(
    null
  );

  useEffect(() => {
    speechLangRef.current = speechLang;
  }, [speechLang]);

  useEffect(() => {
    pathnameRef.current = pathname || "/";
  }, [pathname]);

  const voiceStateRef = useRef<VoiceState>("Idle");
  const clientTokenRef = useRef<string | null>(null);
  const tokenExpiresAtRef = useRef<number>(0);
  const sessionIdRef = useRef<string>("");
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const isSendingRef = useRef(false);
  const turnSeqRef = useRef(0);

  useEffect(() => {
    voiceStateRef.current = voiceState;
  }, [voiceState]);

  const ensureVoiceToken = useCallback(async (): Promise<string | null> => {
    if (
      clientTokenRef.current &&
      Date.now() < tokenExpiresAtRef.current - 15_000
    ) {
      return clientTokenRef.current;
    }
    try {
      const res = await fetch("/api/voice-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        clientToken?: string;
        expiresAt?: number;
        sessionId?: string;
      };
      if (!data.clientToken || !data.expiresAt) return null;
      clientTokenRef.current = data.clientToken;
      tokenExpiresAtRef.current = data.expiresAt;
      if (data.sessionId) sessionIdRef.current = data.sessionId;
      return data.clientToken;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript, interimText]);

  const appendTranscript = useCallback(
    (speaker: "Nova" | "You", text: string) => {
      setTranscript((prev) => [
        ...prev,
        { id: `${Date.now()}-${Math.random()}`, speaker, text },
      ]);
    },
    []
  );

  const stopLipSync = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (fallbackLipTimerRef.current !== null) {
      clearInterval(fallbackLipTimerRef.current);
      fallbackLipTimerRef.current = null;
    }
    setMouthOpen(0);
  }, []);

  const startFallbackLipPulse = useCallback(() => {
    stopLipSync();
    fallbackLipTimerRef.current = setInterval(() => {
      setMouthOpen(0.2 + Math.random() * 0.65);
    }, 110);
  }, [stopLipSync]);

  const stopAudioPlayback = useCallback(() => {
    stopLipSync();
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, [stopLipSync]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors
      }
      recognitionRef.current = null;
    }
    setInterimText("");
  }, []);

  const executeActions = useCallback(
    async (actions?: ToolAction[]): Promise<string | null> => {
      if (!Array.isArray(actions) || actions.length === 0) return null;
      let overrideSpokenReply: string | null = null;

      for (const action of actions) {
        if (!action || !action.type || action.type === "none") continue;
        const args = action.args || {};
        switch (action.type) {
          case "search_products":
            voiceTools.search_products(args);
            break;
          case "compare_products":
            voiceTools.compare_products(args);
            break;
          case "add_to_cart":
            voiceTools.add_to_cart(args);
            break;
          case "remove_from_cart":
            voiceTools.remove_from_cart({ ...args, confirmed: true });
            break;
          case "update_delivery_info":
            voiceTools.update_delivery_info(args, (path) => router.push(path));
            break;
          case "go_to_checkout":
            router.push("/checkout");
            break;
          case "go_to_payment":
            voiceTools.go_to_payment((path) => router.push(path));
            break;
          case "set_payment_method":
            voiceTools.set_payment_method(args);
            break;
          case "update_card_draft":
            voiceTools.update_card_draft(args);
            break;
          case "place_order": {
            const res = await voiceTools.place_order((path) => router.push(path));
            overrideSpokenReply = res.message;
            break;
          }
          default:
            break;
        }
      }
      return overrideSpokenReply;
    },
    [router]
  );

  // Ref for mutually recursive listening -> handleUserMessage -> speak -> listening
  const handleUserMessageRef = useRef<(text: string) => Promise<void>>(
    async () => {}
  );

  const startListening = useCallback(() => {
    if (typeof window === "undefined") return;
    if (voiceStateRef.current !== "Listening") return;

    const SpeechRec = getSpeechRecognitionCtor();
    if (!SpeechRec) {
      setErrorMsg(
        "Live mic streaming needs Chrome or Edge. You can still hold the mic button to record or type below."
      );
      return;
    }

    stopListening();

    const recognition = new SpeechRec();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = speechLangRef.current;

    let finalBuffer = "";
    let silenceTimer: ReturnType<typeof setTimeout> | null = null;

    const flushFinal = () => {
      if (silenceTimer) {
        clearTimeout(silenceTimer);
        silenceTimer = null;
      }
      const phrase = finalBuffer.trim();
      finalBuffer = "";
      setInterimText("");
      if (phrase && !isSendingRef.current) {
        void handleUserMessageRef.current(phrase);
      }
    };

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      if (voiceStateRef.current !== "Listening" || isSendingRef.current) {
        return;
      }
      let interim = "";
      const startIndex = event.resultIndex ?? 0;
      for (let i = startIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        const piece = res?.[0]?.transcript || "";
        if (res?.isFinal) {
          finalBuffer += ` ${piece}`;
        } else {
          interim += piece;
        }
      }
      setInterimText((finalBuffer + " " + interim).trim());

      if (finalBuffer.trim()) {
        if (silenceTimer) clearTimeout(silenceTimer);
        // Balanced ~650ms pause detection so Hindi/English shoppers aren't cut off mid-sentence
        silenceTimer = setTimeout(flushFinal, 650);
      }
    };

    recognition.onerror = (event) => {
      // Ignore transient silence/abort so onend restarts smoothly instead of stalling
      if (event.error === "no-speech" || event.error === "aborted") {
        return;
      }
      if (
        event.error === "not-allowed" ||
        event.error === "service-not-allowed"
      ) {
        setErrorMsg(
          "Microphone access was blocked. Allow microphone permission in your browser bar or type below."
        );
        setVoiceState("Muted");
        voiceStateRef.current = "Muted";
        stopListening();
      }
    };

    recognition.onend = () => {
      if (silenceTimer) {
        clearTimeout(silenceTimer);
        silenceTimer = null;
      }
      if (voiceStateRef.current === "Listening" && !isSendingRef.current) {
        setTimeout(() => {
          if (voiceStateRef.current === "Listening" && !isSendingRef.current) {
            try {
              recognition.start();
            } catch {
              // Ignore if already started
            }
          }
        }, 150);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      // Ignore start race
    }
  }, [stopListening]);

  const resumeListeningAfterSpeech = useCallback(() => {
    if (voiceStateRef.current === "Speaking") {
      setVoiceState("Listening");
      voiceStateRef.current = "Listening";
      startListening();
    }
  }, [startListening]);

  const fallbackBrowserSpeak = useCallback(
    (text: string) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        resumeListeningAfterSpeech();
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const isHindi = /[\u0900-\u097F]/.test(text);
      utterance.lang = isHindi ? "hi-IN" : "en-US";
      utterance.rate = 1.05;
      utterance.pitch = 1.0;
      const voices = window.speechSynthesis.getVoices();
      const preferred = isHindi
        ? voices.find((v) => v.lang.startsWith("hi")) ||
          voices.find((v) => v.name.includes("Lekha")) ||
          voices.find((v) => v.lang.startsWith("en-IN"))
        : voices.find((v) => v.name.includes("Google US English")) ||
          voices.find((v) => v.name.includes("Samantha")) ||
          voices.find((v) => v.name.includes("Ava")) ||
          voices.find((v) => v.name.includes("Allison")) ||
          voices.find((v) => v.name.includes("Google UK English Female")) ||
          voices.find((v) => v.lang.startsWith("en-US"));
      if (preferred) utterance.voice = preferred;
      utterance.onend = () => {
        stopLipSync();
        resumeListeningAfterSpeech();
      };
      utterance.onerror = () => {
        stopLipSync();
        resumeListeningAfterSpeech();
      };
      startFallbackLipPulse();
      window.speechSynthesis.speak(utterance);
    },
    [resumeListeningAfterSpeech, startFallbackLipPulse, stopLipSync]
  );

  const playNeuralAudio = useCallback(
    async (
      text: string,
      audioBase64?: string | null,
      audioMimeType?: string | null
    ) => {
      stopListening();
      stopAudioPlayback();
      setVoiceState("Speaking");
      voiceStateRef.current = "Speaking";

      let b64 = audioBase64 || null;
      let mime = audioMimeType || "audio/wav";

      // Play warm, sweet, natural Gemini neural TTS (Aoede) when no audio was attached
      if (!b64) {
        try {
          const token = await ensureVoiceToken();
          if (token) {
            const ttsRes = await fetch("/api/nova-tts", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Voice-Token": token,
              },
              body: JSON.stringify({ text }),
            });
            if (ttsRes.ok) {
              const ttsData = (await ttsRes.json()) as {
                audioBase64?: string | null;
                audioMimeType?: string | null;
              };
              b64 = ttsData.audioBase64 || null;
              mime = ttsData.audioMimeType || "audio/wav";
            }
          }
        } catch {
          b64 = null;
        }
      }

      if (voiceStateRef.current !== "Speaking") {
        return;
      }

      if (!b64) {
        fallbackBrowserSpeak(text);
        return;
      }

      try {
        const url = base64ToAudioUrl(b64, mime);
        audioUrlRef.current = url;
        const audio = new Audio(url);
        audioRef.current = audio;

        // Real-time Web Audio API lip-sync driven by speech frequency bins (2..32)
        try {
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext })
              .webkitAudioContext;
          if (!AudioCtx) throw new Error("AudioContext unavailable");
          const ctx = audioCtxRef.current ?? new AudioCtx();
          audioCtxRef.current = ctx;
          if (ctx.state === "suspended") {
            void ctx.resume().catch(() => {});
          }
          const src = ctx.createMediaElementSource(audio);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          analyser.smoothingTimeConstant = 0.5;
          src.connect(analyser);
          analyser.connect(ctx.destination);

          const bins = new Uint8Array(analyser.frequencyBinCount);
          const sample = () => {
            if (!audioRef.current) return;
            analyser.getByteFrequencyData(bins);
            let sum = 0;
            const end = Math.min(32, bins.length);
            for (let i = 2; i < end; i += 1) {
              sum += bins[i] ?? 0;
            }
            const avg = end > 2 ? sum / (end - 2) : 0;
            const normalized = Math.max(0, Math.min(1, (avg - 10) / 95));
            setMouthOpen(normalized);
            rafRef.current = requestAnimationFrame(sample);
          };
          rafRef.current = requestAnimationFrame(sample);
        } catch {
          startFallbackLipPulse();
        }

        audio.onended = () => {
          stopAudioPlayback();
          resumeListeningAfterSpeech();
        };
        audio.onerror = () => {
          stopAudioPlayback();
          fallbackBrowserSpeak(text);
        };
        await audio.play();
      } catch {
        stopAudioPlayback();
        fallbackBrowserSpeak(text);
      }
    },
    [
      fallbackBrowserSpeak,
      ensureVoiceToken,
      resumeListeningAfterSpeech,
      startFallbackLipPulse,
      stopAudioPlayback,
      stopListening,
    ]
  );

  const buildUiContext = useCallback((pathOverride?: string) => {
    const s = useStore.getState();
    const d = s.deliveryInfo;
    const filledDeliveryFields: string[] = [];
    const missingDeliveryFields: string[] = [];
    if (d.fullName.trim().length >= 2) filledDeliveryFields.push("fullName");
    else missingDeliveryFields.push("fullName");
    if (/^\+971\s?5[024568]\s?\d{3}\s?\d{4}$/.test(d.mobile.trim()))
      filledDeliveryFields.push("mobile");
    else missingDeliveryFields.push("mobile");
    if (d.emirate.trim().length > 0) filledDeliveryFields.push("emirate");
    else missingDeliveryFields.push("emirate");
    if (d.streetAddress.trim().length >= 5)
      filledDeliveryFields.push("streetAddress");
    else missingDeliveryFields.push("streetAddress");
    if (d.building.trim().length >= 1) filledDeliveryFields.push("building");
    else missingDeliveryFields.push("building");

    return {
      currentPath: pathOverride ?? pathnameRef.current,
      selectedProductId: s.selectedProductId,
      isCompareOpen: s.isCompareOpen,
      comparisonIds: s.comparisonIds,
      isCartOpen: s.isCartOpen,
      cartCount: s.cart.reduce((sum, i) => sum + i.quantity, 0),
      selectedCategory: s.selectedCategory,
      searchQuery: s.searchQuery,
      filledDeliveryFields,
      missingDeliveryFields,
      deliveryInfo: {
        fullName: d.fullName,
        mobile: d.mobile,
        emirate: d.emirate,
        streetAddress: d.streetAddress,
        building: d.building,
      },
      paymentMethod: s.paymentMethod,
      paymentMethodSelected: Boolean(s.paymentMethod),
      cardFieldsFilled: getCardFieldsStatus(s.cardDraft).cardFieldsFilled,
    };
  }, []);

  const syncUiContext = useCallback(
    async (pathOverride?: string) => {
      const token = clientTokenRef.current;
      if (!token || Date.now() >= tokenExpiresAtRef.current - 15_000) return;
      try {
        await fetch("/api/nova-context", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Voice-Token": token,
          },
          body: JSON.stringify({ uiContext: buildUiContext(pathOverride) }),
        });
      } catch {
        // Silent background sync — never interrupt conversation
      }
    },
    [buildUiContext]
  );

  // Sync immediately on route change
  useEffect(() => {
    void syncUiContext(pathname || "/");
  }, [pathname, syncUiContext]);

  // Sync silently (debounced 400ms) on drawer/modal/cart/checkout form changes
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const unsub = useStore.subscribe(() => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        void syncUiContext();
      }, 400);
    });
    return () => {
      if (timer) clearTimeout(timer);
      unsub();
    };
  }, [syncUiContext]);

  const handleUserMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || voiceStateRef.current === "Idle" || isSendingRef.current) {
        return;
      }

      isSendingRef.current = true;
      const myTurn = ++turnSeqRef.current;
      stopListening();
      stopAudioPlayback();
      setErrorMsg(null);
      appendTranscript("You", text);
      setVoiceState("Thinking");
      voiceStateRef.current = "Thinking";

      try {
        const token = await ensureVoiceToken();
        if (!token) {
          const fallback = "Your voice session expired. Please tap Ask Nova to reconnect.";
          appendTranscript("Nova", fallback);
          await playNeuralAudio(fallback, null, null);
          return;
        }

        const cartSnapshot = useStore.getState().cart.map((item) => ({
          id: item.product.id,
          quantity: item.quantity,
        }));

        const res = await fetch("/api/nova-chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Voice-Token": token,
          },
          body: JSON.stringify({
            message: text,
            cart: cartSnapshot,
            uiContext: buildUiContext(),
            // Return text + UI actions immediately; fetch warm Aoede TTS right after so UI never blocks
            withAudio: false,
          }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          reply?: string;
          actions?: ToolAction[];
          audioBase64?: string | null;
          audioMimeType?: string | null;
        };

        if (myTurn !== turnSeqRef.current) {
          return;
        }

        const overrideReply = await executeActions(data.actions);
        const reply =
          overrideReply ||
          data.reply ||
          "I'm here to help! What electronics can I show you?";
        appendTranscript("Nova", reply);
        await playNeuralAudio(reply, data.audioBase64, data.audioMimeType);
      } catch {
        if (myTurn === turnSeqRef.current) {
          const fallback =
            "Sorry, I had trouble connecting. Please check that the AgentScope server is running.";
          appendTranscript("Nova", fallback);
          await playNeuralAudio(fallback, null, null);
        }
      } finally {
        isSendingRef.current = false;
      }
    },
    [
      appendTranscript,
      buildUiContext,
      ensureVoiceToken,
      executeActions,
      playNeuralAudio,
      stopAudioPlayback,
      stopListening,
    ]
  );

  useEffect(() => {
    handleUserMessageRef.current = handleUserMessage;
  }, [handleUserMessage]);

  useEffect(() => {
    return () => {
      stopListening();
      stopAudioPlayback();
    };
  }, [stopAudioPlayback, stopListening]);

  const startSession = async () => {
    setErrorMsg(null);
    setVoiceState("Connecting");
    voiceStateRef.current = "Connecting";

    const token = await ensureVoiceToken();
    if (!token) {
      setVoiceState("Idle");
      voiceStateRef.current = "Idle";
      setErrorMsg("Unable to start voice session. Please try again.");
      return;
    }

    setShowTranscript(true);
    if (transcript.length === 0) {
      appendTranscript("Nova", NOVA_GREETING);
    }
    await playNeuralAudio(NOVA_GREETING, null, null);
  };

  const stopSession = () => {
    turnSeqRef.current += 1;
    isSendingRef.current = false;
    stopListening();
    stopAudioPlayback();
    setVoiceState("Idle");
    voiceStateRef.current = "Idle";
    setErrorMsg(null);
  };

  const resetConversation = async () => {
    turnSeqRef.current += 1;
    isSendingRef.current = false;
    stopListening();
    stopAudioPlayback();
    setTranscript([]);
    setInterimText("");
    setErrorMsg(null);
    try {
      const oldToken = clientTokenRef.current;
      if (oldToken) {
        await fetch("/api/nova-reset", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Voice-Token": oldToken,
          },
          body: JSON.stringify({}),
        });
      }
    } catch {
      // Ignore reset errors
    }
    clientTokenRef.current = null;
    tokenExpiresAtRef.current = 0;
    if (voiceStateRef.current !== "Idle") {
      await ensureVoiceToken();
      appendTranscript("Nova", NOVA_GREETING);
      await playNeuralAudio(NOVA_GREETING, null, null);
    }
  };

  // Barge-in / toggle mic
  const handleMicOrOrbClick = () => {
    if (voiceState === "Idle") {
      void startSession();
      return;
    }
    if (voiceState === "Speaking") {
      // Interrupt Nova immediately and listen like Alexa!
      stopAudioPlayback();
      setVoiceState("Listening");
      voiceStateRef.current = "Listening";
      startListening();
      return;
    }
    if (voiceState === "Muted") {
      setVoiceState("Listening");
      voiceStateRef.current = "Listening";
      startListening();
      return;
    }
    if (voiceState === "Listening") {
      // If browser lacks Web Speech API, support click-to-record fallback
      if (!getSpeechRecognitionCtor()) {
        void toggleFallbackRecording();
        return;
      }
      turnSeqRef.current += 1;
      stopListening();
      setVoiceState("Muted");
      voiceStateRef.current = "Muted";
    }
  };

  const toggleFallbackRecording = async () => {
    if (isRecordingFallback && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecordingFallback(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      recordedChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(recordedChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        const form = new FormData();
        form.append("audio", blob, "voice.webm");
        setVoiceState("Thinking");
        voiceStateRef.current = "Thinking";
        try {
          const token = await ensureVoiceToken();
          if (!token) {
            setVoiceState("Listening");
            voiceStateRef.current = "Listening";
            return;
          }
          const r = await fetch("/api/nova-transcribe", {
            method: "POST",
            headers: { "X-Voice-Token": token },
            body: form,
          });
          const d = (await r.json()) as { text?: string };
          if (d.text) {
            await handleUserMessage(d.text);
          } else {
            setVoiceState("Listening");
            voiceStateRef.current = "Listening";
          }
        } catch {
          setVoiceState("Listening");
          voiceStateRef.current = "Listening";
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingFallback(true);
    } catch {
      setErrorMsg("Microphone permission denied.");
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = commandInput.trim();
    if (!text || voiceState === "Idle") return;
    setCommandInput("");
    void handleUserMessage(text);
  };

  const isActive = voiceState !== "Idle";

  const orbClasses =
    voiceState === "Listening"
      ? "bg-gradient-to-tr from-cyan-400 via-blue-500 to-indigo-500 ring-4 ring-cyan-300/60 animate-pulse"
      : voiceState === "Speaking"
      ? "bg-gradient-to-tr from-blue-500 via-cyan-300 to-sky-500 ring-4 ring-blue-300/70 shadow-lg shadow-cyan-400/50"
      : voiceState === "Thinking"
      ? "bg-gradient-to-tr from-indigo-600 via-violet-500 to-cyan-400 animate-spin"
      : voiceState === "Muted"
      ? "bg-amber-500"
      : "bg-gradient-to-tr from-blue-700 to-cyan-500";

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {showTranscript && (
        <div className="w-80 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl sm:w-96">
          <div className="flex items-center justify-between bg-gradient-to-r from-slate-900 via-blue-900 to-cyan-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className={`h-3 w-3 rounded-full ${orbClasses}`} />
              <div>
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                  <span className="text-sm font-bold leading-none">
                    Nova • Ecity Voice
                  </span>
                </div>
                <span className="text-[10px] text-cyan-200/80">
                  Powered by AgentScope
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const next = speechLangRef.current === "en-IN" ? "hi-IN" : "en-IN";
                  speechLangRef.current = next;
                  setSpeechLang(next);
                  if (voiceStateRef.current === "Listening") {
                    startListening();
                  }
                }}
                className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-cyan-100 hover:bg-white/25"
                title="Switch speech recognition language (EN / हिंदी)"
                aria-label="Switch speech recognition language"
              >
                {speechLang === "hi-IN" ? "हिंदी" : "EN"}
              </button>
              <button
                type="button"
                onClick={resetConversation}
                className="rounded-full p-1 text-cyan-100 hover:bg-white/15"
                title="Reset conversation"
                aria-label="Reset conversation"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold">
                {voiceState}
              </span>
            </div>
          </div>

          {/* Animated Real-Time Lip-Sync Avatar Stage */}
          <div className="flex flex-col items-center justify-center border-b border-slate-200 bg-gradient-to-b from-slate-50 to-white py-3">
            <NovaAvatar mouthOpen={mouthOpen} state={voiceState} size={96} />
          </div>

          <div className="max-h-72 space-y-2.5 overflow-y-auto bg-slate-50/60 p-4 text-xs">
            {transcript.length === 0 ? (
              <p className="text-slate-400">
                Tap Ask Nova and speak naturally — just like Alexa.
              </p>
            ) : (
              transcript.map((entry) => (
                <div
                  key={entry.id}
                  className={`rounded-2xl px-3 py-2 shadow-sm ${
                    entry.speaker === "Nova"
                      ? "mr-6 border border-slate-200 bg-white text-slate-800"
                      : "ml-6 bg-blue-700 text-white"
                  }`}
                >
                  <span className="flex items-center gap-1 text-[10px] font-bold uppercase opacity-70">
                    {entry.speaker === "Nova" && (
                      <Volume2 className="h-3 w-3 text-cyan-600" />
                    )}
                    {entry.speaker}
                  </span>
                  <p className="mt-0.5 leading-relaxed">{entry.text}</p>
                </div>
              ))
            )}

            {interimText && (
              <div className="ml-6 rounded-2xl border border-dashed border-cyan-400 bg-cyan-50 px-3 py-2 text-cyan-900">
                <span className="block text-[10px] font-bold uppercase text-cyan-700">
                  Listening...
                </span>
                <p className="mt-0.5 italic">{interimText}</p>
              </div>
            )}

            {voiceState === "Thinking" && (
              <div className="mr-10 flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-600" />
                <span>Nova is thinking...</span>
              </div>
            )}
            <div ref={scrollEndRef} />
          </div>

          {isActive && (
            <form
              onSubmit={handleFormSubmit}
              className="flex gap-2 border-t border-slate-200 bg-white p-2.5"
            >
              <input
                type="text"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                placeholder="Speak naturally or type here..."
                className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-cyan-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={voiceState === "Thinking"}
                className="rounded-xl bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                Send
              </button>
            </form>
          )}
        </div>
      )}

      {errorMsg && (
        <div className="max-w-xs rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 shadow">
          {errorMsg}
        </div>
      )}

      <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white/95 p-1.5 shadow-2xl backdrop-blur">
        <button
          type="button"
          onClick={() => setShowTranscript((v) => !v)}
          className="rounded-full p-2.5 text-slate-600 hover:bg-slate-100"
          aria-label="Toggle live transcript"
          title="Toggle Transcript"
        >
          <MessageSquareText className="h-4 w-4" />
        </button>

        {isActive && (
          <>
            <button
              type="button"
              onClick={handleMicOrOrbClick}
              className={`rounded-full p-2.5 transition ${
                voiceState === "Muted"
                  ? "bg-amber-100 text-amber-800"
                  : voiceState === "Listening"
                  ? "bg-cyan-100 text-cyan-800"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
              aria-label={
                voiceState === "Speaking"
                  ? "Interrupt and speak"
                  : voiceState === "Muted"
                  ? "Unmute"
                  : "Mute"
              }
              title={
                voiceState === "Speaking"
                  ? "Tap to interrupt Nova"
                  : voiceState === "Muted"
                  ? "Unmute"
                  : "Mute"
              }
            >
              {voiceState === "Muted" ? (
                <MicOff className="h-4 w-4" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={stopSession}
              className="rounded-full bg-rose-600 p-2.5 text-white hover:bg-rose-700"
              aria-label="Stop voice session"
              title="Quick Stop"
            >
              <Square className="h-4 w-4 fill-current" />
            </button>
          </>
        )}

        {!isActive ? (
          <button
            type="button"
            onClick={startSession}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-slate-900 via-blue-700 to-cyan-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:opacity-95"
          >
            <Mic className="h-4 w-4" />
            Ask Nova
          </button>
        ) : (
          <button
            type="button"
            onClick={handleMicOrOrbClick}
            className="inline-flex items-center gap-2 pr-3 pl-1 text-xs font-semibold text-slate-800"
            title={
              voiceState === "Speaking"
                ? "Tap to interrupt and talk"
                : "Voice status"
            }
          >
            <span className={`h-6 w-6 rounded-full ${orbClasses}`} />
            <span>
              {voiceState === "Speaking" ? "Speaking (tap to talk)" : voiceState}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
