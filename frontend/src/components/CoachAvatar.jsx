import { useEffect, useState } from 'react';

/**
 * Expressive animated SVG Coach Face ("Emma")
 * States: 'idle' | 'speaking' | 'listening' | 'thinking'
 */
export default function CoachAvatar({ state = 'idle', coachName = 'Emma', role = 'English Coach' }) {
  const [mouthOpen, setMouthOpen] = useState(0);
  const [blink, setBlink] = useState(false);

  // Natural blinking every ~3.5 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      setBlink(true);
      setTimeout(() => setBlink(false), 140);
    }, 3500);
    return () => clearInterval(interval);
  }, []);

  // Lip-sync mouth animation while speaking
  useEffect(() => {
    if (state !== 'speaking') {
      setMouthOpen(0);
      return;
    }
    const interval = setInterval(() => {
      setMouthOpen((prev) => (prev === 0 ? 1 : prev === 1 ? 2 : 0));
    }, 150);
    return () => clearInterval(interval);
  }, [state]);

  const ringClass =
    state === 'speaking'
      ? 'ring-4 ring-emerald-400/70 shadow-lg shadow-emerald-500/20'
      : state === 'listening'
      ? 'ring-4 ring-indigo-400/80 shadow-lg shadow-indigo-500/25 animate-pulse'
      : state === 'thinking'
      ? 'ring-4 ring-amber-400/70'
      : 'ring-2 ring-slate-200 dark:ring-slate-700';

  const statusBadge =
    state === 'speaking'
      ? { text: 'Speaking...', cls: 'bg-emerald-500 text-white' }
      : state === 'listening'
      ? { text: 'Listening to you...', cls: 'bg-indigo-600 text-white' }
      : state === 'thinking'
      ? { text: 'Checking your English...', cls: 'bg-amber-500 text-white' }
      : { text: 'Ready to talk', cls: 'bg-slate-700/80 text-slate-100' };

  return (
    <div className="relative flex flex-col items-center justify-center select-none">
      {/* Studio backdrop */}
      <div
        className={`relative w-36 h-36 sm:w-56 sm:h-56 rounded-full bg-gradient-to-b from-emerald-50 to-teal-100 dark:from-slate-800 dark:to-slate-900 flex items-center justify-center overflow-hidden transition-all duration-300 ${ringClass}`}
      >
        {/* Animated Human-like Illustrated Coach Face */}
        <svg viewBox="0 0 220 220" className="w-full h-full">
          {/* Background soft glow */}
          <defs>
            <radialGradient id="faceGlow" cx="50%" cy="40%" r="60%">
              <stop offset="0%" stopColor="#ecfdf5" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#d1fae5" stopOpacity="0.2" />
            </radialGradient>
          </defs>
          <circle cx="110" cy="110" r="108" fill="url(#faceGlow)" opacity="0.35" />

          {/* Back Hair */}
          <path
            d="M52 98 C50 48, 82 28, 110 28 C138 28, 170 48, 168 98 L172 155 C172 165, 156 170, 148 165 L72 165 C64 170, 48 165, 48 155 Z"
            fill="#2b211b"
          />

          {/* Shoulders / Blazer */}
          <path
            d="M36 220 C40 176, 72 166, 110 166 C148 166, 180 176, 184 220 Z"
            fill="#0f766e"
          />
          {/* White collar */}
          <path d="M88 166 L110 192 L132 166 Z" fill="#ffffff" />

          {/* Neck */}
          <rect x="96" y="144" width="28" height="28" rx="10" fill="#f3c6a5" />

          {/* Ears */}
          <ellipse cx="63" cy="108" rx="7" ry="11" fill="#eab692" />
          <ellipse cx="157" cy="108" rx="7" ry="11" fill="#eab692" />

          {/* Head / Face */}
          <path
            d="M66 96 C66 56, 86 44, 110 44 C134 44, 154 56, 154 96 C154 134, 134 154, 110 154 C86 154, 66 134, 66 96 Z"
            fill="#f7cfb0"
          />

          {/* Blush */}
          <ellipse cx="81" cy="116" rx="9" ry="5" fill="#f48b7b" opacity="0.28" />
          <ellipse cx="139" cy="116" rx="9" ry="5" fill="#f48b7b" opacity="0.28" />

          {/* Front Hair / Bangs */}
          <path
            d="M64 88 C66 50, 92 38, 116 40 C142 42, 156 60, 156 88 C144 68, 126 60, 108 62 C88 64, 74 74, 64 88 Z"
            fill="#2b211b"
          />

          {/* Eyebrows */}
          <path
            d="M80 86 Q90 81 100 85"
            stroke="#2b211b"
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M120 85 Q130 81 140 86"
            stroke="#2b211b"
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />

          {/* Eyes (blink vs open) */}
          {blink ? (
            <>
              <path d="M82 99 Q90 103 98 99" stroke="#1f2937" strokeWidth="2.8" fill="none" strokeLinecap="round" />
              <path d="M122 99 Q130 103 138 99" stroke="#1f2937" strokeWidth="2.8" fill="none" strokeLinecap="round" />
            </>
          ) : (
            <>
              <ellipse cx="90" cy="99" rx="7.5" ry="6.5" fill="#ffffff" />
              <circle cx="90.5" cy="99" r="4.2" fill="#2d241e" />
              <circle cx="92" cy="97.5" r="1.4" fill="#ffffff" />

              <ellipse cx="130" cy="99" rx="7.5" ry="6.5" fill="#ffffff" />
              <circle cx="130.5" cy="99" r="4.2" fill="#2d241e" />
              <circle cx="132" cy="97.5" r="1.4" fill="#ffffff" />
            </>
          )}

          {/* Nose */}
          <path
            d="M110 101 Q107 112 112 115"
            stroke="#d99f7a"
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
          />

          {/* Mouth (animated when speaking) */}
          {mouthOpen === 0 && (
            <path
              d="M96 128 Q110 137 124 128"
              stroke="#b94a48"
              strokeWidth="3"
              strokeLinecap="round"
              fill="none"
            />
          )}
          {mouthOpen === 1 && (
            <ellipse cx="110" cy="130" rx="10" ry="5.5" fill="#992b2b" stroke="#b94a48" strokeWidth="2" />
          )}
          {mouthOpen === 2 && (
            <ellipse cx="110" cy="130" rx="12" ry="8" fill="#881d1d" stroke="#b94a48" strokeWidth="2" />
          )}
        </svg>

        {/* Live Status Pill */}
        <span
          className={`absolute bottom-3 px-3 py-1 rounded-full text-[11px] font-semibold shadow-sm ${statusBadge.cls}`}
        >
          {statusBadge.text}
        </span>
      </div>

      <div className="mt-3 text-center">
        <div className="font-semibold text-slate-900 dark:text-white text-base">{coachName}</div>
        <div className="text-xs text-slate-500 dark:text-slate-400">{role}</div>
      </div>
    </div>
  );
}
