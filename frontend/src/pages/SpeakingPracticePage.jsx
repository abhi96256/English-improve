import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Mic,
  MicOff,
  Play,
  Square,
  Volume2,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  compareSpeech,
  createSpeechRecognizer,
  isSpeechRecognitionSupported,
  speechController,
} from '../lib/speech';

const STORIES = [
  {
    id: 'mahabharata-arjuna',
    title: "Mahabharata: Arjuna & The Bird's Eye",
    subtitle: '3-Page Epic Story · Focus & Mastery',
    pages: [
      `Long ago, in the kingdom of Hastinapura, the great teacher Dronacharya trained the young princes in the art of archery and wisdom. Every morning, the Pandavas and Kauravas gathered in the forest clearing, eager to prove their skill. Among them was Arjuna, quiet, observant, and deeply dedicated to his practice. Dronacharya noticed that while the other princes talked about their strength, Arjuna spent hours studying the wind, the weight of his bow, and the stillness of his own breath.

One sunny afternoon, Dronacharya decided to test his students in a way they would never forget. He placed a small wooden bird high on the branch of an ancient banyan tree. Calling the princes together, he drew a line on the earth and raised his hand. "Today," the teacher announced calmly, "only one arrow will decide who truly understands focus."`,

      `First, Dronacharya called Yudhishthira forward. The eldest Pandava stepped up, lifted his heavy bow, and aimed carefully toward the banyan tree. Before releasing the string, Dronacharya asked, "Tell me, what do you see right now?" Yudhishthira replied honestly, "Teacher, I see the sky, the green leaves, my brothers standing behind me, and the wooden bird on the branch." Dronacharya shook his head gently and asked him to step back.

Next came Duryodhana, followed by Bhima and the other princes. Each of them stood at the line, pulled the bowstring tight, and answered the same question. Some spoke of the golden sunlight filtering through the trees, while others described the rough bark of the branch or the distant hills. To every single one of them, Dronacharya gave the same command: "Put down your bow. You are not ready to shoot."`,

      `Finally, it was Arjuna's turn. He walked slowly to the mark, planted his feet firmly on the ground, and raised his bow in one smooth motion. The forest grew silent as every prince watched. Dronacharya asked, "Arjuna, what do you see before you?" Without blinking, Arjuna answered, "I see only the eye of the bird, Guruji."

"Do you not see the tree, the leaves, or your brothers?" Dronacharya pressed. "No, teacher," Arjuna replied steadily. "Nothing else exists for me right now except that single black eye." A rare smile appeared on Dronacharya's face. "Then shoot," he whispered. The arrow flew straight and true, striking the wooden bird's eye cleanly. True excellence, Dronacharya reminded them all, comes when the mind refuses to be distracted.`,
    ],
  },
  {
    id: 'mahabharata-yaksha',
    title: "Mahabharata: The Yaksha's Questions",
    subtitle: '3-Page Epic Story · Wisdom & Patience',
    pages: [
      `During their years of exile in the deep forest, the five Pandava brothers grew terribly thirsty under the scorching afternoon sun. Yudhishthira asked his youngest brother, Sahadeva, to climb a tall tree and search for water. From the high branches, Sahadeva spotted green plants and cranes flying above a distant clearing. Excitedly, he ran toward the crystal-clear lake to bring water back for his brothers.

When Sahadeva reached the water's edge and bent down to drink, a booming, invisible voice echoed across the lake. "Stop, young prince! This lake belongs to me. Do not touch a single drop until you answer my questions." Exhausted and desperate for water, Sahadeva ignored the warning and drank. The moment the water touched his lips, he collapsed unconscious on the bank.`,

      `Growing worried when Sahadeva did not return, Yudhishthira sent Nakula, then Arjuna, and finally mighty Bhima to find him. Each brother arrived at the shimmering lake, saw his siblings lying motionless on the grass, and heard the same mysterious voice demanding answers before drinking. Overcome by thirst and anger, each of them ignored the Yaksha's warning and fell beside the water.

At last, Yudhishthira walked slowly to the shore himself. Seeing his four brave brothers lying still, his heart filled with sorrow. Yet instead of giving in to panic or thirst, he folded his hands respectfully and spoke aloud: "I hear your warning, O spirit of the lake. Ask your questions, and I will answer them to the best of my wisdom."`,

      `Pleased by Yudhishthira's humility, the Yaksha appeared in radiant form and asked a series of deep questions. "What makes the sun shine every day?" Yudhishthira answered, "The power of truth." "What is swifter than the wind?" "The human mind," Yudhishthira replied without hesitation. "What is the greatest wonder in the world?" Yudhishthira reflected for a moment and said, "Every day, people see others pass away, yet those who remain believe they will live forever."

Impressed by his calm, honest, and selfless answers, the Yaksha smiled warmly. Not only did he allow Yudhishthira to drink freely, he also restored life to all four of his brothers. Patience and wisdom, Yudhishthira proved that day, are stronger than any weapon in the world.`,
    ],
  },
  {
    id: 'wise-merchant',
    title: 'The Wise Merchant & The Lost Camel',
    subtitle: '3-Page Classic Tale · Observation & Logic',
    pages: [
      `In an ancient desert town along the Silk Road, there lived an elderly merchant named Tariq who was famous for his sharp eyes and calm mind. People traveled from distant villages just to ask his advice on difficult problems. One cool morning, while walking along a sandy trail outside the city gates, Tariq noticed a series of fresh footprints and broken desert bushes beside the road.

Before long, a breathless traveler came running down the path, looking left and right in panic. "Good sir!" the traveler cried out. "Have you seen a stray camel pass this way? I stopped to rest near the oasis, and when I woke up, my camel had vanished into the desert."`,

      `Tariq looked thoughtfully at the traveler and asked, "Is your camel blind in its right eye, lame in its left front leg, and missing a front tooth?" The traveler's eyes widened in amazement. "Yes! That is my camel! And tell me, was it carrying a sack of wheat on one side and a jar of sweet honey on the other?" Tariq nodded slowly. "Indeed, it was."

Overjoyed, the traveler demanded, "Please tell me where you have hidden my animal, or which way it went!" Tariq smiled gently and replied, "My friend, I have never laid eyes on your camel. I only read the story it left behind on the sand."`,

      `Seeing the traveler's confusion, Tariq explained his clues step by step. "First, the camel ate grass only from the left side of the path, never touching the greener grass on the right—so I knew it was blind in its right eye. Second, one front footprint was much fainter than the others, showing it limped on that leg. Third, wherever it chewed a leaf, a small strip in the center remained untouched because of a missing tooth."

"And what about the wheat and the honey?" the traveler asked eagerly. Tariq pointed down at the trail. "Look closely: ants are carrying fallen grains of wheat on the left side of the road, while flies are buzzing around drops of honey on the right." The traveler bowed deeply in gratitude, followed the fresh tracks, and soon found his camel resting safely behind a sand dune.`,
    ],
  },
];

