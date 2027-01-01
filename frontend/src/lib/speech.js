import { api } from './api';

/**
 * Natural English TTS Controller
 * Primary: Backend Microsoft Edge Neural TTS (/api/tts) with exact WordBoundary timings.
 * Fallback: Browser SpeechSynthesis API (only if supported; never fakes audio).
 */
class SpeechController {
  constructor() {
    this.audio = null;
    this.rafId = null;
    this.isPaused = false;
    this.currentUtterance = null;
  }

  isBrowserTTSSupported() {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.audio) {
      this.audio.pause();
      this.audio.src = '';
      this.audio = null;
    }
    if (this.isBrowserTTSSupported()) {
      window.speechSynthesis.cancel();
    }
    this.currentUtterance = null;
    this.isPaused = false;
  }

  pause() {
    if (this.audio && !this.audio.paused) {
      this.audio.pause();
      this.isPaused = true;
      return true;
    }
    if (this.isBrowserTTSSupported() && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
      this.isPaused = true;
      return true;
    }
    return false;
  }

  resume() {
    if (this.audio && this.isPaused) {
      this.audio.play();
      this.isPaused = false;
      return true;
    }
    if (this.isBrowserTTSSupported() && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      this.isPaused = false;
      return true;
    }
    return false;
  }

  async speak(text, { accent = 'us', speed = 1.0, onWordIndex, onEnd, onError } = {}) {
    this.stop();
    const cleanText = (text || '').trim();
    if (!cleanText) return;

    // 1. Try high-quality Neural Edge TTS from backend
    try {
      const tts = await api.synthesizeTTS(cleanText, accent, speed);
      const audio = new Audio(tts.audio_url);
      this.audio = audio;

      const boundaries = tts.word_boundaries || [];
      const trackWords = () => {
        if (!this.audio || this.audio.paused || this.audio.ended) return;
        const currentMs = this.audio.currentTime * 1000;
        let activeIdx = -1;
        for (let i = 0; i < boundaries.length; i++) {
          if (currentMs >= boundaries[i].offset_ms) {
            activeIdx = i;
          } else {
            break;
          }
        }
        if (activeIdx >= 0 && onWordIndex) {
          onWordIndex(activeIdx, boundaries[activeIdx]?.text);
        }
        this.rafId = requestAnimationFrame(trackWords);
      };

      audio.onplay = () => {
        this.rafId = requestAnimationFrame(trackWords);
      };
      audio.onended = () => {
        if (this.rafId) cancelAnimationFrame(this.rafId);
        if (onWordIndex) onWordIndex(-1);
        if (onEnd) onEnd();
      };
      audio.onerror = () => {
        if (this.rafId) cancelAnimationFrame(this.rafId);
        if (onError) onError(new Error('Audio playback failed.'));
      };

      await audio.play();
      return { engine: 'neural', boundaries };
    } catch (neuralErr) {
      // 2. Fallback to Browser SpeechSynthesis
      if (!this.isBrowserTTSSupported()) {
        const err = new Error('Text-to-Speech is not supported in this browser and neural TTS is offline.');
        if (onError) onError(err);
        throw err;
      }

      return new Promise((resolve, reject) => {
        const utter = new SpeechSynthesisUtterance(cleanText);
        this.currentUtterance = utter;
        const targetLang = accent === 'uk' ? 'en-GB' : 'en-US';
        utter.lang = targetLang;
        utter.rate = speed;

        const voices = window.speechSynthesis.getVoices();
        const preferred =
          voices.find((v) => v.lang === targetLang && /natural|neural|google|microsoft/i.test(v.name)) ||
          voices.find((v) => v.lang.startsWith(targetLang)) ||
          voices.find((v) => v.lang.startsWith('en'));
        if (preferred) utter.voice = preferred;

        const words = cleanText.split(/\s+/);
        utter.onboundary = (event) => {
          if (event.name === 'word' && onWordIndex) {
            const prefix = cleanText.slice(0, event.charIndex).trim();
            const idx = prefix ? prefix.split(/\s+/).length : 0;
            onWordIndex(Math.min(idx, words.length - 1), words[idx]);
          }
        };
        utter.onend = () => {
          if (onWordIndex) onWordIndex(-1);
          if (onEnd) onEnd();
          resolve({ engine: 'browser' });
        };
        utter.onerror = (e) => {
          const err = new Error(e.error || 'Browser speech synthesis failed.');
          if (onError) onError(err);
          reject(err);
        };
        window.speechSynthesis.speak(utter);
      });
    }
  }
}

