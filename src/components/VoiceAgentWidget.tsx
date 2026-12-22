"use client";

import { useState, useRef, useEffect, useCallback, useId } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Room,
  RoomEvent,
  Track,
  type RemoteParticipant,
  type RemoteTrack,
  type RemoteTrackPublication,
  type TranscriptionSegment,
  type Participant,
  type RpcInvocationData,
} from "livekit-client";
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
import {
  buildCompactUiStateSnapshot,
  voiceTools,
  type VoiceToolResult,
} from "@/lib/voiceTools";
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

const CLIENT_TOOL_NAMES = [
  "search_products",
  "compare_products",
  "add_to_cart",
  "remove_from_cart",
  "update_delivery_info",
  "get_checkout_status",
  "go_to_checkout",
  "go_to_payment",
  "set_payment_method",
  "update_card_draft",
  "place_order",
] as const;

type ClientToolName = (typeof CLIENT_TOOL_NAMES)[number];

function normalizeToolArgs(
  toolName: ClientToolName,
  raw: unknown
): Record<string, unknown> {
  if (!raw || typeof raw !== "object") return {};
  const obj = raw as Record<string, unknown>;

  switch (toolName) {
    case "search_products":
      return {
        query: obj.query,
        category: obj.category,
        maxPriceAed: obj.maxPriceAed ?? obj.max_price_aed,
      };
    case "compare_products":
      return {
        productIds: obj.productIds ?? obj.product_ids,
      };
    case "add_to_cart":
      return {
        productId: obj.productId ?? obj.product_id,
        quantity: obj.quantity,
      };
    case "remove_from_cart":
      return {
        productId: obj.productId ?? obj.product_id,
        confirmed: obj.confirmed,
      };
    case "update_delivery_info":
      return {
        fullName: obj.fullName ?? obj.full_name,
        phone: obj.phone ?? obj.mobile,
        emirate: obj.emirate,
        address: obj.address ?? obj.streetAddress ?? obj.street_address,
        building: obj.building ?? obj.apartment,
      };
    case "get_checkout_status":
    case "go_to_checkout":
    case "go_to_payment":
      return {};
    case "set_payment_method":
      return {
        method: obj.method ?? obj.paymentMethod ?? obj.payment_method,
      };
    case "update_card_draft":
      return {
        nameOnCard: obj.nameOnCard ?? obj.name_on_card,
        cardNumber: obj.cardNumber ?? obj.card_number,
        expiry: obj.expiry,
        cvv: obj.cvv,
      };
    case "place_order":
      return {
        confirmed: obj.confirmed,
      };
  }
}

interface NovaAvatarProps {
  state: VoiceState;
  mouthOpen: number;
  blinking: boolean;
  size?: number;
}

