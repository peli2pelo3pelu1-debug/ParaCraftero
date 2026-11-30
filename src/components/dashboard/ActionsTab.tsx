import React, { useState } from 'react';
import { Backpack, Play, Plus, Repeat, Square, Trash2, Zap } from 'lucide-react';
import type { BotMacro, BotTelemetry } from '../../types/bot';

interface ActionsTabProps {
  telemetry: BotTelemetry;
  macros: BotMacro[];
  onSelectHotbar: (slot: number) => void;
  onExecuteCommand: (cmd: string) => void;
  onAddMacro: (macro: Omit<BotMacro, 'id'>) => void;
  onToggleMacro: (id: string) => void;
  onDeleteMacro: (id: string) => void;
}

const QUICK_COMMANDS = [
  { label: 'Ir al Spawn', cmd: '/spawn' },
  { label: 'Ir a Home', cmd: '/home' },
  { label: 'Guardar Home', cmd: '/sethome' },
  { label: 'Reclamar Kit', cmd: '/kit starter' },
  { label: 'Ver Balance', cmd: '/balance' },
  { label: 'Listar Jugadores', cmd: '/list' },
];

export const ActionsTab: React.FC<ActionsTabProps> = ({
  telemetry,
  macros,
  onSelectHotbar,
  onExecuteCommand,
  onAddMacro,
  onToggleMacro,
  onDeleteMacro,
}) => {
  const [label, setLabel] = useState('');
  const [command, setCommand] = useState('');
  const [intervalSec, setIntervalSec] = useState(60);

  const handleCreateMacro = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim() || !command.trim()) return;
    onAddMacro({
      label: label.trim(),
      command: command.trim(),
      intervalSec: Math.max(10, Number(intervalSec) || 60),
      enabled: true,
    });
    setLabel('');
    setCommand('');
  };

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-12 gap-5">
        {/* Inventory & Quick Commands */}
        <div className="lg:col-span-6 bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-5">
          <div className="flex items-center gap-2">
            <Backpack className="w-4 h-4 text-emerald-400" />
            <h3 className="text-base font-semibold text-white">Inventario y Hotbar</h3>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {telemetry.hotbar.map((slot) => (
              <button
                key={slot.slot}
                type="button"
                onClick={() => onSelectHotbar(slot.slot)}
                className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                  telemetry.activeSlot === slot.slot
                    ? 'bg-emerald-600/15 border-emerald-500 text-white'
                    : 'bg-[#0B0F17] border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-slate-500 font-mono">
                  <span>Slot {slot.slot + 1}</span>
                  <span className="tabular-nums">{slot.count > 0 ? `x${slot.count}` : 'Vacío'}</span>
                </div>
                <div className="text-xs font-medium mt-1 truncate">{slot.item}</div>
              </button>
            ))}
          </div>

          <div className="space-y-2.5 pt-3 border-t border-slate-800">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Zap className="w-4 h-4 text-emerald-400" />
              <span>Acciones rápidas del servidor</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {QUICK_COMMANDS.map((q) => (
                <button
                  key={q.cmd}
                  type="button"
                  onClick={() => onExecuteCommand(q.cmd)}
                  className="px-3 py-2 bg-[#0B0F17] hover:bg-slate-800 border border-slate-800 rounded-lg text-left transition-colors cursor-pointer"
                >
                  <div className="text-xs font-medium text-white">{q.label}</div>
                  <div className="text-[11px] font-mono text-emerald-400">{q.cmd}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 24/7 Scheduled Macros */}
        <div className="lg:col-span-6 bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Repeat className="w-4 h-4 text-emerald-400" />
              <h3 className="text-base font-semibold text-white">Macros programadas 24/7</h3>
            </div>
            <p className="text-xs text-slate-400">
              Ejecuta mensajes o comandos periódicos mientras el bot esté conectado (ej. reclamar
              recompensas o anunciar tienda).
            </p>
          </div>

          <form onSubmit={handleCreateMacro} className="space-y-3 bg-[#0B0F17] border border-slate-800 rounded-lg p-4">
            <div className="grid sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Nombre (ej. AutoKit)"
                className="px-3 py-2 bg-[#111827] border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                value={command}
                onChange={(e) => setCommand(e.target.value)}
                placeholder="Comando o chat (/kit)"
                className="px-3 py-2 bg-[#111827] border border-slate-800 rounded-lg text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
              />
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={10}
                  max={3600}
                  value={intervalSec}
                  onChange={(e) => setIntervalSec(Number(e.target.value))}
                  className="w-20 px-2.5 py-2 bg-[#111827] border border-slate-800 rounded-lg text-xs font-mono tabular-nums text-white focus:outline-none focus:border-emerald-500"
                />
                <span className="text-xs text-slate-400">seg</span>
                <button
                  type="submit"
                  className="ml-auto inline-flex items-center gap-1 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Crear</span>
                </button>
              </div>
            </div>
          </form>

          <div className="space-y-2">
            {macros.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                No hay macros activas. Crea una arriba para automatizar tareas.
              </p>
            ) : (
              macros.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-[#0B0F17] border border-slate-800 rounded-lg"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">{m.label}</div>
                    <div className="text-xs font-mono text-slate-400 truncate">
                      {m.command} · cada {m.intervalSec}s
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleMacro(m.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                        m.enabled
                          ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {m.enabled ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                      <span>{m.enabled ? 'Activa' : 'Pausada'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMacro(m.id)}
                      className="p-1.5 text-slate-500 hover:text-red-400 transition-colors"
                      aria-label={`Eliminar macro ${m.label}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
