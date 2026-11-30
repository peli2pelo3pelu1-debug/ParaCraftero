import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Backpack,
  Brain,
  Gamepad2,
  Move,
  Power,
  Terminal,
} from 'lucide-react';
import type {
  BotLogEntry,
  BotMacro,
  BotStatus,
  BotTelemetry,
  LogType,
  MinecraftBot,
} from '../types/bot';
import {
  addBotLog,
  subscribeBotLogs,
  updateBotConnectionState,
  updateBotControlSettings,
} from '../services/botService';
import { stripMinecraftColors } from '../utils/mcColors';
import { OverviewTab } from './dashboard/OverviewTab';
import { ConsoleTab } from './dashboard/ConsoleTab';
import { MovementsTab } from './dashboard/MovementsTab';
import { ManualModeTab } from './dashboard/ManualModeTab';
import { AiTab } from './dashboard/AiTab';
import { ActionsTab } from './dashboard/ActionsTab';

type DashboardTab = 'overview' | 'console' | 'movements' | 'manual' | 'ai' | 'actions';

interface BotDashboardProps {
  bot: MinecraftBot;
  userId: string;
  onBotDeleted: () => void;
}

const DEFAULT_HOTBAR = Array.from({ length: 9 }, (_, slot) => ({
  slot,
  item: 'Vacío',
  count: 0,
}));

const INITIAL_TELEMETRY: BotTelemetry = {
  x: 0,
  y: 64,
  z: 0,
  yaw: 0,
  pitch: 0,
  health: 20,
  food: 20,
  xpLevel: 0,
  dimension: 'Overworld',
  sneaking: false,
  sprinting: false,
  activeSlot: 0,
  blockUnderfoot: 'minecraft:air',
  nearbyPlayers: [],
  uptimeSec: 0,
  hotbar: DEFAULT_HOTBAR,
};

const TABS: { id: DashboardTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Resumen', icon: Activity },
  { id: 'console', label: 'Consola y Chat', icon: Terminal },
  { id: 'movements', label: 'Movimientos', icon: Move },
  { id: 'manual', label: 'Modo Manual', icon: Gamepad2 },
  { id: 'ai', label: 'Inteligencia Artificial', icon: Brain },
  { id: 'actions', label: 'Inventario y Macros', icon: Backpack },
];

