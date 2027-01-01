import {
  BarChart3,
  BookMarked,
  BookOpen,
  Eye,
  LayoutDashboard,
  Library,
  Menu,
  MessageCircleHeart,
  Mic,
  Moon,
  Settings,
  Sun,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'library', label: 'My Library', icon: Library },
  { id: 'reader', label: 'Reading Room', icon: BookOpen },
  { id: 'vocabulary', label: 'My Vocabulary', icon: BookMarked },
  { id: 'speaking', label: 'Speaking Practice', icon: Mic },
  { id: 'conversation', label: 'AI Conversation', icon: MessageCircleHeart },
  { id: 'progress', label: 'Progress', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function Sidebar({
  activeTab,
  onSelectTab,
  theme,
  onToggleTheme,
  mobileOpen,
  onCloseMobile,
}) {
  const navContent = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 w-64 px-4 py-5">
      <div>
        <div className="flex items-center justify-between px-2 mb-8">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-lg shadow-sm">
              F
            </div>
            <div>
              <div className="font-semibold text-slate-900 dark:text-white leading-tight">
                FluentPage
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                English Studio
              </div>
            </div>
          </div>
          {mobileOpen && (
            <button
              onClick={onCloseMobile}
              className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile?.();
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-2">
          Display Mode
        </div>
        <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          {[
            { id: 'light', label: 'Light', icon: Sun, activeCls: 'bg-white text-slate-900 shadow-xs' },
            { id: 'dark', label: 'Dark', icon: Moon, activeCls: 'bg-slate-700 text-white shadow-xs' },
            { id: 'eye', label: 'Eye', icon: Eye, activeCls: 'bg-amber-100 text-amber-900 shadow-xs' },
          ].map((m) => {
            const Icon = m.icon;
            const active = theme === m.id;
            return (
              <button
                key={m.id}
                onClick={() => onToggleTheme(m.id)}
                className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-xs font-medium transition ${
                  active ? m.activeCls : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                }`}
                title={`${m.label} Mode`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{navContent}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{navContent}</div>
        </div>
      )}
    </>
  );
}

export function MobileHeader({ title, onOpenMenu, theme, onToggleTheme }) {
  const nextTheme = theme === 'light' ? 'eye' : theme === 'eye' ? 'dark' : 'light';
  return (
    <header className="lg:hidden flex items-center justify-between px-3 py-2.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30">
      <button
        onClick={onOpenMenu}
        className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        aria-label="Open navigation"
      >
        <Menu className="w-5 h-5" />
      </button>
      <span className="font-semibold text-slate-900 dark:text-white text-sm">{title}</span>
      <button
        onClick={() => onToggleTheme?.(nextTheme)}
        className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        title="Switch Light / Eye / Dark Mode"
      >
        {theme === 'dark' ? (
          <Moon className="w-4 h-4 text-indigo-400" />
        ) : theme === 'eye' ? (
          <Eye className="w-4 h-4 text-amber-600" />
        ) : (
          <Sun className="w-4 h-4 text-amber-500" />
        )}
      </button>
    </header>
  );
}

const MOBILE_TABS = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'library', label: 'Library', icon: Library },
  { id: 'reader', label: 'Read', icon: BookOpen },
  { id: 'speaking', label: 'Speak', icon: Mic },
  { id: 'conversation', label: 'AI Chat', icon: MessageCircleHeart },
];

export function MobileBottomNav({ activeTab, onSelectTab }) {
  return (
    <nav className="lg:hidden shrink-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 px-1 py-1.5 flex items-center justify-around z-30 pb-[max(0.35rem,env(safe-area-inset-bottom))]">
      {MOBILE_TABS.map((item) => {
        const Icon = item.icon;
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            onClick={() => onSelectTab(item.id)}
            className={`flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 rounded-xl text-[11px] font-medium transition ${
              active
                ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50/80 dark:bg-emerald-950/50'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
