import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router';
import {
  MessageSquare, Mic, Plus, BarChart3, Settings, Search,
  PanelLeftClose, PanelLeft, Cpu, Rocket, Bot, Sun, Moon,
  Monitor, Loader2, ScrollText, Database, History, X,
} from 'lucide-react';
import { ConversationList } from './ConversationList';
import { useAppStore } from '../../lib/store';

export function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchQuery, setSearchQuery] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);

  const sidebarOpen = useAppStore((s) => s.sidebarOpen);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const createConversation = useAppStore((s) => s.createConversation);
  const selectedModel = useAppStore((s) => s.selectedModel);
  const serverInfo = useAppStore((s) => s.serverInfo);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const modelLoading = useAppStore((s) => s.modelLoading);
  const deepResearch = useAppStore((s) => s.deepResearch);
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);

  const ThemeIcon = settings.theme === 'light' ? Sun : settings.theme === 'dark' ? Moon : Monitor;
  const nextTheme = settings.theme === 'light' ? 'dark' : settings.theme === 'dark' ? 'system' : 'light';

  const handleNewChat = () => {
    createConversation(selectedModel);
    setHistoryOpen(false);
    navigate('/messages');
  };

  const groups = [
    {
      title: 'WORKSPACE',
      items: [
        { path: '/voice-assistant', icon: Mic, label: 'Voice Assistant' },
        { path: '/messages', icon: MessageSquare, label: 'Chat' },
        { path: '/dashboard', icon: BarChart3, label: 'Dashboard' },
      ],
    },
    {
      title: 'INTELLIGENCE',
      items: [
        { path: '/data-sources', icon: Database, label: 'Data Sources' },
        { path: '/agents', icon: Bot, label: 'Agents' },
      ],
    },
    {
      title: 'SYSTEM',
      items: [
        { path: '/logs', icon: ScrollText, label: 'Logs' },
        { path: '/settings', icon: Settings, label: 'Settings' },
        { path: '/get-started', icon: Rocket, label: 'Get Started' },
      ],
    },
  ];

  return (
    <>
      {!sidebarOpen && (
        <button
          onClick={toggleSidebar}
          className="jarvis-sidebar-open fixed top-3 left-3 z-50 p-2.5 rounded-xl cursor-pointer"
          aria-label="Open navigation"
          title="Open navigation"
        >
          <PanelLeft size={18} />
        </button>
      )}

      <aside
        className={`jarvis-sidebar flex flex-col h-full shrink-0 overflow-hidden fixed md:relative z-30 ${
          sidebarOpen ? 'w-[76px]' : 'w-0'
        }`}
        style={{
          width: sidebarOpen ? '76px' : '0px',
          minWidth: sidebarOpen ? '76px' : '0px',
          background: 'var(--color-sidebar)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          borderRight: sidebarOpen ? '1px solid var(--color-border)' : 'none',
        }}
      >
        <div className="jarvis-sidebar-inner flex flex-col items-center h-full w-[76px] min-w-[76px] py-3 gap-3">
          <div className="flex flex-col items-center gap-2">
            <button
              onClick={toggleSidebar}
              className="jarvis-icon-button w-11 h-11 flex items-center justify-center rounded-xl cursor-pointer"
              title="Collapse navigation"
              aria-label="Collapse navigation"
            >
              <PanelLeftClose size={19} />
            </button>

            <button
              onClick={handleNewChat}
              className="jarvis-icon-button w-11 h-11 flex items-center justify-center rounded-xl cursor-pointer"
              title="New session"
              aria-label="New session"
            >
              <Plus size={20} />
            </button>

            <button
              onClick={() => setCommandPaletteOpen(true)}
              className="jarvis-icon-button w-11 h-11 flex items-center justify-center rounded-xl cursor-pointer"
              title={`Select model: ${deepResearch ? 'Deep Research' : selectedModel || serverInfo?.model || 'Select model'}`}
              aria-label="Select AI model"
            >
              {modelLoading ? (
                <Loader2 size={19} className="animate-spin" />
              ) : (
                <Cpu size={19} />
              )}
            </button>

            <button
              onClick={() => setHistoryOpen((value) => !value)}
              className={`jarvis-icon-button w-11 h-11 flex items-center justify-center rounded-xl cursor-pointer ${historyOpen ? 'is-active' : ''}`}
              title="Recent sessions"
              aria-label="Recent sessions"
              aria-expanded={historyOpen}
            >
              <History size={19} />
            </button>
          </div>

          <div className="w-8 border-t my-1" style={{ borderColor: 'var(--color-border)' }} />

          <nav className="jarvis-navigation-scroll flex-1 min-h-0 overflow-y-auto overflow-x-hidden flex flex-col items-center gap-3 py-1 w-full">
            {groups.map((group, groupIndex) => (
              <section key={group.title} className="flex flex-col items-center gap-1.5 w-full">
                {group.items.map((item) => {
                  const active = location.pathname === item.path;
                  const Icon = item.icon;

                  return (
                    <button
                      key={item.path}
                      onClick={() => {
                        setHistoryOpen(false);
                        navigate(item.path);
                      }}
                      className={`jarvis-nav-item ${active ? 'is-active' : ''} w-11 h-11 flex items-center justify-center rounded-xl cursor-pointer`}
                      style={{ padding: 0, gap: 0 }}
                      title={item.label}
                      aria-label={item.label}
                      aria-current={active ? 'page' : undefined}
                    >
                      <span className="jarvis-nav-icon">
                        <Icon size={19} />
                      </span>
                    </button>
                  );
                })}
                {groupIndex < groups.length - 1 && (
                  <div className="w-7 border-t mt-2" style={{ borderColor: 'var(--color-border)' }} />
                )}
              </section>
            ))}
          </nav>

          <div className="flex flex-col items-center">
            <button
              onClick={() => updateSettings({ theme: nextTheme })}
              className="jarvis-icon-button w-11 h-11 flex items-center justify-center rounded-xl cursor-pointer"
              title={`Theme: ${settings.theme} — change to ${nextTheme}`}
              aria-label={`Change theme to ${nextTheme}`}
            >
              <ThemeIcon size={19} />
            </button>
          </div>
        </div>
      </aside>

      {historyOpen && sidebarOpen && (
        <div
          className="jarvis-history-dock fixed left-[84px] top-3 bottom-3 z-50 w-[280px] max-w-[calc(100vw-96px)] flex flex-col rounded-2xl border shadow-2xl p-3"
          style={{
            background: 'var(--color-sidebar)',
            borderColor: 'var(--color-border)',
            backdropFilter: 'blur(24px)',
            WebkitBackdropFilter: 'blur(24px)',
          }}
        >
          <div className="flex items-center justify-between px-1 pb-3">
            <span className="text-xs font-semibold tracking-wider" style={{ color: 'var(--color-text)' }}>
              RECENT SESSIONS
            </span>
            <button
              onClick={() => setHistoryOpen(false)}
              className="jarvis-icon-button w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer"
              title="Close sessions"
              aria-label="Close sessions"
            >
              <X size={16} />
            </button>
          </div>

          <div className="jarvis-search-box flex items-center gap-2 px-3 rounded-xl mb-3">
            <Search size={15} />
            <input
              type="text"
              placeholder="Search conversations"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 min-w-0 py-2.5 bg-transparent outline-none text-xs"
              style={{ color: 'var(--color-text)' }}
            />
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto">
            <ConversationList searchQuery={searchQuery} />
          </div>
        </div>
      )}
    </>
  );
}
