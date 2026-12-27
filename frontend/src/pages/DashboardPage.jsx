import { useEffect, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Clock,
  Flame,
  Library,
  Mic,
  Trophy,
} from 'lucide-react';
import { api } from '../lib/api';

function formatDuration(seconds) {
  const mins = Math.floor((seconds || 0) / 60);
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hrs}h ${rem}m`;
}

export default function DashboardPage({ onNavigate, onOpenDocument }) {
  const [stats, setStats] = useState(null);
  const [recentDocs, setRecentDocs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.getDashboardProgress(), api.listDocuments()])
      .then(([prog, docs]) => {
        setStats(prog);
        setRecentDocs(docs.slice(0, 3));
      })
      .finally(() => setLoading(false));
  }, []);

  const goalSecs = (stats?.daily_goal_minutes || 15) * 60;
  const goalPct = Math.min(100, Math.round(((stats?.daily_reading_seconds || 0) / goalSecs) * 100));

  return (
    <div className="flex-1 overflow-y-auto p-6 lg:p-8 max-w-6xl mx-auto w-full space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Daily English Practice
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Read a little every day, click unfamiliar words, and speak aloud with confidence.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 text-sm font-semibold">
          <Flame className="w-4 h-4 text-amber-500" />
          {stats?.streak_days || 0} Day Streak
        </div>
      </div>

      {/* Key Metrics */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Daily Reading Time</span>
              <Clock className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">
              {formatDuration(stats?.daily_reading_seconds)}
            </div>
            <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${goalPct}%` }} />
            </div>
            <div className="text-[11px] text-slate-400">
              {goalPct}% of {stats?.daily_goal_minutes || 15} min daily goal
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Words Learned</span>
              <BookMarked className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">
              {stats?.words_learned || 0}
              <span className="text-sm font-normal text-slate-400"> / {stats?.total_words || 0}</span>
            </div>
            <div className="text-xs text-slate-500">
              {stats?.words_learning || 0} currently in revision
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Books Completed</span>
              <Trophy className="w-4 h-4 text-amber-500" />
            </div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">
              {stats?.books_completed || 0}
              <span className="text-sm font-normal text-slate-400"> / {stats?.total_books || 0}</span>
            </div>
            <div className="text-xs text-slate-500">Uploaded reading materials</div>
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Speaking Accuracy</span>
              <Mic className="w-4 h-4 text-rose-500" />
            </div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">
              {stats?.average_speaking_accuracy || 0}%
            </div>
            <div className="text-xs text-slate-500">
              {stats?.speaking_sessions_count || 0} practice sessions
            </div>
          </div>
        </div>
      )}

      {/* Continue Reading + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900 dark:text-white">Continue Reading</h2>
            <button
              onClick={() => onNavigate('library')}
              className="text-xs font-semibold text-emerald-600 hover:underline"
            >
              View All
            </button>
          </div>

          {recentDocs.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <Library className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm text-slate-500">
                Upload a PDF, EPUB, or TXT file to start your first reading session.
              </p>
              <button
                onClick={() => onNavigate('library')}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
              >
                Upload Material
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {recentDocs.map((doc) => {
                const pct = Math.min(100, Math.round(((doc.last_page || 1) / (doc.total_pages || 1)) * 100));
                return (
                  <div
                    key={doc.id}
                    onClick={() => onOpenDocument(doc.id)}
                    className="cursor-pointer p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-emerald-400 transition flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <h3 className="font-medium text-slate-900 dark:text-white truncate">
                        {doc.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Page {doc.last_page} of {doc.total_pages} · {pct}% complete
                      </p>
                    </div>
                    <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                      <BookOpen className="w-3.5 h-3.5" />
                      Read
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3">
          <h2 className="font-semibold text-slate-900 dark:text-white">Quick Practice</h2>
          <button
            onClick={() => onNavigate('speaking')}
            className="w-full p-3.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-left hover:bg-indigo-100 dark:hover:bg-indigo-950/60 transition"
          >
            <div className="text-sm font-semibold text-indigo-900 dark:text-indigo-200">
              🎤 Speaking Practice
            </div>
            <div className="text-xs text-indigo-700/80 dark:text-indigo-300/80 mt-0.5">
              Listen & repeat sentences with mic feedback
            </div>
          </button>
          <button
            onClick={() => onNavigate('vocabulary')}
            className="w-full p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-left hover:bg-emerald-100 dark:hover:bg-emerald-950/60 transition"
          >
            <div className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
              📚 Daily Vocabulary Revision
            </div>
            <div className="text-xs text-emerald-700/80 dark:text-emerald-300/80 mt-0.5">
              Review saved words & Hindi meanings
            </div>
          </button>
          <button
            onClick={() => onNavigate('library')}
            className="w-full p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-left hover:bg-amber-100 dark:hover:bg-amber-950/60 transition"
          >
            <div className="text-sm font-semibold text-amber-900 dark:text-amber-200">
              📄 Upload New Material
            </div>
            <div className="text-xs text-amber-700/80 dark:text-amber-300/80 mt-0.5">
              Add PDF, EPUB, or TXT notes
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
