import React, { useEffect, useState } from 'react';
import {
  EyeOff,
  Gamepad2,
  Heart,
  Keyboard,
  Radar,
  Send,
  ShieldAlert,
  Sword,
  Utensils,
} from 'lucide-react';
import type { BotLogEntry, BotTelemetry, MinecraftBot } from '../../types/bot';
import { MinecraftFormattedText } from '../../utils/mcColors';

interface ManualModeTabProps {
  bot: MinecraftBot;
  telemetry: BotTelemetry;
  logs: BotLogEntry[];
  onToggleManualMode: (enabled: boolean) => Promise<void>;
  onToggleAutoRespawn: (enabled: boolean) => Promise<void>;
  onMoveStep: (dx: number, dz: number, label: string) => void;
  onJump: () => void;
  onToggleSneak: () => void;
  onSelectHotbar: (slot: number) => void;
  onManualAction: (action: 'attack' | 'use' | 'drop' | 'swap' | 'eat' | 'respawn') => void;
  onSendChat: (text: string) => void;
}

export const ManualModeTab: React.FC<ManualModeTabProps> = ({
  bot,
  telemetry,
  logs,
  onToggleManualMode,
  onToggleAutoRespawn,
  onMoveStep,
  onJump,
  onToggleSneak,
  onSelectHotbar,
  onManualAction,
  onSendChat,
}) => {
  const [keyboardActive, setKeyboardActive] = useState(false);
  const [chatDraft, setChatDraft] = useState('');
  const [toggling, setToggling] = useState(false);

  const recentChat = logs
    .filter((l) => l.type === 'chat' || l.type === 'ai' || l.type === 'system')
    .slice(-8);

  useEffect(() => {
    if (!bot.manualMode || !keyboardActive) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const key = e.key.toLowerCase();
      if (key === 'w') {
        e.preventDefault();
        onMoveStep(0, -1, 'Manual W');
      } else if (key === 's') {
        e.preventDefault();
        onMoveStep(0, 1, 'Manual S');
      } else if (key === 'a') {
        e.preventDefault();
        onMoveStep(-1, 0, 'Manual A');
      } else if (key === 'd') {
        e.preventDefault();
        onMoveStep(1, 0, 'Manual D');
      } else if (e.code === 'Space') {
        e.preventDefault();
        onJump();
      } else if (key === 'q') {
        e.preventDefault();
        onManualAction('drop');
      } else if (key === 'e') {
        e.preventDefault();
        onManualAction('use');
      } else if (key === 'f') {
        e.preventDefault();
        onManualAction('swap');
      } else if (key >= '1' && key <= '9') {
        e.preventDefault();
        onSelectHotbar(Number(key) - 1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [bot.manualMode, keyboardActive, onMoveStep, onJump, onManualAction, onSelectHotbar]);

  const handleToggle = async () => {
    setToggling(true);
    try {
      const next = !bot.manualMode;
      await onToggleManualMode(next);
      if (!next) setKeyboardActive(false);
    } finally {
      setToggling(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner: Manual Mode Activation */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2.5">
            <Gamepad2 className="w-5 h-5 text-emerald-400" />
            <h3 className="text-base font-semibold text-white">
              Modo Manual (Control remoto sin visión)
            </h3>
          </div>
          <p className="text-sm text-slate-400">
            Al activarlo tomas el control directo del bot mediante teclado, HUD de sensores,
            hotbar y chat en vivo, sin renderizar cámara 3D.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {bot.manualMode && (
            <button
              type="button"
              onClick={() => setKeyboardActive(!keyboardActive)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                keyboardActive
                  ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-300'
                  : 'bg-[#0B0F17] border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Keyboard className="w-4 h-4" />
              <span>{keyboardActive ? 'Teclado WASD capturado' : 'Capturar teclado WASD'}</span>
            </button>
          )}
          <button
            type="button"
            disabled={toggling}
            onClick={handleToggle}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              bot.manualMode
                ? 'bg-amber-600 hover:bg-amber-500 text-white'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
          >
            {bot.manualMode ? 'Desactivar Modo Manual' : 'Activar Modo Manual'}
          </button>
        </div>
      </div>

      {/* Blind-Mode Telemetry + Control HUD */}
      <div className="grid lg:grid-cols-12 gap-5">
        {/* Blind Telemetry Viewport */}
        <div className="lg:col-span-7 bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <EyeOff className="w-4 h-4 text-slate-400" />
              <span>HUD de Sensores sin cámara</span>
            </div>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {telemetry.dimension} · {telemetry.x.toFixed(1)}, {telemetry.y.toFixed(1)},{' '}
              {telemetry.z.toFixed(1)}
            </span>
          </div>

          {/* Radar & Vital Gauges */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 text-red-400" />
                  Salud
                </span>
                <span className="font-mono text-white tabular-nums">{telemetry.health}/20</span>
              </div>
              <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-red-500 transition-all"
                  style={{ width: `${(telemetry.health / 20) * 100}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-slate-400 flex items-center gap-1.5">
                  <Utensils className="w-3.5 h-3.5 text-amber-400" />
                  Hambre
                </span>
                <span className="font-mono text-white tabular-nums">{telemetry.food}/20</span>
              </div>
              <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-500 transition-all"
                  style={{ width: `${(telemetry.food / 20) * 100}%` }}
                />
              </div>
            </div>

            <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-4 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <Radar className="w-3.5 h-3.5 text-emerald-400" />
                <span>Radar de proximidad</span>
              </div>
              {telemetry.nearbyPlayers.length === 0 ? (
                <p className="text-xs text-slate-500 pt-2">Sin jugadores en rango de 32 bloques.</p>
              ) : (
                <ul className="space-y-1.5 text-xs font-mono">
                  {telemetry.nearbyPlayers.map((p) => (
                    <li key={p.name} className="flex items-center justify-between text-slate-300">
                      <span>{p.name}</span>
                      <span className="text-emerald-400 tabular-nums">{p.distance}m</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Direct Action Controls */}
          <div className="space-y-3">
            <div className="text-xs font-medium text-slate-400">
              Acciones manuales ({bot.manualMode ? 'Modo Manual Activo' : 'Activa Modo Manual para teclado'})
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                disabled={!bot.manualMode}
                onClick={() => onManualAction('attack')}
                className="flex items-center justify-center gap-2 py-2.5 px-3 bg-[#0B0F17] hover:bg-slate-800 disabled:opacity-45 border border-slate-800 rounded-lg text-xs font-medium text-slate-200 transition-colors cursor-pointer"
              >
                <Sword className="w-3.5 h-3.5 text-red-400" />
                <span>Atacar / Romper</span>
              </button>
              <button
                type="button"
                disabled={!bot.manualMode}
                onClick={() => onManualAction('use')}
                className="flex items-center justify-center gap-2 py-2.5 px-3 bg-[#0B0F17] hover:bg-slate-800 disabled:opacity-45 border border-slate-800 rounded-lg text-xs font-medium text-slate-200 transition-colors cursor-pointer"
              >
                <span>Usar / Interactuar (E)</span>
              </button>
              <button
                type="button"
                disabled={!bot.manualMode}
                onClick={() => onManualAction('eat')}
                className="flex items-center justify-center gap-2 py-2.5 px-3 bg-[#0B0F17] hover:bg-slate-800 disabled:opacity-45 border border-slate-800 rounded-lg text-xs font-medium text-slate-200 transition-colors cursor-pointer"
              >
                <Utensils className="w-3.5 h-3.5 text-amber-400" />
                <span>Comer alimento</span>
              </button>
              <button
                type="button"
                disabled={!bot.manualMode}
                onClick={() => onManualAction('drop')}
                className="flex items-center justify-center gap-2 py-2.5 px-3 bg-[#0B0F17] hover:bg-slate-800 disabled:opacity-45 border border-slate-800 rounded-lg text-xs font-medium text-slate-200 transition-colors cursor-pointer"
              >
                <span>Soltar ítem (Q)</span>
              </button>
              <button
                type="button"
                disabled={!bot.manualMode}
                onClick={() => onManualAction('swap')}
                className="flex items-center justify-center gap-2 py-2.5 px-3 bg-[#0B0F17] hover:bg-slate-800 disabled:opacity-45 border border-slate-800 rounded-lg text-xs font-medium text-slate-200 transition-colors cursor-pointer"
              >
                <span>Cambiar mano (F)</span>
              </button>
              <button
                type="button"
                disabled={!bot.manualMode}
                onClick={onToggleSneak}
                className="flex items-center justify-center gap-2 py-2.5 px-3 bg-[#0B0F17] hover:bg-slate-800 disabled:opacity-45 border border-slate-800 rounded-lg text-xs font-medium text-slate-200 transition-colors cursor-pointer"
              >
                <span>{telemetry.sneaking ? 'Levantarse' : 'Agacharse (Shift)'}</span>
              </button>
            </div>
          </div>

          {/* 9-Slot Hotbar */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="text-xs font-medium text-slate-400">Barra rápida (Teclas 1–9)</div>
            <div className="grid grid-cols-9 gap-1.5">
              {telemetry.hotbar.map((item) => (
                <button
                  key={item.slot}
                  type="button"
                  disabled={!bot.manualMode}
                  onClick={() => onSelectHotbar(item.slot)}
                  className={`p-2 rounded-lg border text-center transition-colors cursor-pointer disabled:opacity-50 ${
                    telemetry.activeSlot === item.slot
                      ? 'bg-emerald-600/20 border-emerald-500 text-white'
                      : 'bg-[#0B0F17] border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                  title={`${item.item} (x${item.count})`}
                >
                  <div className="text-[10px] font-mono text-slate-500">{item.slot + 1}</div>
                  <div className="text-[11px] font-medium truncate mt-0.5">{item.item}</div>
                  <div className="text-[10px] font-mono tabular-nums text-emerald-400">
                    {item.count > 0 ? `x${item.count}` : '—'}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Blind Mode Live Chat & Quick Respawn */}
        <div className="lg:col-span-5 bg-[#111827] border border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-white">Chat en vivo (Modo Manual)</h4>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => void onToggleAutoRespawn(bot.autoRespawn === false)}
                  className="text-xs text-slate-400 hover:text-white transition-colors"
                >
                  Auto-Respawn: {bot.autoRespawn !== false ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  disabled={!bot.manualMode}
                  onClick={() => onManualAction('respawn')}
                  className="inline-flex items-center gap-1.5 text-xs text-amber-400 hover:text-amber-300 disabled:opacity-45"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Respawn</span>
                </button>
              </div>
            </div>
            <div className="h-64 overflow-y-auto bg-[#080B12] border border-slate-800 rounded-lg p-3 space-y-1.5 font-mono text-xs">
              {recentChat.length === 0 ? (
                <p className="text-slate-500">Sin actividad reciente en el chat.</p>
              ) : (
                recentChat.map((entry) => (
                  <div key={entry.id} className="break-words leading-relaxed">
                    <MinecraftFormattedText text={entry.rawText} />
                  </div>
                ))
              )}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!chatDraft.trim()) return;
              onSendChat(chatDraft.trim());
              setChatDraft('');
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={chatDraft}
              onChange={(e) => setChatDraft(e.target.value)}
              placeholder="Hablar o ejecutar comando..."
              className="flex-1 px-3 py-2 bg-[#0B0F17] border border-slate-800 rounded-lg text-sm font-mono text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              className="p-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors cursor-pointer"
              aria-label="Enviar mensaje"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
