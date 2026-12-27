import { useEffect, useState } from 'react';
import {
  BookMarked,
  CheckCircle2,
  GraduationCap,
  Play,
  RotateCw,
  Search,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { api } from '../lib/api';
import { speechController } from '../lib/speech';

export default function VocabularyPage({ accent = 'us' }) {
  const [words, setWords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all'); // all | learning | learned

  // Daily Revision mode
  const [revisionOpen, setRevisionOpen] = useState(false);
  const [revisionDeck, setRevisionDeck] = useState([]);
  const [deckIdx, setDeckIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const loadWords = async () => {
    setLoading(true);
    try {
      const params = {};
      if (filter !== 'all') params.status = filter;
      if (search.trim()) params.q = search.trim();
      const data = await api.listVocabulary(params);
      setWords(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWords();
  }, [filter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadWords();
  };

  const toggleStatus = async (item) => {
    const next = item.status === 'learned' ? 'learning' : 'learned';
    const updated = await api.updateVocabulary(item.id, { status: next });
    setWords((prev) => prev.map((w) => (w.id === item.id ? updated : w)));
  };

  const handleDelete = async (id) => {
    await api.deleteVocabulary(id);
    setWords((prev) => prev.filter((w) => w.id !== id));
  };

  const startDailyRevision = async () => {
    const deck = await api.getDailyRevision(15);
    if (!deck.length) return;
    setRevisionDeck(deck);
    setDeckIdx(0);
    setRevealed(false);
    setRevisionOpen(true);
    speechController.speak(deck[0].word, { accent, speed: 0.85 }).catch(() => {});
  };

  const markRevisionResult = async (knewIt) => {
    const current = revisionDeck[deckIdx];
    if (current) {
      await api.updateVocabulary(current.id, {
        status: knewIt ? 'learned' : 'learning',
        reviewed: true,
      });
    }
    if (deckIdx + 1 < revisionDeck.length) {
      const nextIdx = deckIdx + 1;
      setDeckIdx(nextIdx);
      setRevealed(false);
      speechController.speak(revisionDeck[nextIdx].word, { accent, speed: 0.85 }).catch(() => {});
    } else {
      setRevisionOpen(false);
      loadWords();
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 lg:p-8 max-w-6xl mx-auto w-full space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">My Vocabulary</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Words saved from your reading sessions with Hindi meanings, pronunciation, and daily revision.
          </p>
        </div>
        <button
          onClick={startDailyRevision}
          disabled={words.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition disabled:opacity-50"
        >
          <Sparkles className="w-4 h-4" />
          Daily Revision Session
        </button>
      </div>

      {/* Revision Modal / Card */}
      {revisionOpen && revisionDeck[deckIdx] && (
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border-2 border-emerald-500 shadow-lg space-y-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span className="flex items-center gap-1.5 text-emerald-600">
              <GraduationCap className="w-4 h-4" />
              Daily Revision · Card {deckIdx + 1} of {revisionDeck.length}
            </span>
            <button onClick={() => setRevisionOpen(false)} className="text-slate-400 hover:text-slate-600">
              Close
            </button>
          </div>

          <div className="text-center py-6 space-y-3">
            <h2 className="text-3xl font-bold text-slate-900 dark:text-white capitalize">
              {revisionDeck[deckIdx].word}
            </h2>
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={() =>
                  speechController.speak(revisionDeck[deckIdx].word, { accent, speed: 0.65 })
                }
                className="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 text-xs font-semibold"
              >
                🔊 Slow
              </button>
              <button
                onClick={() =>
                  speechController.speak(revisionDeck[deckIdx].word, { accent, speed: 1.0 })
                }
                className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 text-xs font-semibold"
              >
                ▶ Normal
              </button>
            </div>

            {revealed ? (
              <div className="max-w-lg mx-auto pt-4 space-y-2 text-sm">
                <div className="text-emerald-600 font-medium">
                  {revisionDeck[deckIdx].pronunciation} {revisionDeck[deckIdx].ipa}
                </div>
                <div className="text-lg font-semibold text-indigo-700 dark:text-indigo-300">
                  {revisionDeck[deckIdx].hindi_meaning}
                </div>
                <p className="text-slate-600 dark:text-slate-300">{revisionDeck[deckIdx].definition}</p>
                {revisionDeck[deckIdx].example_sentence && (
                  <p className="italic text-slate-500">"{revisionDeck[deckIdx].example_sentence}"</p>
                )}
              </div>
            ) : (
              <button
                onClick={() => setRevealed(true)}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                <RotateCw className="w-4 h-4" />
                Reveal Meaning
              </button>
            )}
          </div>

          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              onClick={() => markRevisionResult(false)}
              className="px-5 py-2.5 rounded-xl bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200 text-sm font-semibold"
            >
              Still Learning
            </button>
            <button
              onClick={() => markRevisionResult(true)}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
            >
              I Know This
            </button>
          </div>
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search English word or Hindi meaning..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-medium"
          >
            Search
          </button>
        </form>

        <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs font-medium">
          {['all', 'learning', 'learned'].map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-3.5 py-1.5 rounded-lg capitalize transition ${
                filter === tab
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Word Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
          ))}
        </div>
      ) : words.length === 0 ? (
        <div className="text-center py-14 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <BookMarked className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-800 dark:text-slate-200">
            No vocabulary words yet
          </h3>
          <p className="text-sm text-slate-500 mt-1">
            Click any word while reading in the Reading Room and press "Add to Vocabulary".
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {words.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white capitalize">
                        {item.word}
                      </h3>
                      <span className="text-xs italic text-slate-400">{item.part_of_speech}</span>
                    </div>
                    <div className="text-xs text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
                      {item.pronunciation} {item.ipa && `· ${item.ipa}`}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => speechController.speak(item.word, { accent, speed: 0.7 })}
                      className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                      title="Slow pronunciation"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => speechController.speak(item.word, { accent, speed: 1.0 })}
                      className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                      title="Normal pronunciation"
                    >
                      <Play className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(item.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                      title="Delete word"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-2 text-base font-semibold text-indigo-700 dark:text-indigo-300">
                  {item.hindi_meaning}
                </div>
                {item.definition && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {item.definition}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-[11px] text-slate-400">
                  Reviewed {item.review_count || 0} times
                </span>
                <button
                  onClick={() => toggleStatus(item)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition ${
                    item.status === 'learned'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {item.status === 'learned' ? 'Learned' : 'Learning'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
