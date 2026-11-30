import React, { useEffect, useRef, useState } from 'react';
import { Send, Trash2, Sparkles, MessageSquare, Terminal } from 'lucide-react';
import type { BotLogEntry, LogType, MinecraftBot } from '../../types/bot';
import { MC_COLOR_SWATCHES, MinecraftFormattedText } from '../../utils/mcColors';

interface ConsoleTabProps {
  bot: MinecraftBot;
  logs: BotLogEntry[];
  onSendCommandOrChat: (text: string) => void;
  onSimulateIncomingPlayerChat: (playerName: string, rawMessage: string) => Promise<void>;
  onClearLocalLogs: () => void;
}

const FILTER_OPTIONS: { id: 'all' | LogType; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'chat', label: 'Chat' },
  { id: 'auth', label: 'Auth' },
  { id: 'ai', label: 'IA' },
  { id: 'movement', label: 'Movimiento' },
  { id: 'command', label: 'Comandos' },
  { id: 'system', label: 'Sistema' },
];

const TYPE_LABEL: Record<LogType, { label: string; cls: string }> = {
  chat: { label: 'CHAT', cls: 'text-sky-400' },
  system: { label: 'SYS', cls: 'text-slate-400' },
  auth: { label: 'AUTH', cls: 'text-amber-400' },
  movement: { label: 'MOV', cls: 'text-indigo-400' },
  ai: { label: 'IA', cls: 'text-emerald-400' },
  command: { label: 'CMD', cls: 'text-violet-400' },
  error: { label: 'ERR', cls: 'text-red-400' },
};