export const BotDashboard: React.FC<BotDashboardProps> = ({
  bot,
  userId,
  onBotDeleted,
}) => {
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [storedLogs, setStoredLogs] = useState<BotLogEntry[]>([]);
  const [liveLogs, setLiveLogs] = useState<BotLogEntry[]>([]);
  const [clearedBeforeCount, setClearedBeforeCount] = useState(0);
  const [telemetry, setTelemetry] = useState<BotTelemetry>(INITIAL_TELEMETRY);
  const [macros, setMacros] = useState<BotMacro[]>([
    {
      id: 'macro-1',
      label: 'Reclamar recompensa diaria',
      command: '/kit diario',
      intervalSec: 300,
      enabled: false,
    },
  ]);

  const [cooldownRemainingSec, setCooldownRemainingSec] = useState(0);
  const lastAiReplyTimestampRef = useRef<number>(0);

  // Sync AI config to running Mineflayer session whenever Firestore bot AI config changes
  useEffect(() => {
    void fetch(`/api/bots/${bot.id}/ai-config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        aiEnabled: bot.aiEnabled,
        aiModel: bot.aiModel,
        aiCustomModelName: bot.aiCustomModelName,
        aiThinkingEnabled: bot.aiThinkingEnabled,
        aiCooldownSec: bot.aiCooldownSec,
        aiTargetMode: bot.aiTargetMode,
        aiAllowedPlayers: bot.aiAllowedPlayers,
        aiSystemPrompt: bot.aiSystemPrompt,
        aiCommandPolicy: bot.aiCommandPolicy,
        aiAllowedCommands: bot.aiAllowedCommands,
        aiBlockedCommands: bot.aiBlockedCommands,
      }),
    }).catch(() => undefined);
  }, [
    bot.id,
    bot.aiEnabled,
    bot.aiModel,
    bot.aiCustomModelName,
    bot.aiThinkingEnabled,
    bot.aiCooldownSec,
    bot.aiTargetMode,
    bot.aiAllowedPlayers,
    bot.aiSystemPrompt,
    bot.aiCommandPolicy,
    bot.aiAllowedCommands,
    bot.aiBlockedCommands,
  ]);

  // Subscribe to Firestore console logs for persistence
  useEffect(() => {
    setClearedBeforeCount(0);
    setLiveLogs([]);
    setTelemetry(INITIAL_TELEMETRY);
    const unsub = subscribeBotLogs(bot.id, userId, (entries) => {
      setStoredLogs(entries);
    });
    return () => unsub();
  }, [bot.id, userId]);

  // Subscribe to real-time Mineflayer SSE stream
  useEffect(() => {
    const es = new EventSource(`/api/bots/${bot.id}/events`);

    es.addEventListener('init', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as {
          status?: BotStatus;
          hasRegistered?: boolean;
          recentLogs?: { type: LogType; sender: string; rawText: string; timestamp: string }[];
          telemetry?: BotTelemetry | null;
        };
        if (data.status && data.status !== bot.status) {
          void updateBotConnectionState(bot.id, {
            status: data.status,
            ...(typeof data.hasRegistered === 'boolean' && data.hasRegistered !== bot.hasRegistered
              ? { hasRegistered: data.hasRegistered }
              : {}),
          });
        }
        if (Array.isArray(data.recentLogs) && data.recentLogs.length > 0) {
          setLiveLogs(
            data.recentLogs.map((l, idx) => ({
              id: `sse-init-${idx}-${l.timestamp}`,
              ownerId: userId,
              type: l.type,
              sender: l.sender,
              rawText: l.rawText,
              cleanText: stripMinecraftColors(l.rawText),
              createdAt: null,
              localTimestamp: l.timestamp,
            }))
          );
        }
        if (data.telemetry) {
          setTelemetry(data.telemetry);
        }
      } catch {
        // Ignore parse error
      }
    });

    es.addEventListener('log', (ev) => {
      try {
        const l = JSON.parse((ev as MessageEvent).data) as {
          type: LogType;
          sender: string;
          rawText: string;
          timestamp: string;
        };
        setLiveLogs((prev) => [
          ...prev.slice(-199),
          {
            id: `sse-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            ownerId: userId,
            type: l.type,
            sender: l.sender,
            rawText: l.rawText,
            cleanText: stripMinecraftColors(l.rawText),
            createdAt: null,
            localTimestamp: l.timestamp,
          },
        ]);
      } catch {
        // Ignore parse error
      }
    });

    es.addEventListener('status', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as {
          status: BotStatus;
          hasRegistered?: boolean;
        };
        void updateBotConnectionState(bot.id, {
          status: data.status,
          ...(typeof data.hasRegistered === 'boolean'
            ? { hasRegistered: data.hasRegistered }
            : {}),
        });
      } catch {
        // Ignore parse error
      }
    });

    es.addEventListener('telemetry', (ev) => {
      try {
        const t = JSON.parse((ev as MessageEvent).data) as BotTelemetry;
        setTelemetry(t);
      } catch {
        // Ignore parse error
      }
    });

    return () => {
      es.close();
    };
  }, [bot.id, userId]);

  // Cooldown countdown ticker
  useEffect(() => {
    const timer = setInterval(() => {
      if (!lastAiReplyTimestampRef.current) {
        setCooldownRemainingSec(0);
        return;
      }
      const elapsedSec = Math.floor((Date.now() - lastAiReplyTimestampRef.current) / 1000);
      const remaining = Math.max(0, bot.aiCooldownSec - elapsedSec);
      setCooldownRemainingSec(remaining);
    }, 500);
    return () => clearInterval(timer);
  }, [bot.aiCooldownSec]);

  const pushLog = useCallback(
    async (type: LogType, sender: string, rawText: string) => {
      await addBotLog(bot.id, type, sender, rawText);
    },
    [bot.id]
  );

  // Repeating 24/7 Macros loop when online
  useEffect(() => {
    if (bot.status !== 'online') return;
    const activeMacros = macros.filter((m) => m.enabled);
    if (activeMacros.length === 0) return;

    const timers = activeMacros.map((macro) =>
      setInterval(() => {
        void fetch(`/api/bots/${bot.id}/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: macro.command }),
        }).catch(() => undefined);
      }, Math.max(10, macro.intervalSec) * 1000)
    );

    return () => {
      timers.forEach(clearInterval);
    };
  }, [bot.id, bot.status, macros]);

  const handleConnect = async () => {
    await updateBotConnectionState(bot.id, { status: 'connecting' });
    await fetch(`/api/bots/${bot.id}/connect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: bot.name,
        host: bot.serverHost,
        port: bot.serverPort,
        version: bot.version,
        edition: bot.edition,
        accountType: bot.accountType,
        mode247: bot.mode247,
        authServerEnabled: bot.authServerEnabled,
        authPassword: bot.authPassword,
        hasRegistered: bot.hasRegistered,
        antiAfkEnabled: bot.antiAfkEnabled,
        antiAfkIntervalSec: bot.antiAfkIntervalSec,
        autoRespawn: bot.autoRespawn !== false,
        aiConfig: {
          aiEnabled: bot.aiEnabled,
          aiModel: bot.aiModel,
          aiCustomModelName: bot.aiCustomModelName,
          aiThinkingEnabled: bot.aiThinkingEnabled,
          aiCooldownSec: bot.aiCooldownSec,
          aiTargetMode: bot.aiTargetMode,
          aiAllowedPlayers: bot.aiAllowedPlayers,
          aiSystemPrompt: bot.aiSystemPrompt,
          aiCommandPolicy: bot.aiCommandPolicy,
          aiAllowedCommands: bot.aiAllowedCommands,
          aiBlockedCommands: bot.aiBlockedCommands,
        },
      }),
    });
  };

  const handleDisconnect = async () => {
    await fetch(`/api/bots/${bot.id}/disconnect`, { method: 'POST' });
    await updateBotConnectionState(bot.id, { status: 'offline' });
    setTelemetry((prev) => ({ ...prev, uptimeSec: 0 }));
  };

  const handleResetRegistration = async () => {
    await updateBotConnectionState(bot.id, { hasRegistered: false });
    await fetch(`/api/bots/${bot.id}/control-config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hasRegistered: false }),
    });
    await pushLog(
      'auth',
      'Sistema',
      `§eEstado de registro reiniciado: la próxima conexión ejecutará /register.`
    );
  };

  const handleSendCommandOrChat = async (text: string) => {
    const res = await fetch(`/api/bots/${bot.id}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      await pushLog('error', 'Sistema', `§c${err.error || 'Bot desconectado.'}`);
    }
  };

  const sendControl = async (payload: Record<string, unknown>) => {
    const res = await fetch(`/api/bots/${bot.id}/control`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      await pushLog('error', 'Control', `§c${err.error || 'No se pudo ejecutar la acción.'}`);
    }
  };

  const callAiEndpoint = async (playerName: string, cleanMsg: string) => {
    const allLogs = [...storedLogs, ...liveLogs];
    const recentContext = allLogs
      .filter((l) => l.type === 'chat' || l.type === 'ai')
      .slice(-6)
      .map((l) => l.cleanText);

    const res = await fetch('/api/ai/respond', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        botName: bot.name,
        serverHost: bot.serverHost,
        edition: bot.edition,
        playerName,
        message: cleanMsg,
        model: bot.aiModel,
        customModelName: bot.aiCustomModelName,
        thinkingEnabled: bot.aiThinkingEnabled,
        systemPrompt: bot.aiSystemPrompt,
        commandPolicy: bot.aiCommandPolicy,
        allowedCommands: bot.aiAllowedCommands,
        blockedCommands: bot.aiBlockedCommands,
        recentContext,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Error en la respuesta de la IA.');
    }
    return data as {
      modelUsed: string;
      thinkingLevel: string;
      finalOutput: string;
      commandStatus: 'none' | 'allowed' | 'blocked';
      evaluatedCommand: string;
      permissionReason: string;
      reasoningSummary: string;
    };
  };

  const handleSimulateIncomingPlayerChat = async (playerName: string, rawMessage: string) => {
    const formattedLine = rawMessage.includes(':')
      ? rawMessage
      : `§b${playerName}§7: §f${rawMessage}`;
    await pushLog('chat', playerName, formattedLine);

    if (!bot.aiEnabled) return;

    const cleanMsg = stripMinecraftColors(rawMessage);
    const lowerMsg = cleanMsg.toLowerCase();
    const lowerBot = bot.name.toLowerCase();

    if (bot.aiTargetMode === 'mentions' && !lowerMsg.includes(lowerBot)) {
      await pushLog(
        'system',
        'IA',
        `§8[IA] Mensaje ignorado (modo solo menciones a ${bot.name}).`
      );
      return;
    }

    if (
      bot.aiTargetMode === 'whitelist' &&
      !bot.aiAllowedPlayers.some((p) => p.toLowerCase() === playerName.toLowerCase())
    ) {
      await pushLog(
        'system',
        'IA',
        `§8[IA] ${playerName} no está en la lista blanca de respuestas.`
      );
      return;
    }

    const now = Date.now();
    const elapsedSec = lastAiReplyTimestampRef.current
      ? Math.floor((now - lastAiReplyTimestampRef.current) / 1000)
      : bot.aiCooldownSec;

    if (elapsedSec < bot.aiCooldownSec) {
      const waitSec = bot.aiCooldownSec - elapsedSec;
      await pushLog(
        'system',
        'IA',
        `§e[Cooldown IA] Esperando ${waitSec}s antes de responder nuevamente.`
      );
      return;
    }

    try {
      const aiRes = await callAiEndpoint(playerName, cleanMsg);
      lastAiReplyTimestampRef.current = Date.now();
      setCooldownRemainingSec(bot.aiCooldownSec);

      if (aiRes.commandStatus === 'blocked') {
        await pushLog(
          'error',
          'Firewall IA',
          `§c[Firewall IA] Comando ${aiRes.evaluatedCommand} bloqueado: ${aiRes.permissionReason}`
        );
      }

      if (bot.status === 'online') {
        await fetch(`/api/bots/${bot.id}/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: aiRes.finalOutput }),
        });
      }

      await pushLog('ai', bot.name, `§a<${bot.name} · IA> §f${aiRes.finalOutput}`);
    } catch (err) {
      await pushLog(
        'error',
        'IA',
        `§c[Error IA] ${err instanceof Error ? err.message : 'Fallo al generar respuesta.'}`
      );
    }
  };

  const handleTriggerAiTest = async (playerName: string, message: string) => {
    const aiRes = await callAiEndpoint(playerName, message);
    lastAiReplyTimestampRef.current = Date.now();
    setCooldownRemainingSec(bot.aiCooldownSec);

    await pushLog('chat', playerName, `§b${playerName}§7: §f${message}`);
    if (aiRes.commandStatus === 'blocked') {
      await pushLog(
        'error',
        'Firewall IA',
        `§c[Firewall IA] ${aiRes.evaluatedCommand} bloqueado (${aiRes.permissionReason})`
      );
    }
    if (bot.status === 'online') {
      await fetch(`/api/bots/${bot.id}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: aiRes.finalOutput }),
      });
    }
    await pushLog('ai', bot.name, `§a<${bot.name} · IA> §f${aiRes.finalOutput}`);
    return aiRes;
  };

  const combinedLogs = [...storedLogs, ...liveLogs];
  const visibleLogs = combinedLogs.slice(clearedBeforeCount);

  return (
    <div className="space-y-6">
      {/* Bot Summary Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-white tracking-tight">{bot.name}</h1>
            <span className="text-xs font-medium text-slate-400">
              {bot.edition === 'java' ? 'Java (Mineflayer)' : 'Bedrock'} ·{' '}
              {bot.accountType === 'cracked' ? 'No Premium' : 'Premium'} ·{' '}
              {bot.mode247 ? '24/7' : 'Manual'}
            </span>
          </div>
          <div className="text-sm font-mono text-slate-400">
            {bot.serverHost}:{bot.serverPort} · v{bot.version}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {bot.status === 'offline' ? (
            <button
              type="button"
              onClick={handleConnect}
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Power className="w-4 h-4" />
              <span>Conectar Bot (Mineflayer)</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleDisconnect}
              className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Power className="w-4 h-4" />
              <span>Desconectar</span>
            </button>
          )}
        </div>
      </div>

      {/* Category Navigation Bar */}
      <nav
        aria-label="Categorías del bot"
        className="flex items-center gap-1 p-1 bg-[#111827] border border-slate-800 rounded-xl overflow-x-auto"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Active Category Panel */}
      {activeTab === 'overview' && (
        <OverviewTab
          bot={bot}
          telemetry={telemetry}
          onConnect={handleConnect}
          onDisconnect={handleDisconnect}
          onResetRegistration={handleResetRegistration}
          onToggleAutoRespawn={async (enabled) => {
            await updateBotControlSettings(bot.id, { autoRespawn: enabled });
            await fetch(`/api/bots/${bot.id}/control-config`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ autoRespawn: enabled }),
            });
          }}
          onManualRespawn={() => void sendControl({ action: 'respawn' })}
          onDeleted={onBotDeleted}
        />
      )}

      {activeTab === 'console' && (
        <ConsoleTab
          bot={bot}
          logs={visibleLogs}
          onSendCommandOrChat={handleSendCommandOrChat}
          onSimulateIncomingPlayerChat={handleSimulateIncomingPlayerChat}
          onClearLocalLogs={() => setClearedBeforeCount(combinedLogs.length)}
        />
      )}

      {activeTab === 'movements' && (
        <MovementsTab
          bot={bot}
          telemetry={telemetry}
          onMoveStep={(_dx, _dz, label) => {
            const dir = label.includes('(W)')
              ? 'forward'
              : label.includes('(S)')
                ? 'back'
                : label.includes('(A)')
                  ? 'left'
                  : 'right';
            void sendControl({ action: 'move', direction: dir });
          }}
          onJump={() => void sendControl({ action: 'jump' })}
          onToggleSneak={() =>
            void sendControl({ action: 'sneak', enabled: !telemetry.sneaking })
          }
          onToggleSprint={() =>
            void sendControl({ action: 'sprint', enabled: !telemetry.sprinting })
          }
          onRotateLook={(yaw, pitch) => void sendControl({ action: 'look', yaw, pitch })}
          onToggleAntiAfk={async (enabled, intervalSec) => {
            await updateBotControlSettings(bot.id, {
              antiAfkEnabled: enabled,
              antiAfkIntervalSec: intervalSec,
            });
            await fetch(`/api/bots/${bot.id}/control-config`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                antiAfkEnabled: enabled,
                antiAfkIntervalSec: intervalSec,
              }),
            });
          }}
          onFollowPlayer={(player) =>
            void sendControl({ action: 'follow', playerName: player })
          }
          onPathfindTo={(x, y, z) => void sendControl({ action: 'pathfind', x, y, z })}
        />
      )}

      {activeTab === 'manual' && (
        <ManualModeTab
          bot={bot}
          telemetry={telemetry}
          logs={visibleLogs}
          onToggleManualMode={async (enabled) => {
            await updateBotControlSettings(bot.id, { manualMode: enabled });
          }}
          onToggleAutoRespawn={async (enabled) => {
            await updateBotControlSettings(bot.id, { autoRespawn: enabled });
            await fetch(`/api/bots/${bot.id}/control-config`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ autoRespawn: enabled }),
            });
          }}
          onMoveStep={(_dx, _dz, label) => {
            const dir = label.includes('W')
              ? 'forward'
              : label.includes('S')
                ? 'back'
                : label.includes('A')
                  ? 'left'
                  : 'right';
            void sendControl({ action: 'move', direction: dir });
          }}
          onJump={() => void sendControl({ action: 'jump' })}
          onToggleSneak={() =>
            void sendControl({ action: 'sneak', enabled: !telemetry.sneaking })
          }
          onSelectHotbar={(slot) => void sendControl({ action: 'hotbar', slot })}
          onManualAction={(action) => void sendControl({ action })}
          onSendChat={handleSendCommandOrChat}
        />
      )}

      {activeTab === 'ai' && (
        <AiTab
          bot={bot}
          cooldownRemainingSec={cooldownRemainingSec}
          onTriggerAiTest={handleTriggerAiTest}
        />
      )}

      {activeTab === 'actions' && (
        <ActionsTab
          telemetry={telemetry}
          macros={macros}
          onSelectHotbar={(slot) => void sendControl({ action: 'hotbar', slot })}
          onExecuteCommand={handleSendCommandOrChat}
          onAddMacro={(macro) =>
            setMacros((prev) => [...prev, { ...macro, id: `macro-${Date.now()}` }])
          }
          onToggleMacro={(id) =>
            setMacros((prev) =>
              prev.map((m) => (m.id === id ? { ...m, enabled: !m.enabled } : m))
            )
          }
          onDeleteMacro={(id) => setMacros((prev) => prev.filter((m) => m.id !== id))}
        />
      )}
    </div>
  );
};
