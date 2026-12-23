"use client";

import { useEffect, useId, useState } from "react";

export type NovaAvatarState =
  | "Idle"
  | "Connecting"
  | "Listening"
  | "Thinking"
  | "Speaking"
  | "Muted";

export interface NovaAvatarProps {
  mouthOpen: number;
  state: NovaAvatarState;
  size?: number;
}

export function NovaAvatar({ mouthOpen, state, size = 92 }: NovaAvatarProps) {
  const uid = useId();
  const [blinking, setBlinking] = useState(false);

  useEffect(() => {
    let blinkTimer: ReturnType<typeof setTimeout> | null = null;
    let openTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleBlink = () => {
      const delay = 3500 + Math.random() * 2000;
      blinkTimer = setTimeout(() => {
        setBlinking(true);
        openTimer = setTimeout(() => {
          setBlinking(false);
          scheduleBlink();
        }, 130);
      }, delay);
    };

    scheduleBlink();
    return () => {
      if (blinkTimer) clearTimeout(blinkTimer);
      if (openTimer) clearTimeout(openTimer);
    };
  }, []);

  const isSpeaking = state === "Speaking";
  const isListening = state === "Listening";
  const isThinking = state === "Thinking" || state === "Connecting";
  const isMuted = state === "Muted";

  const clamped = Math.max(0, Math.min(1, isSpeaking ? mouthOpen : 0));
  const showOpenMouth = isSpeaking && clamped > 0.08;

  // Subtle head bob & eyebrow raise tied to real-time speech energy
  const headTranslateY = isSpeaking ? -clamped * 2.2 : 0;
  const headScale = isSpeaking ? 1 + clamped * 0.018 : 1;
  const browOffsetY = isSpeaking ? -clamped * 2.0 : isThinking ? -1.4 : 0;

  const ringClass = isListening
    ? "ring-4 ring-cyan-400/75 animate-pulse"
    : isSpeaking
    ? "ring-4 ring-blue-500/80 animate-pulse"
    : isThinking
    ? "ring-4 ring-amber-400/80 animate-pulse"
    : isMuted
    ? "ring-2 ring-slate-400/60"
    : "ring-2 ring-cyan-300/40";

  const bgGradId = `${uid}-bg`;
  const clipId = `${uid}-clip`;
  const mouthClipId = `${uid}-mouth`;

  const mouthRx = 7.5 + clamped * 3.8;
  const mouthRy = 2.0 + clamped * 5.8;

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center rounded-full shadow-lg transition-all duration-200 ${ringClass}`}
      style={{ width: size, height: size }}
      aria-label={`Nova avatar (${state})`}
      role="img"
    >
      <svg
        viewBox="0 0 120 120"
        width={size}
        height={size}
        className="block h-full w-full overflow-hidden rounded-full"
      >
        <defs>
          <linearGradient id={bgGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1a2f6e" />
            <stop offset="100%" stopColor="#0891b2" />
          </linearGradient>
          <clipPath id={clipId}>
            <circle cx="60" cy="60" r="58" />
          </clipPath>
          <clipPath id={mouthClipId}>
            <ellipse cx="60" cy="70.5" rx={mouthRx} ry={mouthRy} />
          </clipPath>
        </defs>

        <g clipPath={`url(#${clipId})`}>
          {/* Circular badge royal blue / cyan gradient background */}
          <rect width="120" height="120" fill={`url(#${bgGradId})`} />

          {/* Subtle ambient highlight */}
          <circle cx="60" cy="36" r="42" fill="#38bdf8" opacity="0.16" />

          {/* Ecity royal blue blazer + white collar */}
          <path
            d="M 16 122 C 18 96, 36 86, 60 86 C 84 86, 102 96, 104 122 Z"
            fill="#1e3a8a"
          />
          <path
            d="M 46 88 L 60 112 L 74 88 L 68 85 L 60 95 L 52 85 Z"
            fill="#ffffff"
          />
          <path d="M 43 88 L 54 114 L 40 122 Z" fill="#172554" opacity="0.7" />
          <path d="M 77 88 L 66 114 L 80 122 Z" fill="#172554" opacity="0.7" />

          {/* Neck */}
          <rect x="52" y="76" width="16" height="16" rx="6" fill="#f1c29b" />

          {/* Head group with subtle speaking bob */}
          <g
            style={{
              transform: `translateY(${headTranslateY.toFixed(2)}px) scale(${headScale.toFixed(3)})`,
              transformOrigin: "60px 58px",
              transition: "transform 70ms ease-out",
            }}
          >
            {/* Back hair */}
            <path
              d="M 30 56 C 28 28, 42 18, 60 18 C 78 18, 92 28, 90 56 C 90 74, 84 82, 78 86 C 72 80, 48 80, 42 86 C 36 82, 30 74, 30 56 Z"
              fill="#1e293b"
            />

            {/* Face */}
            <ellipse cx="60" cy="56" rx="23" ry="26" fill="#fbd2b0" />

            {/* Soft cheek blush */}
            <ellipse cx="46" cy="63" rx="4.2" ry="2.4" fill="#fb7185" opacity="0.22" />
            <ellipse cx="74" cy="63" rx="4.2" ry="2.4" fill="#fb7185" opacity="0.22" />

            {/* Hair bangs / crown */}
            <path
              d="M 35 48 C 36 28, 48 20, 62 21 C 74 21, 84 29, 85 48 C 79 38, 69 34, 58 34 C 49 34, 41 38, 35 48 Z"
              fill="#0f172a"
            />

            {/* Headset band + earcup + sleek boom mic */}
            <path
              d="M 33 52 A 28 28 0 0 1 87 52"
              fill="none"
              stroke="#0f172a"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <rect x="29" y="48" width="8" height="15" rx="4" fill="#0f172a" />
            <rect x="31" y="51" width="3" height="9" rx="1.5" fill="#22d3ee" />
            <rect x="83" y="48" width="8" height="15" rx="4" fill="#0f172a" />
            <rect x="86" y="51" width="3" height="9" rx="1.5" fill="#22d3ee" />
            <path
              d="M 33 61 C 34 73, 44 76, 51 74"
              fill="none"
              stroke="#0f172a"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle
              cx="51.5"
              cy="73.5"
              r="2.6"
              fill={isSpeaking || isListening ? "#22d3ee" : "#64748b"}
            />

            {/* Eyebrows with subtle speaking raise */}
            <g
              style={{
                transform: `translateY(${browOffsetY.toFixed(2)}px)`,
                transition: "transform 80ms ease-out",
              }}
            >
              <path
                d="M 45 48 Q 50 45 55 48"
                fill="none"
                stroke="#1e293b"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M 65 48 Q 70 45 75 48"
                fill="none"
                stroke="#1e293b"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </g>

            {/* Eyes with natural blinking */}
            <ellipse
              cx="50"
              cy="55.5"
              rx="3.1"
              ry={blinking ? 0.5 : isMuted ? 1.5 : 3.4}
              fill="#0f172a"
            />
            {!blinking && (
              <circle cx="51.1" cy="54.2" r="1.05" fill="#ffffff" />
            )}
            <ellipse
              cx="70"
              cy="55.5"
              rx="3.1"
              ry={blinking ? 0.5 : isMuted ? 1.5 : 3.4}
              fill="#0f172a"
            />
            {!blinking && (
              <circle cx="71.1" cy="54.2" r="1.05" fill="#ffffff" />
            )}

            {/* Nose */}
            <path
              d="M 60 58 Q 61.5 61.5 59.2 62.5"
              fill="none"
              stroke="#d99d73"
              strokeWidth="1.4"
              strokeLinecap="round"
            />

            {/* Lip-synced mouth */}
            {showOpenMouth ? (
              <g clipPath={`url(#${mouthClipId})`}>
                {/* Cavity */}
                <ellipse cx="60" cy="70.5" rx={mouthRx} ry={mouthRy} fill="#7f1d1d" />
                {/* Subtle upper teeth */}
                <rect
                  x={60 - mouthRx * 0.7}
                  y={70.5 - mouthRy}
                  width={mouthRx * 1.4}
                  height={Math.max(1.8, mouthRy * 0.52)}
                  rx="1"
                  fill="#ffffff"
                />
                {/* Tongue */}
                <ellipse
                  cx="60"
                  cy={70.5 + mouthRy * 0.65}
                  rx={mouthRx * 0.58}
                  ry={Math.max(2, mouthRy * 0.55)}
                  fill="#f43f5e"
                />
              </g>
            ) : (
              <path
                d={
                  isMuted
                    ? "M 54 70 L 66 70"
                    : "M 52.5 68.5 Q 60 74.5 67.5 68.5"
                }
                fill="none"
                stroke="#9a3412"
                strokeWidth="2"
                strokeLinecap="round"
              />
            )}
          </g>
        </g>
      </svg>
    </div>
  );
}
