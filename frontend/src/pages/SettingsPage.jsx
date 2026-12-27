import { useState } from 'react';
import { Check, Settings as SettingsIcon } from 'lucide-react';

export default function SettingsPage({ settings, onUpdateSettings }) {
  const [savedToast, setSavedToast] = useState(false);

  const update = async (patch) => {
    await onUpdateSettings(patch);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1800);
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 lg:p-8 max-w-3xl mx-auto w-full space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <SettingsIcon className="w-6 h-6 text-emerald-600" />
            Settings
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Customize your pronunciation accent, reading comfort, and daily goals.
          </p>
        </div>
        {savedToast && (
          <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
            <Check className="w-3.5 h-3.5" /> Saved
          </span>
        )}
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
        {/* Preferred Accent */}
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Preferred English Accent
            </div>
            <div className="text-xs text-slate-500">
              Used for word pronunciation, paragraph reading, and speech recognition.
            </div>
          </div>
          <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs font-semibold">
            <button
              onClick={() => update({ preferred_accent: 'us' })}
              className={`px-3 py-1.5 rounded-lg ${
                settings.preferred_accent === 'us'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              American (US)
            </button>
            <button
              onClick={() => update({ preferred_accent: 'uk' })}
              className={`px-3 py-1.5 rounded-lg ${
                settings.preferred_accent === 'uk'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              British (UK)
            </button>
          </div>
        </div>

        {/* Default TTS Speed */}
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Default Reading Speed
            </div>
            <div className="text-xs text-slate-500">
              Choose how fast the AI teacher reads sentences aloud.
            </div>
          </div>
          <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs font-semibold">
            {[0.5, 0.75, 1.0, 1.25].map((spd) => (
              <button
                key={spd}
                onClick={() => update({ tts_speed: spd })}
                className={`px-3 py-1.5 rounded-lg ${
                  settings.tts_speed === spd
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>

        {/* Theme */}
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">Appearance</div>
            <div className="text-xs text-slate-500">Switch between Light and Dark reading themes.</div>
          </div>
          <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs font-semibold">
            {[
              { id: 'light', label: 'Light' },
              { id: 'dark', label: 'Dark' },
              { id: 'eye', label: 'Eye Mode' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => update({ theme: t.id })}
                className={`px-3 py-1.5 rounded-lg ${
                  settings.theme === t.id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Daily Goal */}
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Daily Reading Goal (minutes)
            </div>
            <div className="text-xs text-slate-500">Target reading duration per day.</div>
          </div>
          <div className="flex items-center gap-2">
            {[10, 15, 20, 30].map((mins) => (
              <button
                key={mins}
                onClick={() => update({ daily_goal_minutes: mins })}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  settings.daily_goal_minutes === mins
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {mins}m
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