export default function SpeakingPracticePage({ accent: initialAccent = 'us' }) {
  const [accent, setAccent] = useState(initialAccent);
  const [selectedStoryId, setSelectedStoryId] = useState(STORIES[0].id);
  const [pageIndex, setPageIndex] = useState(0);
  const [customMode, setCustomMode] = useState(false);
  const [targetText, setTargetText] = useState(STORIES[0].pages[0]);

  const [listening, setListening] = useState(false);
  const [spokenText, setSpokenText] = useState('');
  const [evaluation, setEvaluation] = useState(null);
  const [micError, setMicError] = useState('');
  const [history, setHistory] = useState([]);
  const [activeWordIdx, setActiveWordIdx] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);

  const recognizerRef = useRef(null);
  const latestSpokenRef = useRef('');

  useEffect(() => {
    setAccent(initialAccent);
  }, [initialAccent]);

  const currentStory = STORIES.find((s) => s.id === selectedStoryId) || STORIES[0];

  const selectStory = (storyId) => {
    const story = STORIES.find((s) => s.id === storyId);
    if (!story) return;
    speechController.stop();
    setIsPlaying(false);
    setActiveWordIdx(-1);
    setCustomMode(false);
    setSelectedStoryId(storyId);
    setPageIndex(0);
    setTargetText(story.pages[0]);
    setSpokenText('');
    setEvaluation(null);
  };

  const changePage = (newIdx) => {
    speechController.stop();
    setIsPlaying(false);
    setActiveWordIdx(-1);
    setPageIndex(newIdx);
    setTargetText(currentStory.pages[newIdx]);
    setSpokenText('');
    setEvaluation(null);
  };

  const loadHistory = async () => {
    try {
      const data = await api.getDashboardProgress();
      setHistory(data.speaking_history || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadHistory();
    return () => {
      speechController.stop();
      recognizerRef.current?.stop();
    };
  }, []);

  const playTarget = async (speed) => {
    setActiveWordIdx(0);
    setIsPlaying(true);
    try {
      await speechController.speak(targetText, {
        accent,
        speed,
        onWordIndex: (idx) => setActiveWordIdx(idx),
        onEnd: () => {
          setActiveWordIdx(-1);
          setIsPlaying(false);
        },
        onError: () => {
          setActiveWordIdx(-1);
          setIsPlaying(false);
        },
      });
    } catch {
      setActiveWordIdx(-1);
      setIsPlaying(false);
    }
  };

  const stopAudio = () => {
    speechController.stop();
    setIsPlaying(false);
    setActiveWordIdx(-1);
  };

  const finalizeEvaluation = (transcript) => {
    const clean = (transcript || '').trim();
    if (!clean) return;
    const res = compareSpeech(targetText, clean);
    setEvaluation(res);
    api
      .logSpeakingAttempt({
        target_text: targetText.slice(0, 220),
        spoken_text: clean.slice(0, 220),
        accuracy: res.accuracy,
        missed_words: res.missedWords,
        extra_words: res.extraWords,
        feedback: res.feedback,
        accent,
      })
      .then(loadHistory)
      .catch(() => {});
  };

  const toggleMic = () => {
    if (listening) {
      recognizerRef.current?.stop();
      setListening(false);
      finalizeEvaluation(latestSpokenRef.current);
      return;
    }
    if (!isSpeechRecognitionSupported()) {
      setMicError('Web Speech API is not supported in this browser. Please use Google Chrome or Microsoft Edge.');
      return;
    }
    stopAudio();
    setMicError('');
    setSpokenText('');
    latestSpokenRef.current = '';
    setEvaluation(null);

    const rec = createSpeechRecognizer({
      accent,
      continuous: true,
      onResult: (transcript) => {
        setSpokenText(transcript);
        latestSpokenRef.current = transcript;
      },
      onError: (err) => {
        if (err !== 'aborted') {
          setMicError(`Microphone error: ${err}`);
        }
        setListening(false);
      },
      onEnd: () => {
        setListening(false);
        if (latestSpokenRef.current) {
          finalizeEvaluation(latestSpokenRef.current);
        }
      },
    });

    if (rec) {
      recognizerRef.current = rec;
      setListening(true);
      rec.start();
    }
  };

  const words = targetText.trim().split(/\s+/);

  return (
    <div className="flex-1 overflow-y-auto p-6 lg:p-8 max-w-5xl mx-auto w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Speaking Practice</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Read 3-page stories aloud, listen to natural English voices, and see every missed or mispronounced word.
          </p>
        </div>

        <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs font-semibold self-start">
          <button
            onClick={() => setAccent('us')}
            className={`px-3 py-1.5 rounded-lg transition ${
              accent === 'us' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
            }`}
          >
            American (US)
          </button>
          <button
            onClick={() => setAccent('uk')}
            className={`px-3 py-1.5 rounded-lg transition ${
              accent === 'uk' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
            }`}
          >
            British (UK)
          </button>
        </div>
      </div>

      {/* Story Selector Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {STORIES.map((story) => {
          const active = !customMode && selectedStoryId === story.id;
          return (
            <button
              key={story.id}
              onClick={() => selectStory(story.id)}
              className={`text-left p-4 rounded-2xl border transition ${
                active
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-500 ring-1 ring-emerald-500'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-emerald-400'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <BookOpen className="w-3.5 h-3.5" />
                <span>{story.pages.length} Pages</span>
              </div>
              <div className="font-semibold text-slate-900 dark:text-white text-sm mt-1">
                {story.title}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">{story.subtitle}</div>
            </button>
          );
        })}
      </div>

      {/* Main Practice Studio Card */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5 shadow-xs">
        {/* Page Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          {!customMode ? (
            <div className="flex items-center gap-2">
              <button
                disabled={pageIndex === 0}
                onClick={() => changePage(pageIndex - 1)}
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex gap-1">
                {currentStory.pages.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => changePage(idx)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                      pageIndex === idx
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Page {idx + 1}
                  </button>
                ))}
              </div>
              <button
                disabled={pageIndex >= currentStory.pages.length - 1}
                onClick={() => changePage(pageIndex + 1)}
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
              Custom Passage Mode
            </span>
          )}

          <button
            onClick={() => {
              setCustomMode((v) => !v);
              setEvaluation(null);
              setSpokenText('');
            }}
            className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            {customMode ? 'Back to Stories' : 'Paste / Type Your Own Text'}
          </button>
        </div>

        {customMode && (
          <textarea
            rows={5}
            value={targetText}
            onChange={(e) => {
              setTargetText(e.target.value);
              setEvaluation(null);
              setSpokenText('');
            }}
            placeholder="Paste any English story, article, or paragraph here to practice..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        )}

        {/* Story Reading Display with Live Word Highlighting */}
        <div className="p-5 rounded-2xl bg-[#FAF9F6] dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 font-reader text-lg leading-relaxed text-slate-800 dark:text-slate-100">
          {words.map((w, idx) => (
            <span
              key={idx}
              className={`inline-block mr-1.5 px-0.5 rounded transition ${
                activeWordIdx === idx ? 'bg-emerald-500 text-white' : ''
              }`}
            >
              {w}
            </span>
          ))}
        </div>

        {/* Audio & Mic Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => playTarget(0.75)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 text-xs font-semibold"
          >
            <Volume2 className="w-4 h-4" />
            🔊 Slow Reading (0.75x)
          </button>
          <button
            onClick={() => playTarget(1.0)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 text-xs font-semibold"
          >
            <Play className="w-4 h-4" />
            ▶ Normal Reading (1x)
          </button>
          <button
            onClick={() => playTarget(0.9)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 text-xs font-semibold"
          >
            <Headphones className="w-4 h-4" />
            🎧 Listen Again
          </button>
          {isPlaying && (
            <button
              onClick={stopAudio}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300 text-xs font-semibold"
            >
              <Square className="w-3.5 h-3.5" />
              Stop Audio
            </button>
          )}
          <button
            onClick={toggleMic}
            className={`ml-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition ${
              listening
                ? 'bg-rose-600 text-white animate-pulse'
                : 'bg-indigo-600 hover:bg-indigo-700 text-white'
            }`}
          >
            {listening ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            {listening ? 'Stop & Check Pronunciation' : '🎤 Start Reading Aloud'}
          </button>
        </div>

        {listening && (
          <div className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
            🎙️ Listening continuously... Read the page at your own pace, then click "Stop & Check Pronunciation" when finished.
          </div>
        )}

        {micError && (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-sm flex items-center gap-2">
            <MicOff className="w-4 h-4 shrink-0" />
            <span>{micError}</span>
          </div>
        )}

        {/* Evaluation Result */}
        {(spokenText || evaluation) && (
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Pronunciation Check Result
              </span>
              {evaluation && (
                <span
                  className={`text-sm font-bold px-3 py-1 rounded-full ${
                    evaluation.accuracy >= 80
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                  }`}
                >
                  {evaluation.accuracy}% Accuracy
                </span>
              )}
            </div>

            <div className="text-xs text-slate-500">
              <span className="font-semibold text-slate-700 dark:text-slate-300">What we heard: </span>
              "{spokenText}"
            </div>

            {evaluation && (
              <>
                <div className="flex flex-wrap gap-1.5 pt-1 leading-relaxed">
                  {evaluation.wordResults.map((wr, idx) => (
                    <span
                      key={idx}
                      className={`px-1.5 py-0.5 rounded text-xs font-medium ${
                        wr.matched
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                          : 'bg-rose-100 text-rose-800 line-through dark:bg-rose-900/50 dark:text-rose-300'
                      }`}
                    >
                      {wr.word}
                    </span>
                  ))}
                </div>

                {evaluation.missedWords.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                      <AlertCircle className="w-4 h-4" />
                      Missed or Mispronounced Words (click any word to hear correct pronunciation):
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[...new Set(evaluation.missedWords)].slice(0, 20).map((mw, idx) => (
                        <button
                          key={idx}
                          onClick={() => speechController.speak(mw, { accent, speed: 0.7 })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 transition"
                        >
                          <Volume2 className="w-3 h-3" />
                          {mw}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  {evaluation.feedback}
                </p>
              </>
            )}
          </div>
        )}
      </div>

      {/* Recent Speaking History */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Recent Speaking History
        </h2>
        {history.length === 0 ? (
          <p className="text-sm text-slate-500">
            Read a story page aloud above to see your pronunciation history.
          </p>
        ) : (
          <div className="space-y-2.5">
            {history.slice(0, 8).map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="space-y-1">
                  <div className="text-sm font-medium text-slate-900 dark:text-white line-clamp-1">
                    "{item.target_text}"
                  </div>
                  <div className="text-xs text-slate-500 line-clamp-1">
                    Heard: "{item.spoken_text}" · {item.accent?.toUpperCase()}
                  </div>
                </div>
                <span className="shrink-0 text-xs font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 self-start sm:self-center">
                  {item.accuracy}%
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
