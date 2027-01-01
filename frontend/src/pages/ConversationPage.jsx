import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Dices,
  Lightbulb,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import CoachAvatar from '../components/CoachAvatar';
import { api } from '../lib/api';
import {
  createSpeechRecognizer,
  isSpeechRecognitionSupported,
  speechController,
} from '../lib/speech';

const FALLBACK_SCENARIOS = [
  {
    id: 'daily',
    title: 'Daily Casual Chat',
    coach_name: 'Emma',
    role: 'Friendly English Partner',
    opening: "Hi! I'm Emma. It's great to talk with you today. How is your day going so far?",
  },
  {
    id: 'interview',
    title: 'Job Interview Practice',
    coach_name: 'Emma',
    role: 'Hiring Manager',
    opening: 'Hello! Welcome to the interview. To start, could you briefly introduce yourself and tell me about your background?',
  },
  {
    id: 'travel',
    title: 'Café & Travel',
    coach_name: 'Emma',
    role: 'Barista & Local Guide',
    opening: 'Good morning! Welcome to Sunshine Café. What can I get started for you today?',
  },
  {
    id: 'office',
    title: 'Office & Team Standup',
    coach_name: 'Emma',
    role: 'Team Lead',
    opening: 'Hey! Thanks for hopping on a quick call. How is your current task progressing?',
  },
];

const FALLBACK_RANDOM_QUESTIONS = [
  'What is something small that made you smile recently?',
  'If you could learn any new skill in one week, what would you pick and why?',
  'Do you prefer mornings or late nights, and what does your ideal weekend look like?',
  'Tell me about your favorite meal or street food. What makes it so good?',
  'What kind of music or movies do you enjoy when you want to relax?',
  'If you had a free plane ticket to anywhere in the world, where would you fly?',
];