export const speechController = new SpeechController();

export function isSpeechRecognitionSupported() {
  return (
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)
  );
}

export function createSpeechRecognizer({ accent = 'us', continuous = false, onStart, onResult, onError, onEnd } = {}) {
  if (!isSpeechRecognitionSupported()) {
    return null;
  }
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const rec = new Recognition();
  rec.lang = accent === 'uk' ? 'en-GB' : 'en-US';
  rec.interimResults = true;
  rec.continuous = continuous;
  rec.maxAlternatives = 1;

  rec.onstart = () => {
    if (onStart) onStart();
  };

  rec.onresult = (event) => {
    let finalPart = '';
    let interimPart = '';
    for (let i = 0; i < event.results.length; i++) {
      const piece = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        finalPart += piece + ' ';
      } else {
        interimPart += piece + ' ';
      }
    }
    const combined = (finalPart + interimPart).trim();
    const lastIsFinal = event.results[event.results.length - 1]?.isFinal || false;
    if (onResult) onResult(combined, lastIsFinal);
  };
  rec.onerror = (event) => {
    if (onError) onError(event.error || 'Microphone recognition error');
  };
  rec.onend = () => {
    if (onEnd) onEnd();
  };
  return rec;
}

function normalizeToken(w) {
  return w.toLowerCase().replace(/[^a-z']/g, '');
}

/**
 * Compare target sentence vs spoken transcript word-by-word.
 * Returns per-word status, missedWords, extraWords, accuracy %, and teacher feedback.
 */
export function compareSpeech(targetText, spokenText) {
  const targetTokens = targetText.trim().split(/\s+/).filter(Boolean);
  const spokenTokens = spokenText.trim().split(/\s+/).filter(Boolean);

  const targetNorm = targetTokens.map(normalizeToken);
  const spokenNorm = spokenTokens.map(normalizeToken);

  // Longest Common Subsequence alignment
  const m = targetNorm.length;
  const n = spokenNorm.length;
  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (targetNorm[i - 1] && targetNorm[i - 1] === spokenNorm[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  const matchedTargetIdx = new Set();
  const matchedSpokenIdx = new Set();
  let i = m;
  let j = n;
  while (i > 0 && j > 0) {
    if (targetNorm[i - 1] && targetNorm[i - 1] === spokenNorm[j - 1]) {
      matchedTargetIdx.add(i - 1);
      matchedSpokenIdx.add(j - 1);
      i--;
      j--;
    } else if (dp[i - 1][j] >= dp[i][j - 1]) {
      i--;
    } else {
      j--;
    }
  }

  const wordResults = targetTokens.map((word, idx) => ({
    word,
    matched: matchedTargetIdx.has(idx),
  }));

  const missedWords = wordResults.filter((w) => !w.matched).map((w) => w.word);
  const extraWords = spokenTokens.filter((_, idx) => !matchedSpokenIdx.has(idx));
  const accuracy = targetTokens.length > 0 ? Math.round((matchedTargetIdx.size / targetTokens.length) * 100) : 0;

  let feedback = '';
  if (accuracy >= 90) {
    feedback = 'Excellent pronunciation! Your pacing and clarity sound very natural.';
  } else if (accuracy >= 70) {
    feedback = `Good effort! Focus on pronouncing: ${missedWords.slice(0, 3).join(', ')}. Try listening at 0.75x speed first.`;
  } else if (spokenTokens.length === 0) {
    feedback = 'No speech was detected. Please speak clearly into your microphone and try again.';
  } else {
    feedback = `Keep practicing! Listen to the slow pronunciation first, then repeat word by word (${missedWords.slice(0, 4).join(', ')}).`;
  }

  return {
    wordResults,
    missedWords,
    extraWords,
    accuracy,
    feedback,
  };
}