function NovaAvatar({ state, mouthOpen, blinking, size = 36 }: NovaAvatarProps) {
  const glowId = useId();
  const isActuallyTalking = mouthOpen > 0.04;
  const isSpeaking = state === "Speaking" || isActuallyTalking;
  const isListening = state === "Listening" && !isActuallyTalking;
  const isThinking = (state === "Thinking" || state === "Connecting") && !isActuallyTalking;
  const isMuted = state === "Muted" && !isActuallyTalking;

  const ringClass = isSpeaking
    ? "ring-2 ring-cyan-300/90 shadow-md shadow-cyan-400/50"
    : isListening
    ? "ring-2 ring-cyan-400/80 animate-pulse"
    : isThinking
    ? "ring-2 ring-violet-400/80 animate-pulse"
    : isMuted
    ? "ring-2 ring-amber-400/80"
    : "ring-1 ring-white/30";

  // Smooth mouth openness driven directly by live AnalyserNode amplitude (0..1)
  const clamped = Math.max(0, Math.min(1, isSpeaking ? mouthOpen : 0));
  const mouthRx = 4.2 + clamped * 2.6;
  const mouthRy = isSpeaking ? 1.1 + clamped * 4.8 : 1.0;

  // Eye height for subtle natural blinking and calm muted state
  const eyeRy = blinking ? 0.45 : isMuted ? 1.1 : 2.1;
  const eyeY = isThinking ? 15.2 : 16;

  // Expressive glow accent color
  const accentColor = isMuted
    ? "#fbbf24"
    : isThinking
    ? "#c4b5fd"
    : isSpeaking
    ? "#67e8f9"
    : "#38bdf8";

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-full bg-gradient-to-br from-slate-900 via-blue-800 to-cyan-600 transition-shadow duration-150 ${ringClass}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 40 40"
        width={size}
        height={size}
        className="block h-full w-full"
      >
        <defs>
          <radialGradient id={glowId} cx="50%" cy="40%" r="55%">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.45" />
            <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Ambient glow */}
        <circle cx="20" cy="20" r="19" fill={`url(#${glowId})`} />

        {/* Subtle AI headset / ear arcs */}
        <path
          d="M 8 20 A 12 12 0 0 1 32 20"
          fill="none"
          stroke={accentColor}
          strokeOpacity="0.55"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <rect x="6.5" y="18" width="2.4" height="5.5" rx="1.2" fill={accentColor} opacity="0.8" />
        <rect x="31.1" y="18" width="2.4" height="5.5" rx="1.2" fill={accentColor} opacity="0.8" />

        {/* Stylized visor/face */}
        <rect
          x="10"
          y="10.5"
          width="20"
          height="19"
          rx="8.5"
          fill="#0f172a"
          stroke={accentColor}
          strokeOpacity="0.65"
          strokeWidth="1.2"
        />

        {/* Eyes */}
        <ellipse
          cx="15.5"
          cy={eyeY}
          rx="2.1"
          ry={eyeRy}
          fill="#e0f2fe"
        />
        <ellipse
          cx="24.5"
          cy={eyeY}
          rx="2.1"
          ry={eyeRy}
          fill="#e0f2fe"
        />

        {/* Real-time lip-sync mouth */}
        {isSpeaking ? (
          <ellipse
            cx="20"
            cy="24.2"
            rx={mouthRx}
            ry={mouthRy}
            fill={accentColor}
          />
        ) : isListening ? (
          <path
            d="M 15.5 23.6 Q 20 26.2 24.5 23.6"
            fill="none"
            stroke="#bae6fd"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        ) : isThinking ? (
          <g fill="#c4b5fd">
            <circle cx="16.5" cy="24" r="1.1" />
            <circle cx="20" cy="24" r="1.1" />
            <circle cx="23.5" cy="24" r="1.1" />
          </g>
        ) : isMuted ? (
          <line
            x1="16"
            y1="24"
            x2="24"
            y2="24"
            stroke="#fcd34d"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M 16 23.5 Q 20 25.4 24 23.5"
            fill="none"
            stroke="#e0f2fe"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.9"
          />
        )}
      </svg>
    </div>
  );
}

