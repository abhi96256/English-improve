import { useEffect, useState } from 'react';
import Sidebar, { MobileBottomNav, MobileHeader } from './components/Sidebar';
import { api } from './lib/api';
import ConversationPage from './pages/ConversationPage';
import DashboardPage from './pages/DashboardPage';
import LibraryPage from './pages/LibraryPage';
import ProgressPage from './pages/ProgressPage';
import ReadingRoom from './pages/ReadingRoom';
import SettingsPage from './pages/SettingsPage';
import SpeakingPracticePage from './pages/SpeakingPracticePage';
import VocabularyPage from './pages/VocabularyPage';

const TAB_TITLES = {
  dashboard: 'Dashboard',
  library: 'My Library',
  reader: 'Reading Room',
  vocabulary: 'My Vocabulary',
  speaking: 'Speaking Practice',
  conversation: 'AI Conversation',
  progress: 'Progress',
  settings: 'Settings',
};

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [activeDocId, setActiveDocId] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [settings, setSettings] = useState({
    preferred_accent: 'us',
    tts_speed: 1.0,
    font_size: 18,
    line_spacing: 1.8,
    theme: 'light',
    daily_goal_minutes: 15,
  });

  useEffect(() => {
    api
      .getSettings()
      .then((s) => setSettings(s))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'eye');
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else if (settings.theme === 'eye') {
      root.classList.add('eye');
    }
  }, [settings.theme]);

  const handleUpdateSettings = async (patch) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    try {
      const updated = await api.updateSettings(patch);
      setSettings(updated);
    } catch {
      // ignore
    }
  };

  const handleOpenDocument = (docId) => {
    setActiveDocId(docId);
    setActiveTab('reader');
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        theme={settings.theme}
        onToggleTheme={(nextTheme) =>
          handleUpdateSettings({
            theme: typeof nextTheme === 'string' ? nextTheme : settings.theme === 'dark' ? 'light' : 'dark',
          })
        }
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {settings.theme === 'eye' && (
        <div
          className="pointer-events-none fixed inset-0 z-50 bg-amber-300/15 mix-blend-multiply"
          aria-hidden="true"
        />
      )}

      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <MobileHeader
          title={TAB_TITLES[activeTab] || 'FluentPage'}
          onOpenMenu={() => setMobileOpen(true)}
          theme={settings.theme}
          onToggleTheme={(nextTheme) => handleUpdateSettings({ theme: nextTheme })}
        />

        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {activeTab === 'dashboard' && (
            <DashboardPage onNavigate={setActiveTab} onOpenDocument={handleOpenDocument} />
          )}
          {activeTab === 'library' && <LibraryPage onOpenDocument={handleOpenDocument} />}
          {activeTab === 'reader' && (
            <ReadingRoom
              documentId={activeDocId}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onOpenLibrary={() => setActiveTab('library')}
            />
          )}
          {activeTab === 'vocabulary' && <VocabularyPage accent={settings.preferred_accent} />}
          {activeTab === 'speaking' && <SpeakingPracticePage accent={settings.preferred_accent} />}
          {activeTab === 'conversation' && <ConversationPage accent={settings.preferred_accent} />}
          {activeTab === 'progress' && <ProgressPage />}
          {activeTab === 'settings' && (
            <SettingsPage settings={settings} onUpdateSettings={handleUpdateSettings} />
          )}
        </div>

        <MobileBottomNav activeTab={activeTab} onSelectTab={setActiveTab} />
      </div>
    </div>
  );
}
