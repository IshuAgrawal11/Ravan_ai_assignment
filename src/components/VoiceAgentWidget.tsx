"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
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
import { voiceTools, type VoiceToolResult } from "@/lib/voiceTools";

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
  "go_to_checkout",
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
    case "go_to_checkout":
      return {};
    case "place_order":
      return {
        confirmed: obj.confirmed,
      };
  }
}

export function VoiceAgentWidget() {
  const router = useRouter();
  const [voiceState, setVoiceState] = useState<VoiceState>("Idle");
  const [showTranscript, setShowTranscript] = useState(false);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const roomRef = useRef<Room | null>(null);
  const audioContainerRef = useRef<HTMLDivElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const isMutedRef = useRef(false);
  const isConnectingRef = useRef(false);
  const seenSegmentsRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript]);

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
    async (toolName: ClientToolName, rawArgs: unknown): Promise<VoiceToolResult> => {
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
          return voiceTools.update_delivery_info(args, (path) =>
            router.push(path)
          );
        case "go_to_checkout":
          router.push("/checkout");
          return { ok: true, message: "Opened checkout page." };
        case "place_order":
          return await voiceTools.place_order(args);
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
  }, [clearAudioElements]);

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

      const room = new Room({
        adaptiveStream: true,
        dynacast: true,
      });
      roomRef.current = room;

      // Register Zod-validated LiveKit RPC handlers for Ravan.ai client tools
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
            setVoiceState("Thinking");
            const result = await runClientTool(toolName, parsedPayload);
            setVoiceState(isMutedRef.current ? "Muted" : "Listening");
            return JSON.stringify(result);
          }
        );
      }

      // Attach incoming remote audio track (Nova's voice from Ravan.ai)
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
            audioContainerRef.current.appendChild(el);
          }
        }
      );

      room.on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack) => {
        track.detach().forEach((el) => el.remove());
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
      try {
        await room.startAudio();
      } catch {
        // Browser may defer audio unlock until next interaction
      }

      try {
        await room.localParticipant.setMicrophoneEnabled(true);
        isMutedRef.current = false;
        setVoiceState("Listening");
      } catch (micErr) {
        // Keep the room connected so Nova can still speak, and tell the user clearly why mic failed.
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
        setErrorMsg("Voice connection timed out (firewall or UDP/WebRTC blocked). Please try again.");
      } else {
        setErrorMsg("Unable to connect to the voice room. Check your network and try again.");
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
      await room.localParticipant.setMicrophoneEnabled(!nextMuted);
      isMutedRef.current = nextMuted;
      setVoiceState(nextMuted ? "Muted" : "Listening");
    } catch {
      setErrorMsg("Unable to update microphone state.");
    }
  };

  const isActive = voiceState !== "Idle";

  const orbClasses =
    voiceState === "Listening"
      ? "bg-gradient-to-tr from-cyan-400 via-blue-500 to-indigo-500 ring-4 ring-cyan-300/60 animate-pulse"
      : voiceState === "Speaking"
      ? "bg-gradient-to-tr from-blue-500 via-cyan-300 to-sky-500 ring-4 ring-blue-300/70 shadow-lg shadow-cyan-400/50"
      : voiceState === "Thinking" || voiceState === "Connecting"
      ? "bg-gradient-to-tr from-indigo-600 via-violet-500 to-cyan-400 animate-spin"
      : voiceState === "Muted"
      ? "bg-amber-500"
      : "bg-gradient-to-tr from-blue-700 to-cyan-500";

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {/* Hidden container for LiveKit remote audio playback */}
      <div ref={audioContainerRef} className="hidden" aria-hidden="true" />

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
                  : "Tap Ask Nova and speak naturally — just like Alexa."}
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
            <span className={`h-6 w-6 rounded-full ${orbClasses}`} />
            <span>{voiceState}</span>
          </button>
        )}
      </div>
    </div>
  );
}