export function VoiceAgentWidget() {
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname || "/");
  const [voiceState, setVoiceState] = useState<VoiceState>("Idle");
  const [showTranscript, setShowTranscript] = useState(false);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mouthOpen, setMouthOpen] = useState(0);
  const [isBlinking, setIsBlinking] = useState(false);

  const roomRef = useRef<Room | null>(null);
  const audioContainerRef = useRef<HTMLDivElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const isMutedRef = useRef(false);
  const isConnectingRef = useRef(false);
  const seenSegmentsRef = useRef<Map<string, number>>(new Map());

  // Web Audio lip-sync analyzer refs
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const smoothMouthRef = useRef(0);

  // Subtle natural blinking loop
  useEffect(() => {
    let blinkTimeout: ReturnType<typeof setTimeout> | null = null;
    let openTimeout: ReturnType<typeof setTimeout> | null = null;

    const scheduleBlink = () => {
      const delay = 2800 + Math.random() * 2800;
      blinkTimeout = setTimeout(() => {
        setIsBlinking(true);
        openTimeout = setTimeout(() => {
          setIsBlinking(false);
          scheduleBlink();
        }, 120);
      }, delay);
    };

    scheduleBlink();
    return () => {
      if (blinkTimeout) clearTimeout(blinkTimeout);
      if (openTimeout) clearTimeout(openTimeout);
    };
  }, []);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript]);

  useEffect(() => {
    pathnameRef.current = pathname || "/";
  }, [pathname]);

  const publishLiveUiState = useCallback((pathOverride?: string) => {
    const room = roomRef.current;
    if (!room || room.state !== "connected") return;
    try {
      const snapshot = buildCompactUiStateSnapshot(
        pathOverride ?? pathnameRef.current
      );
      const bytes = new TextEncoder().encode(
        JSON.stringify({ type: "ui_state_sync", state: snapshot })
      );
      void room.localParticipant
        .publishData(bytes, { reliable: true, topic: "ecity_ui_state" })
        .catch(() => {});
    } catch {
      // Ignore transient publish errors
    }
  }, []);

  // Push route changes immediately while connected
  useEffect(() => {
    publishLiveUiState(pathname || "/");
  }, [pathname, publishLiveUiState]);

  // Push form/cart/payment edits (debounced 300ms) while connected
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = useStore.subscribe(() => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        publishLiveUiState();
      }, 300);
    });
    return () => {
      if (timer) clearTimeout(timer);
      unsubscribe();
    };
  }, [publishLiveUiState]);

  const stopLipSync = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // Ignore disconnect error
      }
      sourceNodeRef.current = null;
    }
    if (analyserRef.current) {
      try {
        analyserRef.current.disconnect();
      } catch {
        // Ignore disconnect error
      }
      analyserRef.current = null;
    }
    if (audioCtxRef.current) {
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      if (ctx.state !== "closed") {
        void ctx.close().catch(() => {});
      }
    }
    smoothMouthRef.current = 0;
    setMouthOpen(0);
  }, []);

  const startLipSync = useCallback(
    (mediaStreamTrack: MediaStreamTrack) => {
      stopLipSync();
      if (typeof window === "undefined") return;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      try {
        const ctx = audioCtxRef.current ?? new AudioCtx();
        const stream = new MediaStream([mediaStreamTrack]);
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.4;
        source.connect(analyser);

        audioCtxRef.current = ctx;
        sourceNodeRef.current = source;
        analyserRef.current = analyser;

        if (ctx.state === "suspended") {
          void ctx.resume().catch(() => {});
        }

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          const currentAnalyser = analyserRef.current;
          if (!currentAnalyser) return;
          currentAnalyser.getByteFrequencyData(dataArray);

          // Focus on speech frequency bins (low-mid range) for crisp lip-sync
          let sum = 0;
          const bins = Math.min(32, dataArray.length);
          for (let i = 1; i < bins; i += 1) {
            sum += dataArray[i] ?? 0;
          }
          const avg = bins > 1 ? sum / (bins - 1) : 0;
          const normalized = Math.min(1, Math.max(0, (avg - 6) / 72));

          // Fast attack, smooth release for syllable-accurate mouth motion
          const prev = smoothMouthRef.current;
          const lerp = normalized > prev ? 0.55 : 0.24;
          const next = prev + (normalized - prev) * lerp;
          smoothMouthRef.current = next;
          setMouthOpen(next);

          // Keep state badge in sync with actual live audio energy (unless muted)
          if (!isMutedRef.current) {
            if (next > 0.06) {
              setVoiceState((cur) => (cur === "Speaking" ? cur : "Speaking"));
            } else if (next < 0.025) {
              setVoiceState((cur) => (cur === "Speaking" ? "Listening" : cur));
            }
          }

          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
      } catch {
        // Fallback silently if Web Audio isn't available
      }
    },
    [stopLipSync]
  );

  const upsertTranscript = useCallback(
    (id: string, speaker: "Nova" | "You", text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      setTranscript((prev) => {
        const idx = seenSegmentsRef.current.get(id);
        if (idx !== undefined && prev[idx]) {
          const next = [...prev];
          next[idx] = { id, speaker, text: trimmed };
          return next;
        }
        const nextIdx = prev.length;
        seenSegmentsRef.current.set(id, nextIdx);
        return [...prev, { id, speaker, text: trimmed }];
      });
    },
    []
  );

  const runClientTool = useCallback(
    async (
      toolName: ClientToolName,
      rawArgs: unknown
    ): Promise<VoiceToolResult> => {
      const args = normalizeToolArgs(toolName, rawArgs);
      switch (toolName) {
        case "search_products":
          return voiceTools.search_products(args);
        case "compare_products":
          return voiceTools.compare_products(args);
        case "add_to_cart":
          return voiceTools.add_to_cart(args);
        case "remove_from_cart":
          return voiceTools.remove_from_cart(args);
        case "update_delivery_info":
          return voiceTools.update_delivery_info(args);
        case "get_checkout_status":
          return voiceTools.get_checkout_status(pathnameRef.current);
        case "go_to_checkout":
          router.push("/checkout");
          return {
            ok: true,
            message:
              "Opened checkout page. Check get_checkout_status and ask specifically for any missing mandatory delivery fields (fullName, +971 mobile, emirate, streetAddress, building).",
          };
        case "go_to_payment":
          return voiceTools.go_to_payment((path) => router.push(path));
        case "set_payment_method":
          return voiceTools.set_payment_method(args);
        case "update_card_draft":
          return voiceTools.update_card_draft(args);
        case "place_order":
          return await voiceTools.place_order(args, (path) =>
            router.push(path)
          );
      }
    },
    [router]
  );

  const clearAudioElements = useCallback(() => {
    if (!audioContainerRef.current) return;
    while (audioContainerRef.current.firstChild) {
      audioContainerRef.current.removeChild(audioContainerRef.current.firstChild);
    }
  }, []);

  const stopSession = useCallback(async () => {
    isConnectingRef.current = false;
    stopLipSync();
    const room = roomRef.current;
    roomRef.current = null;
    if (room) {
      try {
        await room.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    clearAudioElements();
    isMutedRef.current = false;
    setVoiceState("Idle");
    setErrorMsg(null);
  }, [clearAudioElements, stopLipSync]);

  useEffect(() => {
    return () => {
      void stopSession();
    };
  }, [stopSession]);

  const startSession = async () => {
    if (voiceState !== "Idle" || isConnectingRef.current) return;
    isConnectingRef.current = true;
    setErrorMsg(null);
    setShowTranscript(true);
    setVoiceState("Connecting");

    try {
      const res = await fetch("/api/voice-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      const data = (await res.json().catch(() => ({}))) as {
        livekitUrl?: string;
        accessToken?: string;
        error?: string;
      };

      if (!res.ok || !data.livekitUrl || !data.accessToken) {
        isConnectingRef.current = false;
        setVoiceState("Idle");
        setErrorMsg(
          data.error || "Unable to start voice session. Please try again."
        );
        return;
      }

      // Low-latency LiveKit configuration with echo cancellation for natural barge-in
      const room = new Room({
        adaptiveStream: true,
        dynacast: true,
        audioCaptureDefaults: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        disconnectOnPageLeave: true,
      });
      roomRef.current = room;

      // Register fast Zod-validated LiveKit RPC handlers with safety timeout
      for (const toolName of CLIENT_TOOL_NAMES) {
        room.localParticipant.registerRpcMethod(
          toolName,
          async (rpcData: RpcInvocationData) => {
            let parsedPayload: unknown = {};
            try {
              parsedPayload = rpcData.payload ? JSON.parse(rpcData.payload) : {};
            } catch {
              return JSON.stringify({
                ok: false,
                message: "Invalid JSON payload.",
              });
            }
            const safetyTimer = setTimeout(() => {
              setVoiceState(isMutedRef.current ? "Muted" : "Listening");
            }, 10_000);
            try {
              const result = await runClientTool(toolName, parsedPayload);
              publishLiveUiState();
              return JSON.stringify(result);
            } catch {
              return JSON.stringify({
                ok: false,
                message: "Unable to complete that action right now.",
              });
            } finally {
              clearTimeout(safetyTimer);
            }
          }
        );
      }

      // Attach incoming remote audio track instantly + drive Web Audio lip-sync
      room.on(
        RoomEvent.TrackSubscribed,
        (
          track: RemoteTrack,
          _publication: RemoteTrackPublication,
          _participant: RemoteParticipant
        ) => {
          if (track.kind === Track.Kind.Audio && audioContainerRef.current) {
            const el = track.attach();
            el.autoplay = true;
            if (el instanceof HTMLAudioElement) {
              el.preload = "auto";
            }
            el.setAttribute("playsinline", "true");
            audioContainerRef.current.appendChild(el);
            if (track.mediaStreamTrack) {
              startLipSync(track.mediaStreamTrack);
            }
          }
        }
      );

      room.on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack) => {
        track.detach().forEach((el) => el.remove());
        if (track.kind === Track.Kind.Audio) {
          stopLipSync();
        }
      });

      // Fallback listener for DataChannel tool-call events (verified remote sender only)
      room.on(
        RoomEvent.DataReceived,
        (payload: Uint8Array, participant?: RemoteParticipant) => {
          if (
            !participant ||
            participant.identity === room.localParticipant.identity
          ) {
            return;
          }
          try {
            const text = new TextDecoder().decode(payload);
            const msg = JSON.parse(text) as {
              type?: string;
              name?: string;
              tool?: string;
              function?: string;
              args?: unknown;
              arguments?: unknown;
              parameters?: unknown;
            };
            const candidate = msg.name || msg.tool || msg.function || msg.type;
            if (
              candidate &&
              (CLIENT_TOOL_NAMES as readonly string[]).includes(candidate)
            ) {
              const rawArgs = msg.args ?? msg.arguments ?? msg.parameters ?? {};
              const parsedArgs =
                typeof rawArgs === "string" ? JSON.parse(rawArgs) : rawArgs;
              void runClientTool(candidate as ClientToolName, parsedArgs);
            }
          } catch {
            // Ignore non-JSON or unrelated data channel frames
          }
        }
      );

      // Live captions via LiveKit transcription events
      room.on(
        RoomEvent.TranscriptionReceived,
        (segments: TranscriptionSegment[], participant?: Participant) => {
          const isLocal =
            participant?.identity === room.localParticipant.identity;
          const speaker: "Nova" | "You" = isLocal ? "You" : "Nova";
          for (const seg of segments) {
            upsertTranscript(seg.id, speaker, seg.text);
          }
        }
      );

      room.on(RoomEvent.ActiveSpeakersChanged, (speakers: Participant[]) => {
        if (isMutedRef.current) {
          setVoiceState("Muted");
          return;
        }
        const agentSpeaking = speakers.some(
          (p) => p.identity !== room.localParticipant.identity
        );
        setVoiceState(agentSpeaking ? "Speaking" : "Listening");
      });

      room.on(RoomEvent.Disconnected, () => {
        stopLipSync();
        clearAudioElements();
        roomRef.current = null;
        isMutedRef.current = false;
        isConnectingRef.current = false;
        setVoiceState("Idle");
      });

      await room.connect(data.livekitUrl, data.accessToken, {
        autoSubscribe: true,
      });
      isConnectingRef.current = false;
      publishLiveUiState(pathnameRef.current);

      try {
        await room.startAudio();
        if (audioCtxRef.current && audioCtxRef.current.state === "suspended") {
          await audioCtxRef.current.resume().catch(() => {});
        }
      } catch {
        // Browser may defer audio unlock until next interaction
      }

      try {
        await room.localParticipant.setMicrophoneEnabled(true, {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        });
        isMutedRef.current = false;
        setVoiceState("Listening");
      } catch (micErr) {
        isMutedRef.current = true;
        setVoiceState("Muted");
        const errName = micErr instanceof Error ? micErr.name : "";
        if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
          setErrorMsg(
            "Microphone access is blocked. Allow microphone permission in your browser bar, then click Unmute."
          );
        } else if (errName === "NotFoundError" || errName === "DevicesNotFoundError") {
          setErrorMsg(
            "No microphone detected. Connect a microphone and click Unmute."
          );
        } else if (errName === "NotReadableError") {
          setErrorMsg(
            "Your microphone is busy in another app. Close it and click Unmute."
          );
        } else {
          setErrorMsg(
            "Connected to Nova, but couldn't enable your microphone. Allow mic access and click Unmute."
          );
        }
      }
    } catch (err) {
      isConnectingRef.current = false;
      await stopSession();
      const raw = err instanceof Error ? err.message.toLowerCase() : "";
      if (raw.includes("cancelled") || raw.includes("canceled")) {
        setErrorMsg("Voice session was closed while connecting. Please try again.");
      } else if (raw.includes("timeout") || raw.includes("pc connection")) {
        setErrorMsg(
          "Voice connection timed out (firewall or UDP/WebRTC blocked). Please try again."
        );
      } else {
        setErrorMsg(
          "Unable to connect to the voice room. Check your network and try again."
        );
      }
    }
  };

  const resetConversation = async () => {
    setTranscript([]);
    seenSegmentsRef.current.clear();
    setErrorMsg(null);
    if (voiceState !== "Idle") {
      await stopSession();
      await startSession();
    }
  };

  const handleMicOrOrbClick = async () => {
    if (voiceState === "Idle") {
      await startSession();
      return;
    }
    const room = roomRef.current;
    if (!room) return;
    try {
      const nextMuted = !isMutedRef.current;
      await room.localParticipant.setMicrophoneEnabled(!nextMuted, {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      });
      isMutedRef.current = nextMuted;
      setVoiceState(nextMuted ? "Muted" : "Listening");
    } catch {
      setErrorMsg("Unable to update microphone state.");
    }
  };

  const isActive = voiceState !== "Idle";

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {/* Hidden container for LiveKit remote audio playback */}
      <div ref={audioContainerRef} className="hidden" aria-hidden="true" />

      {showTranscript && (
        <div className="w-80 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl sm:w-96">
          <div className="flex items-center justify-between bg-gradient-to-r from-slate-900 via-blue-900 to-cyan-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <NovaAvatar
                state={voiceState}
                mouthOpen={mouthOpen}
                blinking={isBlinking}
                size={40}
              />
              <div>
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                  <span className="text-sm font-bold leading-none">
                    Nova • Ecity Voice
                  </span>
                </div>
                <span className="text-[10px] text-cyan-200/80">
                  Powered by Ravan.ai
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void resetConversation()}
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

          <div className="max-h-72 space-y-2.5 overflow-y-auto bg-slate-50/60 p-4 text-xs">
            {transcript.length === 0 ? (
              <p className="text-slate-400">
                {voiceState === "Connecting"
                  ? "Connecting to Nova..."
                  : "Tap Ask Nova and speak naturally — interrupt anytime."}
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

            {voiceState === "Thinking" && (
              <div className="mr-10 flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-600" />
                <span>Nova is thinking...</span>
              </div>
            )}
            <div ref={scrollEndRef} />
          </div>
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
              onClick={() => void handleMicOrOrbClick()}
              className={`rounded-full p-2.5 transition ${
                voiceState === "Muted"
                  ? "bg-amber-100 text-amber-800"
                  : voiceState === "Listening"
                  ? "bg-cyan-100 text-cyan-800"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
              aria-label={voiceState === "Muted" ? "Unmute" : "Mute"}
              title={voiceState === "Muted" ? "Unmute" : "Mute"}
            >
              {voiceState === "Muted" ? (
                <MicOff className="h-4 w-4" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => void stopSession()}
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
            onClick={() => void startSession()}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-slate-900 via-blue-700 to-cyan-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:opacity-95"
          >
            <Mic className="h-4 w-4" />
            Ask Nova
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void handleMicOrOrbClick()}
            className="inline-flex items-center gap-2 pr-3 pl-1 text-xs font-semibold text-slate-800"
            title={voiceState === "Muted" ? "Unmute" : "Mute"}
          >
            <NovaAvatar
              state={voiceState}
              mouthOpen={mouthOpen}
              blinking={isBlinking}
              size={30}
            />
            <span>{voiceState}</span>
          </button>
        )}
      </div>
    </div>
  );
}
