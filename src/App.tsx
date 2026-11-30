import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { Box, LogOut, Menu, Plus, X } from 'lucide-react';
import { auth } from './firebase';
import { subscribeUserBots, subscribeUserProfile, upsertUserProfile } from './services/botService';
import type { MinecraftBot, UserProfile } from './types/bot';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { BotCreator } from './components/BotCreator';
import { BotDashboard } from './components/BotDashboard';

function MainApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [bots, setBots] = useState<MinecraftBot[]>([]);
  const [botsLoaded, setBotsLoaded] = useState(false);

  const [selectedBotId, setSelectedBotId] = useState<string | null>(null);
  const [creatingBot, setCreatingBot] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void upsertUserProfile().catch((err) => {
          console.warn('Profile sync warning:', err);
        });
      } else {
        setBots([]);
        setProfile(null);
        setSelectedBotId(null);
        setBotsLoaded(false);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsubProfile = subscribeUserProfile(user.uid, setProfile);
    const unsubBots = subscribeUserBots(user.uid, (nextBots) => {
      setBots(nextBots);
      setBotsLoaded(true);
      setSelectedBotId((prev) => {
        if (prev && nextBots.some((b) => b.id === prev)) return prev;
        return nextBots.length > 0 ? nextBots[0].id : null;
      });
    });
    return () => {
      unsubProfile();
      unsubBots();
    };
  }, [user]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B0F17] flex items-center justify-center p-6">
        <div className="text-sm text-slate-400 font-mono">Cargando sesión...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const selectedBot = bots.find((b) => b.id === selectedBotId) || null;
  const showCreator = creatingBot || (botsLoaded && bots.length === 0);

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex flex-col lg:flex-row">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-[#111827] border-r border-slate-800 flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4 space-y-5 overflow-y-auto">
          {/* Brand */}
          <div className="flex items-center justify-between px-2 py-1">
            <div className="flex items-center gap-2.5">
              {!avatarFailed ? (
                <img
                  src="/src/assets/images/bot_avatar_voxel_1796078555130.jpg"
                  alt="Emblema VoxelOps"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-7 h-7 rounded-md object-cover border border-slate-700"
                />
              ) : (
                <div className="w-7 h-7 rounded-md bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <Box className="w-4 h-4" />
                </div>
              )}
              <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap">
                VoxelOps
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 text-slate-400 hover:text-white"
              aria-label="Cerrar menú lateral"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Primary Create Bot CTA */}
          <button
            type="button"
            onClick={() => {
              setCreatingBot(true);
              setMobileMenuOpen(false);
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Crear nuevo bot</span>
          </button>

          {/* User Bots List */}
          <div className="space-y-1.5">
            <div className="px-2 text-xs font-medium text-slate-400">
              Tus bots ({bots.length})
            </div>
            {!botsLoaded ? (
              <div className="space-y-2 px-2 py-2">
                <div className="h-11 bg-slate-800/60 rounded-lg animate-pulse" />
                <div className="h-11 bg-slate-800/40 rounded-lg animate-pulse" />
              </div>
            ) : bots.length === 0 ? (
              <p className="px-2 py-3 text-xs text-slate-500">
                Aún no has creado bots. Configura el primero en el panel derecho.
              </p>
            ) : (
              <div className="space-y-1">
                {bots.map((b) => {
                  const isActive = !showCreator && selectedBot?.id === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setSelectedBotId(b.id);
                        setCreatingBot(false);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#0B0F17] border-emerald-500/50 text-white'
                          : 'border-transparent hover:bg-slate-800/60 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold truncate">{b.name}</span>
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            b.status === 'online'
                              ? 'bg-emerald-400'
                              : b.status === 'connecting' || b.status === 'authenticating'
                                ? 'bg-amber-400'
                                : 'bg-slate-600'
                          }`}
                          title={b.status}
                        />
                      </div>
                      <div className="text-xs text-slate-400 truncate mt-0.5">
                        {b.edition === 'java' ? 'Java' : 'Bedrock'} ·{' '}
                        {b.accountType === 'cracked' ? 'Cracked' : 'Premium'}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* User Profile Footer */}
        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-emerald-400 shrink-0">
              {(profile?.preferredHandle || user.displayName || 'O').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-white truncate">
                {profile?.preferredHandle || user.displayName || 'Operador'}
              </div>
              <div className="text-xs text-slate-400 truncate">{user.email}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => signOut(auth)}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 bg-[#0B0F17] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-300 hover:text-white rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract (Breadcrumb left + Primary Action right) */}
        <header className="h-16 px-4 sm:px-8 border-b border-slate-800 flex items-center justify-between gap-8 bg-[#0B0F17]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              aria-label="Abrir navegación"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-400 truncate">
              <span>Bots</span>
              <span className="mx-2 text-slate-600">/</span>
              <span className="text-slate-100 font-medium">
                {showCreator ? 'Crear nuevo bot' : selectedBot?.name || 'Panel'}
              </span>
            </div>
          </div>

          <div className="shrink-0">
            {!showCreator ? (
              <button
                type="button"
                onClick={() => setCreatingBot(true)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-400" />
                <span>Nuevo Bot</span>
              </button>
            ) : (
              bots.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCreatingBot(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Volver al Dashboard
                </button>
              )
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {showCreator ? (
            <BotCreator
              onCreated={(newBotId) => {
                setSelectedBotId(newBotId);
                setCreatingBot(false);
              }}
              onCancel={bots.length > 0 ? () => setCreatingBot(false) : undefined}
            />
          ) : selectedBot ? (
            <BotDashboard
              key={selectedBot.id}
              bot={selectedBot}
              userId={user.uid}
              onBotDeleted={() => setSelectedBotId(null)}
            />
          ) : null}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
