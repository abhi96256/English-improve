import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Highlighter,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Search,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import DictionaryTeacherPanel from '../components/DictionaryTeacherPanel';
import { api } from '../lib/api';
import {
  compareSpeech,
  createSpeechRecognizer,
  isSpeechRecognitionSupported,
  speechController,
} from '../lib/speech';

const SPEEDS = [0.5, 0.75, 1.0, 1.25];

export default function ReadingRoom({
  documentId,
  settings,
  onUpdateSettings,
  onOpenLibrary,
  onVocabAdded,
}) {
  const [docMeta, setDocMeta] = useState(null);
  const [pageData, setPageData] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Reader controls
  const [selectedWord, setSelectedWord] = useState('');
  const [selectedContext, setSelectedContext] = useState('');
  const [highlightMode, setHighlightMode] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);

  // Audio & Speaking state
  const [activeParaIdx, setActiveParaIdx] = useState(null);
  const [activeWordIdx, setActiveWordIdx] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [ttsSpeed, setTtsSpeed] = useState(settings?.tts_speed || 1.0);
  const [accent, setAccent] = useState(settings?.preferred_accent || 'us');

  // Repeat after me for paragraph/sentence
  const [practiceParaIdx, setPracticeParaIdx] = useState(null);
  const [listening, setListening] = useState(false);
  const [spokenText, setSpokenText] = useState('');
  const [speechEval, setSpeechEval] = useState(null);
  const recognizerRef = useRef(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (settings?.preferred_accent) setAccent(settings.preferred_accent);
    if (settings?.tts_speed) setTtsSpeed(settings.tts_speed);
  }, [settings]);

  // Load document metadata
  useEffect(() => {
    if (!documentId) return;
    setLoading(true);
    setError('');
    api
      .getDocument(documentId)
      .then((doc) => {
        setDocMeta(doc);
        setCurrentPage(doc.last_page || 1);
      })
      .catch((err) => setError(err.message || 'Failed to load document.'))
      .finally(() => setLoading(false));

    return () => {
      speechController.stop();
      recognizerRef.current?.stop();
    };
  }, [documentId]);

  // Load page content & save progress
  useEffect(() => {
    if (!documentId || !docMeta) return;
    setLoading(true);
    speechController.stop();
    setIsPlaying(false);
    setIsPaused(false);
    setActiveParaIdx(null);
    setActiveWordIdx(-1);

    api
      .getDocumentPage(documentId, currentPage)
      .then((data) => {
        setPageData(data);
        if (scrollRef.current) scrollRef.current.scrollTop = 0;
        api.updateProgress(documentId, { last_page: currentPage, scroll_position: 0 }).catch(() => {});
      })
      .catch((err) => setError(err.message || 'Failed to load page.'))
      .finally(() => setLoading(false));
  }, [documentId, currentPage, docMeta?.id]);

  // Track reading time every 15 seconds while Reading Room is open with a document
  useEffect(() => {
    if (!documentId) return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        api.logReadingTime(documentId, 15).catch(() => {});
      }
    }, 15000);
    return () => clearInterval(timer);
  }, [documentId]);

  const paragraphs = useMemo(() => {
    if (!pageData?.content) return [];
    return pageData.content.split(/\n\n+/).filter((p) => p.trim());
  }, [pageData]);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim() || !documentId) return;
    try {
      const res = await api.searchDocument(documentId, searchQuery.trim());
      setSearchResults(res.matches || []);
    } catch {
      setSearchResults([]);
    }
  };

  const handleWordClick = async (rawToken, pIdx, wIdx) => {
    const clean = rawToken.replace(/^[^a-zA-Z]+|[^a-zA-Z]+$/g, '');
    if (!clean) return;

    if (highlightMode) {
      const existing = (pageData?.highlights || []).find(
        (h) => h.paragraph_index === pIdx && h.word_start === wIdx
      );
      if (existing) {
        await api.deleteHighlight(documentId, existing.id);
        setPageData((prev) => ({
          ...prev,
          highlights: prev.highlights.filter((h) => h.id !== existing.id),
        }));
      } else {
        const created = await api.addHighlight(documentId, {
          page_number: currentPage,
          paragraph_index: pIdx,
          word_start: wIdx,
          word_end: wIdx,
          selected_text: clean,
          color: 'amber',
        });
        setPageData((prev) => ({
          ...prev,
          highlights: [...(prev.highlights || []), created],
        }));
      }
      return;
    }

    // Extract the sentence containing the clicked word for real-world context
    const paraText = paragraphs[pIdx] || '';
    const sentences = paraText.match(/[^.!?]+[.!?]+/g) || [paraText];
    const matchingSentence =
      sentences.find((s) => s.toLowerCase().includes(clean.toLowerCase())) || paraText.slice(0, 180);
    setSelectedContext(matchingSentence.trim());
    setSelectedWord(clean);
  };

  const toggleBookmarkParagraph = async (pIdx, text) => {
    const existing = (pageData?.bookmarks || []).find((b) => b.paragraph_index === pIdx);
    if (existing) {
      await api.deleteBookmark(documentId, existing.id);
      setPageData((prev) => ({
        ...prev,
        bookmarks: prev.bookmarks.filter((b) => b.id !== existing.id),
      }));
    } else {
      const created = await api.addBookmark(documentId, {
        page_number: currentPage,
        paragraph_index: pIdx,
        excerpt: text.slice(0, 160),
      });
      setPageData((prev) => ({
        ...prev,
        bookmarks: [...(prev.bookmarks || []), created],
      }));
    }
  };

  const playParagraph = async (pIdx, text, customSpeed = ttsSpeed) => {
    setActiveParaIdx(pIdx);
    setActiveWordIdx(0);
    setIsPlaying(true);
    setIsPaused(false);
    try {
      await speechController.speak(text, {
        accent,
        speed: customSpeed,
        onWordIndex: (idx) => setActiveWordIdx(idx),
        onEnd: () => {
          setIsPlaying(false);
          setIsPaused(false);
          setActiveWordIdx(-1);
        },
        onError: () => {
          setIsPlaying(false);
          setIsPaused(false);
        },
      });
    } catch {
      setIsPlaying(false);
      setIsPaused(false);
    }
  };

  const handlePauseResume = () => {
    if (isPaused) {
      speechController.resume();
      setIsPaused(false);
    } else {
      speechController.pause();
      setIsPaused(true);
    }
  };

  const handleStopAudio = () => {
    speechController.stop();
    setIsPlaying(false);
    setIsPaused(false);
    setActiveWordIdx(-1);
  };

  const startParagraphRepeat = (pIdx, paraText) => {
    if (listening && practiceParaIdx === pIdx) {
      recognizerRef.current?.stop();
      setListening(false);
      return;
    }
    if (!isSpeechRecognitionSupported()) {
      alert('Speech recognition is not supported in this browser. Please use Chrome or Edge.');
      return;
    }
    // Use first 2 sentences if paragraph is long for comfortable speaking practice
    const sentences = paraText.match(/[^.!?]+[.!?]+/g) || [paraText];
    const target = sentences.slice(0, 2).join(' ').trim();

    setPracticeParaIdx(pIdx);
    setSpokenText('');
    setSpeechEval(null);

    const rec = createSpeechRecognizer({
      accent,
      onResult: (transcript, isFinal) => {
        setSpokenText(transcript);
        if (isFinal && transcript) {
          const result = compareSpeech(target, transcript);
          setSpeechEval({ ...result, target });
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
      onError: () => setListening(false),
      onEnd: () => setListening(false),
    });

    if (rec) {
      recognizerRef.current = rec;
      setListening(true);
      rec.start();
    }
  };

  if (!documentId) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
        <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center mb-4">
          <BookOpen className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
          Select a book or article to read
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mt-2">
          Upload a PDF, TXT, or EPUB file in your library, then click any word while reading to hear natural pronunciation and Hindi meaning.
        </p>
        <button
          onClick={onOpenLibrary}
          className="mt-5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition"
        >
          Go to My Library
        </button>
      </div>
    );
  }

  const fontSize = settings?.font_size || 18;
  const lineSpacing = settings?.line_spacing || 1.8;

  return (
    <div className="flex-1 flex h-full overflow-hidden">
      {/* Main Reader Column */}
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#FAF9F6] dark:bg-slate-950">
        {/* Compact Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <h1 className="text-sm font-semibold text-slate-900 dark:text-white truncate max-w-[240px] sm:max-w-md">
              {docMeta?.title || 'Loading...'}
            </h1>
            <p className="text-xs text-slate-500">
              Page {currentPage} of {docMeta?.total_pages || 1} · Click any word for dictionary & audio
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Speed selector */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5 text-xs">
              {SPEEDS.map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    setTtsSpeed(s);
                    onUpdateSettings?.({ tts_speed: s });
                  }}
                  className={`px-2 py-1 rounded-md font-medium transition ${
                    ttsSpeed === s
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>

            {/* Font size */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 rounded-lg px-2 py-1 text-xs">
              <button
                onClick={() => onUpdateSettings?.({ font_size: Math.max(14, fontSize - 2) })}
                className="px-1 font-semibold text-slate-600 dark:text-slate-300"
                title="Decrease font size"
              >
                A-
              </button>
              <span className="text-slate-400">|</span>
              <button
                onClick={() => onUpdateSettings?.({ font_size: Math.min(26, fontSize + 2) })}
                className="px-1 font-semibold text-slate-600 dark:text-slate-300"
                title="Increase font size"
              >
                A+
              </button>
            </div>

            {/* Line spacing */}
            <button
              onClick={() =>
                onUpdateSettings?.({
                  line_spacing: lineSpacing >= 2.1 ? 1.5 : Number((lineSpacing + 0.2).toFixed(1)),
                })
              }
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
              title="Adjust line spacing"
            >
              Spacing {lineSpacing}
            </button>

            {/* Highlight mode */}
            <button
              onClick={() => setHighlightMode((v) => !v)}
              className={`p-2 rounded-lg text-xs transition ${
                highlightMode
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
              title="Toggle word highlight mode"
            >
              <Highlighter className="w-4 h-4" />
            </button>

            {/* Search */}
            <button
              onClick={() => setSearchOpen((v) => !v)}
              className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
              title="Search inside document"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Bookmarks */}
            <button
              onClick={() => setBookmarksOpen((v) => !v)}
              className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
              title="View bookmarks"
            >
              <Bookmark className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search Drawer */}
        {searchOpen && (
          <div className="px-5 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
            <form onSubmit={handleSearch} className="flex gap-2 max-w-xl">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search words in this document..."
                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
              >
                Find
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </form>
            {searchResults.length > 0 && (
              <div className="mt-2 max-h-36 overflow-y-auto space-y-1">
                {searchResults.map((m, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      setCurrentPage(m.page_number);
                      setSearchOpen(false);
                    }}
                    className="w-full text-left text-xs p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                  >
                    <span className="font-semibold text-emerald-600 mr-2">Page {m.page_number}:</span>
                    {m.snippet}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Bookmarks Drawer */}
        {bookmarksOpen && (
          <div className="px-5 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Bookmarks ({docMeta?.bookmarks?.length || 0})
              </span>
              <button onClick={() => setBookmarksOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            {(pageData?.bookmarks?.length || 0) === 0 ? (
              <p className="text-xs text-slate-500">
                No bookmarks on this page yet. Click the bookmark icon next to any paragraph.
              </p>
            ) : (
              <div className="space-y-1.5">
                {pageData.bookmarks.map((bm) => (
                  <div
                    key={bm.id}
                    className="flex items-center justify-between text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-800"
                  >
                    <span className="truncate text-slate-700 dark:text-slate-200">
                      "{bm.excerpt}"
                    </span>
                    <button
                      onClick={() => toggleBookmarkParagraph(bm.paragraph_index, bm.excerpt)}
                      className="text-rose-500 ml-2 shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Active Audio Playback Bar */}
        {(isPlaying || isPaused) && (
          <div className="px-5 py-2.5 bg-emerald-600 text-white flex items-center justify-between text-xs font-medium">
            <div className="flex items-center gap-2">
              <Volume2 className="w-4 h-4 animate-pulse" />
              <span>Reading paragraph aloud ({accent.toUpperCase()} · {ttsSpeed}x)</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handlePauseResume}
                className="px-2.5 py-1 rounded-md bg-white/20 hover:bg-white/30 flex items-center gap-1"
              >
                {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                {isPaused ? 'Resume' : 'Pause'}
              </button>
              <button
                onClick={() =>
                  activeParaIdx !== null &&
                  playParagraph(activeParaIdx, paragraphs[activeParaIdx], ttsSpeed)
                }
                className="px-2.5 py-1 rounded-md bg-white/20 hover:bg-white/30 flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Replay
              </button>
              <button
                onClick={handleStopAudio}
                className="px-2.5 py-1 rounded-md bg-white/20 hover:bg-white/30 flex items-center gap-1"
              >
                <Square className="w-3.5 h-3.5" />
                Stop
              </button>
            </div>
          </div>
        )}

        {/* Reading Canvas */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 sm:px-8 py-8">
          <div className="max-w-3xl mx-auto">
            {error && (
              <div className="p-4 rounded-xl bg-rose-50 text-rose-700 text-sm mb-4">{error}</div>
            )}

            {loading ? (
              <div className="space-y-4 py-12 animate-pulse">
                <div className="h-5 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
                <div className="h-5 bg-slate-200 dark:bg-slate-800 rounded w-full" />
                <div className="h-5 bg-slate-200 dark:bg-slate-800 rounded w-5/6" />
              </div>
            ) : (
              <div className="space-y-6">
                {paragraphs.map((para, pIdx) => {
                  const tokens = para.split(/(\s+)/);
                  let wordCounter = -1;
                  const isBookmarked = (pageData?.bookmarks || []).some(
                    (b) => b.paragraph_index === pIdx
                  );
                  const isParaActive = activeParaIdx === pIdx;

                  return (
                    <div
                      key={pIdx}
                      className={`group relative rounded-2xl p-4 sm:p-5 transition ${
                        isParaActive
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/25 ring-1 ring-emerald-200 dark:ring-emerald-800'
                          : 'hover:bg-white/70 dark:hover:bg-slate-900/50'
                      }`}
                    >
                      {/* Paragraph Action Bar */}
                      <div className="flex items-center gap-1.5 mb-2.5 opacity-80 group-hover:opacity-100 transition">
                        <button
                          onClick={() => playParagraph(pIdx, para, ttsSpeed)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-emerald-100/80 text-emerald-800 hover:bg-emerald-200/80 dark:bg-emerald-900/40 dark:text-emerald-300"
                        >
                          <Play className="w-3 h-3" />
                          Listen
                        </button>
                        <button
                          onClick={() => playParagraph(pIdx, para, 0.7)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-amber-100/80 text-amber-800 hover:bg-amber-200/80 dark:bg-amber-900/40 dark:text-amber-300"
                        >
                          🐢 Slow Reading
                        </button>
                        <button
                          onClick={() => startParagraphRepeat(pIdx, para)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                            listening && practiceParaIdx === pIdx
                              ? 'bg-rose-600 text-white animate-pulse'
                              : 'bg-indigo-100/80 text-indigo-800 hover:bg-indigo-200/80 dark:bg-indigo-900/40 dark:text-indigo-300'
                          }`}
                        >
                          <Mic className="w-3 h-3" />
                          {listening && practiceParaIdx === pIdx ? 'Stop' : '🎤 Repeat After Me'}
                        </button>
                        <button
                          onClick={() => toggleBookmarkParagraph(pIdx, para)}
                          className={`ml-auto p-1.5 rounded-lg transition ${
                            isBookmarked
                              ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/50'
                              : 'text-slate-400 hover:text-slate-600'
                          }`}
                          title="Bookmark paragraph"
                        >
                          {isBookmarked ? (
                            <BookmarkCheck className="w-4 h-4" />
                          ) : (
                            <Bookmark className="w-4 h-4" />
                          )}
                        </button>
                      </div>

                      {/* Clickable Words */}
                      <p
                        className="font-reader text-slate-800 dark:text-slate-100 select-text"
                        style={{ fontSize: `${fontSize}px`, lineHeight: lineSpacing }}
                      >
                        {tokens.map((tok, tIdx) => {
                          if (/^\s+$/.test(tok)) return <span key={tIdx}>{tok}</span>;
                          wordCounter += 1;
                          const wIdx = wordCounter;
                          const isSpoken = isParaActive && activeWordIdx === wIdx;
                          const isHighlighted = (pageData?.highlights || []).some(
                            (h) => h.paragraph_index === pIdx && h.word_start === wIdx
                          );

                          return (
                            <span
                              key={tIdx}
                              onClick={() => handleWordClick(tok, pIdx, wIdx)}
                              className={`cursor-pointer rounded px-0.5 transition-colors ${
                                isSpoken
                                  ? 'bg-emerald-500 text-white'
                                  : isHighlighted
                                  ? 'bg-amber-200/80 dark:bg-amber-700/60'
                                  : 'hover:bg-emerald-100/80 dark:hover:bg-emerald-900/50'
                              }`}
                            >
                              {tok}
                            </span>
                          );
                        })}
                      </p>

                      {/* Inline Speaking Feedback for this paragraph */}
                      {practiceParaIdx === pIdx && (spokenText || speechEval) && (
                        <div className="mt-3 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-slate-700 dark:text-slate-200">
                              Speaking Check
                            </span>
                            {speechEval && (
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                {speechEval.accuracy}% Match
                              </span>
                            )}
                          </div>
                          {speechEval ? (
                            <>
                              <div className="flex flex-wrap gap-1">
                                {speechEval.wordResults.map((wr, idx) => (
                                  <span
                                    key={idx}
                                    className={`px-1.5 py-0.5 rounded ${
                                      wr.matched
                                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                        : 'bg-rose-50 text-rose-700 line-through dark:bg-rose-950/50 dark:text-rose-300'
                                    }`}
                                  >
                                    {wr.word}
                                  </span>
                                ))}
                              </div>
                              <p className="text-slate-600 dark:text-slate-300">{speechEval.feedback}</p>
                            </>
                          ) : (
                            <p className="text-slate-500">Listening: "{spokenText}"</p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Page Navigation */}
        <div className="flex items-center justify-between px-5 py-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
          <button
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </button>

          <div className="text-xs font-medium text-slate-500">
            Page {currentPage} of {docMeta?.total_pages || 1}
          </div>

          <button
            disabled={!docMeta || currentPage >= docMeta.total_pages}
            onClick={() => setCurrentPage((p) => Math.min(docMeta.total_pages, p + 1))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium bg-emerald-600 text-white disabled:opacity-40 hover:bg-emerald-700 transition"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Right Word Teacher Panel (Side panel on desktop, bottom sheet on mobile) */}
      {selectedWord && (
        <>
          <div
            className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-xs lg:hidden"
            onClick={() => {
              setSelectedWord('');
              setSelectedContext('');
            }}
          />
          <div className="fixed inset-x-0 bottom-0 z-50 h-[78vh] rounded-t-3xl overflow-hidden shadow-2xl lg:static lg:h-full lg:rounded-none lg:shadow-none lg:z-auto">
            <DictionaryTeacherPanel
              word={selectedWord}
              contextSentence={selectedContext}
              accent={accent}
              onClose={() => {
                setSelectedWord('');
                setSelectedContext('');
              }}
              onVocabAdded={onVocabAdded}
            />
          </div>
        </>
      )}
    </div>
  );
}