export const ConsoleTab: React.FC<ConsoleTabProps> = ({
  bot,
  logs,
  onSendCommandOrChat,
  onSimulateIncomingPlayerChat,
  onClearLocalLogs,
}) => {
  const [filter, setFilter] = useState<'all' | LogType>('all');
  const [inputText, setInputText] = useState('');
  const [simPlayer, setSimPlayer] = useState('StevePro');
  const [simMessage, setSimMessage] = useState(
    `&6[VIP] &bStevePro&f: &e${bot.name} ¿me ayudas a llegar al spawn?`
  );
  const [simBusy, setSimBusy] = useState(false);

  const consoleEndRef = useRef<HTMLDivElement>(null);

  const filteredLogs = filter === 'all' ? logs : logs.filter((l) => l.type === filter);
  const chatLogs = logs.filter((l) => l.type === 'chat' || l.type === 'ai' || l.type === 'auth');

  useEffect(() => {
    consoleEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [filteredLogs.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    onSendCommandOrChat(inputText.trim());
    setInputText('');
  };

  const handleSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!simPlayer.trim() || !simMessage.trim()) return;
    setSimBusy(true);
    try {
      await onSimulateIncomingPlayerChat(simPlayer.trim(), simMessage.trim());
    } finally {
      setSimBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Dual view: Console + Minecraft In-Game Chat Mirror */}
      <div className="grid xl:grid-cols-12 gap-5">
        {/* Left: Full Technical Console */}
        <div className="xl:col-span-7 bg-[#111827] border border-slate-800 rounded-xl flex flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-white">Consola del Bot (Colores § / &)</h3>
            </div>
            <button
              type="button"
              onClick={onClearLocalLogs}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 rounded-md transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Limpiar vista</span>
            </button>
          </div>

          {/* Filter tabs */}
          <div className="flex items-center gap-1 px-3 py-2 border-b border-slate-800/80 bg-[#0B0F17]/60 overflow-x-auto">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filter === opt.id
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Log Stream */}
          <div className="h-[360px] overflow-y-auto p-4 font-mono text-xs space-y-1.5 bg-[#080B12]">
            {filteredLogs.length === 0 ? (
              <div className="h-full flex items-center justify-center text-slate-500">
                No hay registros todavía. Conecta el bot o envía un comando.
              </div>
            ) : (
              filteredLogs.map((entry) => {
                const badge = TYPE_LABEL[entry.type] || TYPE_LABEL.system;
                const timeStr =
                  entry.localTimestamp ||
                  (entry.createdAt && typeof entry.createdAt.toDate === 'function'
                    ? entry.createdAt.toDate().toLocaleTimeString('es-ES', { hour12: false })
                    : '--:--:--');
                return (
                  <div key={entry.id} className="flex items-start gap-2.5 leading-relaxed">
                    <span className="text-slate-600 tabular-nums shrink-0">{timeStr}</span>
                    <span className={`font-semibold w-10 shrink-0 ${badge.cls}`}>{badge.label}</span>
                    <div className="break-words min-w-0 flex-1">
                      <MinecraftFormattedText text={entry.rawText} />
                    </div>
                  </div>
                );
              })
            )}
            <div ref={consoleEndRef} />
          </div>

          {/* Color Swatches + Command Input */}
          <div className="p-3 border-t border-slate-800 bg-[#0B0F17] space-y-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <span className="text-xs text-slate-500 shrink-0 mr-1">Colores:</span>
              {MC_COLOR_SWATCHES.map((sw) => (
                <button
                  key={sw.code}
                  type="button"
                  onClick={() => setInputText((prev) => `${prev}${sw.code}`)}
                  className="px-2 py-1 text-xs font-mono bg-[#111827] hover:bg-slate-800 border border-slate-800 rounded transition-colors shrink-0"
                  style={{ color: sw.hex }}
                  title={`Insertar ${sw.label} (${sw.code})`}
                >
                  {sw.code}
                </button>
              ))}
            </div>

            {inputText && (
              <div className="px-3 py-1.5 bg-[#080B12] border border-slate-800/80 rounded text-xs font-mono flex items-center gap-2">
                <span className="text-slate-500 shrink-0">Vista previa:</span>
                <MinecraftFormattedText text={inputText} />
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={
                  bot.status === 'online'
                    ? 'Escribe un mensaje de chat (con &a colores) o un comando /...'
                    : 'Escribe un mensaje o comando / (se encolará o ejecutará al conectar)...'
                }
                className="flex-1 px-3.5 py-2 bg-[#111827] border border-slate-800 rounded-lg text-sm font-mono text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>Enviar</span>
              </button>
            </form>
          </div>
        </div>

        {/* Right: Synchronized In-Game Minecraft Chat Mirror */}
        <div className="xl:col-span-5 bg-[#111827] border border-slate-800 rounded-xl flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-sky-400" />
              <h3 className="text-sm font-semibold text-white">Espejo de Chat en Minecraft</h3>
            </div>
            <span className="text-xs text-slate-400 tabular-nums">{chatLogs.length} mensajes</span>
          </div>

          <div className="flex-1 min-h-[280px] max-h-[380px] overflow-y-auto p-4 bg-[#090D14] space-y-2 font-mono text-sm">
            {chatLogs.length === 0 ? (
              <p className="text-xs text-slate-500">
                Aquí verás exactamente lo que aparece en el HUD del chat de Minecraft con sus
                colores originales.
              </p>
            ) : (
              chatLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="px-2.5 py-1.5 rounded bg-black/45 border border-white/5 leading-snug break-words"
                >
                  <MinecraftFormattedText text={entry.rawText} />
                </div>
              ))
            )}
          </div>

          {/* Live Chat Event Simulator to test colors + AI Responder */}
          <form
            onSubmit={handleSimulate}
            className="p-4 border-t border-slate-800 bg-[#0B0F17] space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                Simular mensaje entrante de jugador
              </span>
              <span className="text-xs text-slate-500">
                {bot.aiEnabled ? 'IA activa' : 'IA inactiva'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={simPlayer}
                onChange={(e) => setSimPlayer(e.target.value)}
                placeholder="Jugador"
                maxLength={16}
                className="col-span-1 px-2.5 py-2 bg-[#111827] border border-slate-800 rounded-lg text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                value={simMessage}
                onChange={(e) => setSimMessage(e.target.value)}
                placeholder="Mensaje con códigos & o §"
                className="col-span-2 px-2.5 py-2 bg-[#111827] border border-slate-800 rounded-lg text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <button
              type="submit"
              disabled={simBusy}
              className="w-full py-2 px-3 bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-slate-100 text-xs font-medium rounded-lg transition-colors cursor-pointer"
            >
              {simBusy ? 'Procesando respuesta de IA...' : 'Inyectar en chat y probar IA / Consola'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