export default function ConversationPage({ accent: initialAccent = 'us' }) {
  const [accent, setAccent] = useState(initialAccent);
  const [scenarios, setScenarios] = useState(FALLBACK_SCENARIOS);
  const [scenarioId, setScenarioId] = useState('daily');
  const [turnIndex, setTurnIndex] = useState(0);

  const [avatarState, setAvatarState] = useState('idle'); // idle | speaking | listening | thinking
  const [messages, setMessages] = useState([{ sender: 'ai', text: FALLBACK_SCENARIOS[0].opening }]);
  const [latestFeedback, setLatestFeedback] = useState(null);

  const [listening, setListening] = useState(false);
  const [micReady, setMicReady] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [typedInput, setTypedInput] = useState('');
  const [micError, setMicError] = useState('');
  const [forgotQuery, setForgotQuery] = useState('');
  const [wordHelpResult, setWordHelpResult] = useState(null);

  // Optional user camera preview for confidence practice
  const [camOn, setCamOn] = useState(false);
  const videoRef = useRef(null);
  const camStreamRef = useRef(null);

  const recognizerRef = useRef(null);
  const latestTranscriptRef = useRef('');
  const manualStopRef = useRef(false);
  const chatEndRef = useRef(null);

  useEffect(() => {
    setAccent(initialAccent);
  }, [initialAccent]);

  useEffect(() => {
    api
      .getConversationScenarios()
      .then((list) => {
        if (list && list.length > 0) {
          setScenarios(list);
          startScenario(list[0]);
        }
      })
      .catch(() => {
        startScenario(FALLBACK_SCENARIOS[0]);
      });

    return () => {
      speechController.stop();
      recognizerRef.current?.stop();
      stopCamera();
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, latestFeedback]);

  const speakAI = (text) => {
    setAvatarState('speaking');
    speechController
      .speak(text, {
        accent,
        speed: 0.95,
        onEnd: () => setAvatarState('idle'),
        onError: () => setAvatarState('idle'),
      })
      .catch(() => setAvatarState('idle'));
  };

  const toggleHearEmma = (text) => {
    if (avatarState === 'speaking') {
      speechController.stop();
      setAvatarState('idle');
      return;
    }
    speakAI(text);
  };

  const startScenario = (scenarioObj) => {
    speechController.stop();
    recognizerRef.current?.stop();
    setListening(false);
    setAvatarState('idle');
    setScenarioId(scenarioObj.id);
    setTurnIndex(0);
    setLatestFeedback(null);
    setLiveTranscript('');
    setMessages([{ sender: 'ai', text: scenarioObj.opening }]);
  };

  const askRandomQuestion = async () => {
    speechController.stop();
    setAvatarState('idle');
    let q = FALLBACK_RANDOM_QUESTIONS[Math.floor(Math.random() * FALLBACK_RANDOM_QUESTIONS.length)];
    try {
      const res = await api.getRandomPrompt();
      if (res?.question) q = res.question;
    } catch {
      // use fallback
    }
    setMessages((prev) => [...prev, { sender: 'ai', text: q }]);
  };

  const stopCamera = () => {
    if (camStreamRef.current) {
      camStreamRef.current.getTracks().forEach((t) => t.stop());
      camStreamRef.current = null;
    }
    setCamOn(false);
  };

  const handleWordHelp = async (e) => {
    e.preventDefault();
    if (!forgotQuery.trim()) return;
    try {
      const res = await api.getWordHelp(forgotQuery.trim());
      setWordHelpResult(res);
    } catch {
      // ignore
    }
  };

  const toggleCamera = async () => {
    if (camOn) {
      stopCamera();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      camStreamRef.current = stream;
      setCamOn(true);
      setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 50);
    } catch {
      setMicError('Could not access camera. Please allow camera permission in your browser.');
    }
  };

  const submitUserSpeech = async (textToSubmit) => {
    const clean = (textToSubmit || '').trim();
    if (!clean) return;

    const prevAi = [...messages].reverse().find((m) => m.sender === 'ai')?.text || '';

    setMessages((prev) => [...prev, { sender: 'user', text: clean }]);
    setLiveTranscript('');
    setTypedInput('');
    setAvatarState('thinking');

    try {
      const res = await api.sendConversationTurn({
        user_text: clean,
        scenario: scenarioId,
        turn_index: turnIndex,
        last_ai_question: prevAi,
      });

      setTurnIndex(res.next_turn_index);
      setLatestFeedback(res);
      setMessages((prev) => [...prev, { sender: 'ai', text: res.ai_reply }]);
      setAvatarState('idle');
    } catch (err) {
      setAvatarState('idle');
      setMicError(err.message || 'Could not process your reply.');
    }
  };

  const toggleMic = () => {
    if (listening) {
      manualStopRef.current = true;
      try {
        recognizerRef.current?.stop();
      } catch {
        // ignore
      }
      setListening(false);
      setMicReady(false);
      if (latestTranscriptRef.current.trim()) {
        submitUserSpeech(latestTranscriptRef.current);
      } else {
        setAvatarState('idle');
        setMicError('Kuch sunai nahi diya — mic ke paas bolkar dobara try karein.');
      }
      return;
    }

    if (!isSpeechRecognitionSupported()) {
      setMicError('Speech recognition is not supported in this browser. Please use Chrome or Edge, or type below.');
      return;
    }

    speechController.stop();
    try {
      recognizerRef.current?.abort();
    } catch {
      // ignore
    }
    recognizerRef.current = null;
    manualStopRef.current = false;
    setMicError('');
    setLiveTranscript('');
    latestTranscriptRef.current = '';
    setMicReady(false);

    const startNewRecognizer = () => {
      const rec = createSpeechRecognizer({
        accent,
        continuous: true,
        onStart: () => {
          setMicReady(true);
          setAvatarState('listening');
        },
        onResult: (transcript) => {
          setLiveTranscript(transcript);
          latestTranscriptRef.current = transcript;
        },
        onError: (err) => {
          if (err === 'aborted') return;
          if (err === 'no-speech') {
            setMicError('Mic ko aawaz nahi mili — thoda tez aur clear bolein.');
          } else if (err === 'not-allowed' || err === 'service-not-allowed') {
            setMicError('Mic permission blocked hai — browser URL bar me 🔒 icon se Microphone Allow karein.');
          } else {
            setMicError(`Microphone error: ${err}`);
          }
          setListening(false);
          setMicReady(false);
          setAvatarState('idle');
        },
        onEnd: () => {
          setListening(false);
          setMicReady(false);
          if (!manualStopRef.current && latestTranscriptRef.current.trim()) {
            submitUserSpeech(latestTranscriptRef.current);
          } else if (!manualStopRef.current) {
            setAvatarState('idle');
          }
        },
      });

      if (rec) {
        recognizerRef.current = rec;
        setListening(true);
        setAvatarState('listening');
        try {
          rec.start();
        } catch {
          setListening(false);
          setMicReady(false);
          setAvatarState('idle');
          setMicError('Mic busy tha — ek baar phir Tap to Speak dabayein.');
        }
      }
    };

    setTimeout(startNewRecognizer, 80);
  };

  const activeScenario = scenarios.find((s) => s.id === scenarioId);
  const lastAiMsg = [...messages].reverse().find((m) => m.sender === 'ai');

  return (
    <div className="flex-1 overflow-y-auto p-5 lg:p-8 max-w-6xl mx-auto w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            AI Conversation Coach
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300 font-semibold">
              Live 1-on-1
            </span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Talk naturally with Emma. She listens, tells you where you were wrong, and shows what to say for more confidence.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs font-semibold">
            <button
              onClick={() => setAccent('us')}
              className={`px-3 py-1.5 rounded-lg transition ${
                accent === 'us' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
              }`}
            >
              US
            </button>
            <button
              onClick={() => setAccent('uk')}
              className={`px-3 py-1.5 rounded-lg transition ${
                accent === 'uk' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
              }`}
            >
              UK
            </button>
          </div>

          <button
            onClick={toggleCamera}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition ${
              camOn
                ? 'bg-indigo-50 border-indigo-300 text-indigo-700 dark:bg-indigo-950/50 dark:border-indigo-700 dark:text-indigo-300'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
            title="Turn on your camera to practice eye contact & confidence"
          >
            {camOn ? <Camera className="w-4 h-4" /> : <CameraOff className="w-4 h-4" />}
            {camOn ? 'Camera On' : 'My Camera'}
          </button>
        </div>
      </div>

      {/* Scenario Pills + Random Question */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
        {scenarios.map((sc) => (
          <button
            key={sc.id}
            onClick={() => startScenario(sc)}
            className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
              scenarioId === sc.id
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-emerald-400'
            }`}
          >
            {sc.title}
          </button>
        ))}

        <button
          onClick={askRandomQuestion}
          className="shrink-0 sm:ml-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 transition"
        >
          <Dices className="w-4 h-4" />
          Random Question
        </button>
      </div>

      {/* Main Split Stage: Left Video Call Face + Right Feedback & Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Video Call Stage */}
        <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col items-center justify-between gap-5 relative overflow-hidden shadow-xs">
          {/* Optional Self Camera PIP */}
          {camOn && (
            <div className="w-24 h-28 rounded-2xl overflow-hidden border-2 border-white dark:border-slate-700 shadow-md self-end bg-slate-900">
              <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover scale-x-[-1]" />
            </div>
          )}

          <CoachAvatar
            state={avatarState}
            coachName={activeScenario?.coach_name || 'Emma'}
            role={activeScenario?.role || 'English Coach'}
          />

          {/* Current AI Subtitle */}
          {lastAiMsg && (
            <div className="w-full p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 text-center space-y-2.5">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
                "{lastAiMsg.text}"
              </p>
              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={() => toggleHearEmma(lastAiMsg.text)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition ${
                    avatarState === 'speaking'
                      ? 'bg-rose-100 text-rose-700 hover:bg-rose-200 dark:bg-rose-950/60 dark:text-rose-300'
                      : 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200 dark:bg-emerald-900/50 dark:text-emerald-300'
                  }`}
                >
                  {avatarState === 'speaking' ? (
                    <>
                      <Square className="w-3.5 h-3.5" />
                      Stop Emma
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      Hear Emma Speak
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Primary Mic Control */}
          <div className="w-full space-y-2.5">
            <button
              onClick={toggleMic}
              className={`w-full py-3.5 px-5 rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 transition shadow-sm ${
                listening
                  ? 'bg-rose-600 text-white animate-pulse'
                  : 'bg-indigo-600 hover:bg-indigo-700 text-white'
              }`}
            >
              {listening ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              {listening ? 'Stop & Send Reply' : '🎤 Tap to Speak Your Reply'}
            </button>

            {listening && (
              <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-xs text-indigo-800 dark:text-indigo-200 text-center">
                {liveTranscript
                  ? `"${liveTranscript}"`
                  : micReady
                  ? '🎙️ Mic Ready — Speak clearly now!'
                  : 'Starting microphone...'}
              </div>
            )}

            {/* Type fallback */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitUserSpeech(typedInput);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={typedInput}
                onChange={(e) => setTypedInput(e.target.value)}
                placeholder="Or type your reply here..."
                className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold"
                aria-label="Send reply"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>

            {micError && (
              <div className="text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                <MicOff className="w-3.5 h-3.5 shrink-0" />
                <span>{micError}</span>
              </div>
            )}

            {/* Forgot a Word? Hindi/Hinglish -> English Helper */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <form onSubmit={handleWordHelp} className="flex gap-2">
                <input
                  type="text"
                  value={forgotQuery}
                  onChange={(e) => setForgotQuery(e.target.value)}
                  placeholder="Word bhul gaye? Hindi/Hinglish likhein (e.g. jaga, nahaya)..."
                  className="flex-1 px-3 py-1.5 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/50 dark:bg-amber-950/20 text-xs focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shrink-0"
                >
                  Find Word
                </button>
              </form>
              {wordHelpResult && (
                <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="text-slate-500">"{wordHelpResult.input}" → </span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-300">
                      {wordHelpResult.english}
                    </span>
                  </div>
                  <button
                    onClick={() => toggleHearEmma(wordHelpResult.english)}
                    className="p-1 rounded-lg bg-white dark:bg-slate-900 text-emerald-600"
                    title="Hear pronunciation"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Side: Coach Feedback + Conversation Log */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* Coach Feedback Card */}
          {latestFeedback ? (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  Coach Feedback on Your Last Sentence
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">
                  Confidence: {latestFeedback.confidence_score}%
                </span>
              </div>

              <div className="text-xs text-slate-500">
                You said: <span className="font-medium text-slate-800 dark:text-slate-200">"{latestFeedback.user_text}"</span>
              </div>

              {/* Hindi Encouragement */}
              <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 text-xs font-medium text-indigo-900 dark:text-indigo-200">
                {latestFeedback.hindi_tip}
              </div>

              {/* Mistakes found */}
              {latestFeedback.has_mistakes ? (
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                    Where to improve:
                  </div>
                  {latestFeedback.issues.map((iss, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900/50 text-xs space-y-1"
                    >
                      <div>
                        <span className="line-through text-rose-700 dark:text-rose-300 font-medium mr-2">
                          {iss.wrong}
                        </span>
                        {iss.suggestion && (
                          <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                            → {iss.suggestion}
                          </span>
                        )}
                      </div>
                      <div className="text-slate-600 dark:text-slate-300">{iss.reason}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  No grammar mistakes detected! Great job!
                </div>
              )}

              {/* Better / Natural Way to Say It */}
              <div className="p-4 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                    <Lightbulb className="w-3.5 h-3.5" />
                    What you should say (Natural & Confident):
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    "{latestFeedback.better_sentence}"
                  </p>
                </div>
                <button
                  onClick={() => toggleHearEmma(latestFeedback.better_sentence)}
                  className="shrink-0 p-2 rounded-xl bg-white dark:bg-slate-800 text-emerald-600 shadow-xs hover:bg-emerald-100 transition"
                  title="Hear the better sentence"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              {/* Other Smart Ways You Could Answer */}
              {latestFeedback.alternative_answers?.length > 0 && (
                <div className="space-y-2 pt-1">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Other Great Ways You Could Answer (Learn New Styles):
                  </div>
                  <div className="space-y-2">
                    {latestFeedback.alternative_answers.map((alt, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-3"
                      >
                        <div className="space-y-0.5">
                          <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                            {alt.style}
                          </span>
                          <p className="text-xs font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
                            "{alt.text}"
                          </p>
                        </div>
                        <button
                          onClick={() => toggleHearEmma(alt.text)}
                          className="shrink-0 p-2 rounded-xl bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 border border-slate-200 dark:border-slate-700 hover:bg-indigo-50 transition"
                          title="Listen to this style"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-center space-y-2">
              <Sparkles className="w-6 h-6 text-emerald-600 mx-auto" />
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Tap "Speak Your Reply" to start talking!
              </div>
              <p className="text-xs text-slate-500">
                After every sentence you speak, Emma will check your grammar, show what to say instead, and reply naturally.
              </p>
            </div>
          )}

          {/* Conversation History */}
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex-1 flex flex-col min-h-[220px] max-h-[340px]">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Conversation Transcript
              </span>
              <button
                onClick={() => activeScenario && startScenario(activeScenario)}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-emerald-600"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restart
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[82%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                      m.sender === 'user'
                        ? 'bg-indigo-600 text-white rounded-br-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-bl-xs'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
