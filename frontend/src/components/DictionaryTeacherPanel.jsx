import { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  GraduationCap,
  Headphones,
  Loader2,
  Mic,
  MicOff,
  Play,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  compareSpeech,
  createSpeechRecognizer,
  isSpeechRecognitionSupported,
  speechController,
} from '../lib/speech';

export default function DictionaryTeacherPanel({
  word,
  contextSentence = '',
  accent: initialAccent = 'us',
  onClose,
  onVocabAdded,
}) {
  const [accent, setAccent] = useState(initialAccent);
  const [entry, setEntry] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('dictionary'); // 'dictionary' | 'teacher'
  const [audioStatus, setAudioStatus] = useState('');
  const [teacherStep, setTeacherStep] = useState(-1);

  // Repeat After Me state
  const [listening, setListening] = useState(false);
  const [spokenText, setSpokenText] = useState('');
  const [speechEval, setSpeechEval] = useState(null);
  const [micError, setMicError] = useState('');
  const recognizerRef = useRef(null);
  const teacherAbortRef = useRef(false);

  useEffect(() => {
    setAccent(initialAccent);
  }, [initialAccent]);

  useEffect(() => {
    if (!word) return;
    let cancelled = false;
    teacherAbortRef.current = true;
    speechController.stop();
    setLoading(true);
    setError('');
    setSaved(false);
    setSpeechEval(null);
    setSpokenText('');
    setMicError('');
    setTeacherStep(-1);

    api
      .lookupWord(word, contextSentence)
      .then(async (data) => {
        if (cancelled) return;
        // Client-side fallback if cloud server IP was rate-limited for Hindi translation
        if (!data.hindi_meaning || data.hindi_meaning === 'अर्थ उपलब्ध नहीं है') {
          try {
            const r = await fetch(
              `https://api.mymemory.translated.net/get?q=${encodeURIComponent(data.word)}&langpair=en|hi`
            );
            const j = await r.json();
            const t = j?.responseData?.translatedText;
            if (t && t.toLowerCase() !== data.word.toLowerCase()) {
              data.hindi_meaning = t;
            }
          } catch {
            // ignore
          }
        }
        if (data.examples?.length && (!data.examples_hindi || data.examples_hindi.every((x) => !x))) {
          try {
            const hiList = await Promise.all(
              data.examples.map(async (ex) => {
                const r = await fetch(
                  `https://api.mymemory.translated.net/get?q=${encodeURIComponent(ex)}&langpair=en|hi`
                );
                const j = await r.json();
                return j?.responseData?.translatedText || '';
              })
            );
            data.examples_hindi = hiList;
          } catch {
            // ignore
          }
        }
        if (!cancelled) {
          setEntry(data);
          // Auto-play clear pronunciation when a word is clicked
          playWord(data.word, 0.85, accent);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Could not load word details.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      teacherAbortRef.current = true;
      speechController.stop();
      recognizerRef.current?.stop();
    };
  }, [word]);

  const playWord = async (textToSpeak, speed = 1.0, useAccent = accent) => {
    if (!textToSpeak) return;
    setAudioStatus(`Playing (${useAccent.toUpperCase()} · ${speed}x)...`);
    try {
      await speechController.speak(textToSpeak, {
        accent: useAccent,
        speed,
        onEnd: () => setAudioStatus(''),
        onError: (e) => setAudioStatus(e.message),
      });
    } catch (err) {
      setAudioStatus(err.message || 'Audio unavailable');
    }
  };

  const runListenToLearnLesson = async () => {
    if (!entry) return;
    teacherAbortRef.current = false;
    setActiveTab('teacher');
    const delay = (ms) => new Promise((r) => setTimeout(r, ms));
    const speakAndWait = (text, spd) =>
      new Promise((resolve) => {
        speechController
          .speak(text, {
            accent,
            speed: spd,
            onEnd: resolve,
            onError: resolve,
          })
          .catch(resolve);
      });

    // Step 1: Slow word
    setTeacherStep(0);
    setAudioStatus('Step 1: Slow & clear pronunciation');
    await speakAndWait(entry.word, 0.65);
    if (teacherAbortRef.current) return;
    await delay(450);

    // Step 2: Normal conversational speed
    setTeacherStep(1);
    setAudioStatus('Step 2: Normal conversational speed');
    await speakAndWait(entry.word, 1.0);
    if (teacherAbortRef.current) return;
    await delay(450);

    // Step 3: Syllable breakdown & stress explanation
    setTeacherStep(2);
    setAudioStatus('Step 3: Syllables & stress pattern');
    await speakAndWait(entry.stress_explanation || `${entry.word}`, 0.9);
    if (teacherAbortRef.current) return;
    await delay(450);

    // Step 4: Example sentence aloud
    setTeacherStep(3);
    const ex = entry.examples?.[0] || `I use the word ${entry.word} every day.`;
    setAudioStatus('Step 4: Example sentence');
    await speakAndWait(ex, 0.9);
    if (!teacherAbortRef.current) {
      setTeacherStep(-1);
      setAudioStatus('Lesson complete! Try Repeat After Me.');
    }
  };

  const handleRepeatAfterMe = () => {
    if (listening) {
      recognizerRef.current?.stop();
      setListening(false);
      return;
    }
    if (!isSpeechRecognitionSupported()) {
      setMicError('Speech recognition is not supported in this browser. Please use Chrome or Edge.');
      return;
    }
    setMicError('');
    setSpeechEval(null);
    setSpokenText('');

    const target = entry?.examples?.[0] || entry?.word || word;
    const rec = createSpeechRecognizer({
      accent,
      onResult: (transcript, isFinal) => {
        setSpokenText(transcript);
        if (isFinal && transcript) {
          const result = compareSpeech(target, transcript);
          setSpeechEval(result);
          api
            .logSpeakingAttempt({
              target_text: target,
              spoken_text: transcript,
              accuracy: result.accuracy,
              missed_words: result.missedWords,
              extra_words: result.extraWords,
              feedback: result.feedback,
              accent,
            })
            .catch(() => {});
        }
      },
      onError: (err) => {
        setMicError(`Microphone error: ${err}`);
        setListening(false);
      },
      onEnd: () => setListening(false),
    });

    if (rec) {
      recognizerRef.current = rec;
      setListening(true);
      rec.start();
    }
  };

  const handleSaveVocab = async () => {
    if (!entry || saved) return;
    setSaving(true);
    try {
      await api.addVocabulary({
        word: entry.word,
        pronunciation: entry.friendly_pronunciation,
        ipa: accent === 'uk' ? entry.ipa_uk : entry.ipa_us,
        hindi_meaning: entry.hindi_meaning,
        definition: entry.definition,
        part_of_speech: entry.part_of_speech,
        example_sentence: entry.examples?.[0] || '',
        syllables: entry.syllables || [],
        stressed_syllable: entry.stressed_syllable || 0,
      });
      setSaved(true);
      onVocabAdded?.();
    } catch {
      // ignore
    } finally {
      setSaving(false);
    }
  };

  if (!word) return null;

  return (
    <div className="w-full lg:w-[420px] shrink-0 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col h-full overflow-hidden shadow-xl lg:shadow-none">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Word Teacher
          </span>
          <div className="flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-xs">
            <button
              onClick={() => setAccent('us')}
              className={`px-2 py-0.5 rounded-md font-medium transition ${
                accent === 'us'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              US
            </button>
            <button
              onClick={() => setAccent('uk')}
              className={`px-2 py-0.5 rounded-md font-medium transition ${
                accent === 'uk'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              UK
            </button>
          </div>
        </div>
        <button
          onClick={() => {
            teacherAbortRef.current = true;
            speechController.stop();
            onClose();
          }}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Close dictionary panel"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Mode Switcher */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 px-5 gap-4 text-sm">
        <button
          onClick={() => setActiveTab('dictionary')}
          className={`py-2.5 font-medium border-b-2 transition ${
            activeTab === 'dictionary'
              ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          Dictionary
        </button>
        <button
          onClick={() => setActiveTab('teacher')}
          className={`py-2.5 font-medium border-b-2 flex items-center gap-1.5 transition ${
            activeTab === 'teacher'
              ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          Listen to Learn
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {loading && (
          <div className="flex flex-col items-center justify-center py-16 text-slate-500 gap-3">
            <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
            <span className="text-sm">Looking up "{word}"...</span>
          </div>
        )}

        {error && !loading && (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-sm">
            {error}
          </div>
        )}

        {entry && !loading && (
          <>
            {/* Word Hero */}
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                    {entry.display_word}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-sm text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-emerald-700 dark:text-emerald-400">
                      {entry.friendly_pronunciation}
                    </span>
                    {(accent === 'uk' ? entry.ipa_uk : entry.ipa_us) && (
                      <span className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                        {accent === 'uk' ? entry.ipa_uk : entry.ipa_us}
                      </span>
                    )}
                    <span className="italic text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
                      {entry.part_of_speech}
                    </span>
                  </div>
                </div>

                <button
                  onClick={handleSaveVocab}
                  disabled={saving || saved}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    saved
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  {saved ? <Check className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                  {saved ? 'Saved' : 'Add to Vocabulary'}
                </button>
              </div>

              {/* Required Audio Control Buttons */}
              <div className="grid grid-cols-2 gap-2 mt-4">
                <button
                  onClick={() => playWord(entry.word, 0.65)}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 transition"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  🔊 Slow Pronunciation
                </button>
                <button
                  onClick={() => playWord(entry.word, 1.0)}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 transition"
                >
                  <Play className="w-3.5 h-3.5" />
                  ▶ Normal Pronunciation
                </button>
                <button
                  onClick={() => playWord(entry.word, 0.9)}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 transition"
                >
                  <Headphones className="w-3.5 h-3.5" />
                  🎧 Listen Again
                </button>
                <button
                  onClick={() => playWord(entry.examples?.[0] || entry.word, 0.7)}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 transition"
                >
                  🐢 Slow Reading
                </button>
              </div>

              {audioStatus && (
                <div className="mt-2 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                  {audioStatus}
                </div>
              )}
            </div>

            {/* Hindi Meaning Card */}
            <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Hindi Meaning (हिंदी अर्थ)
              </div>
              <div className="text-lg font-semibold text-slate-900 dark:text-white mt-0.5">
                {entry.hindi_meaning}
              </div>
            </div>

            {activeTab === 'teacher' ? (
              /* Listen to Learn Mode */
              <div className="space-y-4">
                <button
                  onClick={runListenToLearnLesson}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold hover:opacity-90 transition flex items-center justify-center gap-2"
                >
                  <GraduationCap className="w-4 h-4" />
                  Start Guided Teacher Lesson
                </button>

                {/* Syllables & Stress */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Syllable Breakdown & Stress
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(entry.syllables || []).map((syl, idx) => {
                      const isStressed = idx === entry.stressed_syllable;
                      return (
                        <span
                          key={idx}
                          className={`px-3 py-1.5 rounded-lg text-sm font-semibold border ${
                            isStressed
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {isStressed ? syl.toUpperCase() : syl}
                          {isStressed && (
                            <span className="ml-1 text-[10px] opacity-85">(stress)</span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {entry.stress_explanation}
                  </p>
                </div>

                {/* Step checklist */}
                <div className="space-y-2 text-xs">
                  {[
                    '1. Listen slowly & clearly',
                    '2. Listen at normal conversational speed',
                    '3. Learn syllable stress pattern',
                    '4. Hear it in an English sentence',
                  ].map((label, idx) => (
                    <div
                      key={label}
                      className={`px-3 py-2 rounded-lg border transition ${
                        teacherStep === idx
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800 dark:bg-emerald-950/50 dark:border-emerald-700 dark:text-emerald-300 font-semibold'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {label}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              /* Dictionary Details */
              <div className="space-y-4">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                    English Definition
                  </h3>
                  <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                    {entry.definition}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    Example (English & Hindi)
                  </h3>
                  <div className="space-y-2.5">
                    {(entry.examples || []).slice(0, 1).map((ex, i) => (
                      <div
                        key={i}
                        className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                              English Example
                            </span>
                            <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed mt-0.5">
                              "{ex}"
                            </p>
                          </div>
                          <button
                            onClick={() => playWord(ex, 0.9)}
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 shrink-0"
                            title="Listen to sentence"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                        </div>
                        {entry.examples_hindi?.[i] && (
                          <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                              Hindi Meaning (हिंदी उदाहरण)
                            </span>
                            <p className="text-xs font-medium text-indigo-800 dark:text-indigo-300 mt-0.5 leading-relaxed">
                              {entry.examples_hindi[i]}
                            </p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {(entry.synonyms?.length > 0 || entry.antonyms?.length > 0) && (
                  <div className="grid grid-cols-1 gap-3">
                    {entry.synonyms?.length > 0 && (
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                          Synonyms
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {entry.synonyms.map((s) => (
                            <span
                              key={s}
                              className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-medium"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {entry.antonyms?.length > 0 && (
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                          Antonyms
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {entry.antonyms.map((a) => (
                            <span
                              key={a}
                              className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-medium"
                            >
                              {a}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Repeat After Me Mic Practice */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <button
                onClick={handleRepeatAfterMe}
                className={`w-full py-2.5 px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition ${
                  listening
                    ? 'bg-rose-600 text-white animate-pulse'
                    : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                }`}
              >
                {listening ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                {listening ? 'Stop Listening' : '🎤 Repeat After Me'}
              </button>

              {micError && (
                <div className="text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                  <MicOff className="w-3.5 h-3.5 shrink-0" />
                  <span>{micError}</span>
                </div>
              )}

              {spokenText && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs space-y-1.5">
                  <div className="text-slate-500">
                    You said: <span className="font-medium text-slate-900 dark:text-white">"{spokenText}"</span>
                  </div>
                  {speechEval && (
                    <>
                      <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                        Accuracy: {speechEval.accuracy}%
                      </div>
                      <p className="text-slate-600 dark:text-slate-300">{speechEval.feedback}</p>
                    </>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
