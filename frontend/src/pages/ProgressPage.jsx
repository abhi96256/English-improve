import { useEffect, useState } from 'react';
import { BarChart3, Flame, Mic } from 'lucide-react';
import { api } from '../lib/api';

export default function ProgressPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getDashboardProgress()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex-1 p-8 max-w-5xl mx-auto w-full">
        <div className="h-64 rounded-2xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
      </div>
    );
  }

  const maxMinutes = Math.max(15, ...(data?.weekly_reading || []).map((d) => d.minutes));

  return (
    <div className="flex-1 overflow-y-auto p-6 lg:p-8 max-w-5xl mx-auto w-full space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Learning Progress</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Track your reading consistency, vocabulary mastery, and speaking accuracy.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 text-sm font-semibold">
          <Flame className="w-4 h-4" />
          {data?.streak_days || 0} Day Streak
        </div>
      </div>

      {/* Weekly Reading Chart */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <BarChart3 className="w-4 h-4 text-emerald-600" />
          Last 7 Days Reading Time (Minutes)
        </div>
        <div className="grid grid-cols-7 gap-3 items-end h-44 pt-4">
          {(data?.weekly_reading || []).map((day) => {
            const heightPct = Math.max(4, Math.round((day.minutes / maxMinutes) * 100));
            return (
              <div key={day.date} className="flex flex-col items-center gap-2 h-full justify-end">
                <span className="text-[11px] font-medium text-slate-500">{day.minutes}m</span>
                <div className="w-full max-w-[40px] bg-slate-100 dark:bg-slate-800 rounded-t-lg flex items-end h-28 overflow-hidden">
                  <div
                    className="w-full bg-emerald-500 rounded-t-lg transition-all"
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span className="text-[11px] text-slate-400">{day.date.slice(5)}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Vocabulary Progress */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold text-slate-900 dark:text-white">Vocabulary Mastery</span>
          <span className="text-slate-500">
            {data?.words_learned || 0} learned out of {data?.total_words || 0} saved
          </span>
        </div>
        <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-emerald-500 rounded-full transition-all"
            style={{
              width: `${
                data?.total_words ? Math.round((data.words_learned / data.total_words) * 100) : 0
              }%`,
            }}
          />
        </div>
      </div>

      {/* Speaking History */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <Mic className="w-4 h-4 text-indigo-600" />
          Speaking Practice History ({data?.speaking_history?.length || 0})
        </div>
        {(data?.speaking_history || []).length === 0 ? (
          <p className="text-sm text-slate-500">No speaking sessions recorded yet.</p>
        ) : (
          <div className="space-y-2.5">
            {data.speaking_history.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <div className="text-sm font-medium text-slate-900 dark:text-white">
                    "{item.target_text}"
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Spoken: "{item.spoken_text}" · {item.feedback}
                  </div>
                </div>
                <span className="shrink-0 text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">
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
