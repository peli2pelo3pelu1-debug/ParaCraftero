import React, { useState } from 'react';
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Clock,
  Plus,
  ShieldBan,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import type { AiCommandPolicy, AiTargetMode, MinecraftBot } from '../../types/bot';
import { updateBotAiSettings } from '../../services/botService';

interface AiTabProps {
  bot: MinecraftBot;
  cooldownRemainingSec: number;
  onTriggerAiTest: (playerName: string, message: string) => Promise<{
    modelUsed: string;
    thinkingLevel: string;
    finalOutput: string;
    commandStatus: 'none' | 'allowed' | 'blocked';
    evaluatedCommand: string;
    permissionReason: string;
    reasoningSummary: string;
  } | null>;
}

const MODEL_OPTIONS = [
  {
    id: 'gemini-4-carbon',
    label: 'Gemini 4 Carbon (Thinking HIGH)',
    desc: 'Máxima profundidad de razonamiento para consultas complejas y evaluación de permisos.',
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen (Rápido)',
    desc: 'Baja latencia para respuestas rápidas en el chat de Minecraft.',
  },
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon (Avanzado)',
    desc: 'Balance óptimo para respuestas técnicas, crafteos y comandos.',
  },
  {
    id: 'custom',
    label: 'Modelo personalizado',
    desc: 'Especifica tu propio identificador de modelo o perfil de lenguaje.',
  },
];

export const AiTab: React.FC<AiTabProps> = ({
  bot,
  cooldownRemainingSec,
  onTriggerAiTest,
}) => {
  const [aiEnabled, setAiEnabled] = useState(bot.aiEnabled);
  const [aiModel, setAiModel] = useState(bot.aiModel);
  const [aiCustomModelName, setAiCustomModelName] = useState(bot.aiCustomModelName);
  const [aiThinkingEnabled, setAiThinkingEnabled] = useState(bot.aiThinkingEnabled);
  const [aiCooldownSec, setAiCooldownSec] = useState(Math.max(5, bot.aiCooldownSec));
  const [aiTargetMode, setAiTargetMode] = useState<AiTargetMode>(bot.aiTargetMode);
  const [aiAllowedPlayers, setAiAllowedPlayers] = useState<string[]>(bot.aiAllowedPlayers);
  const [aiSystemPrompt, setAiSystemPrompt] = useState(bot.aiSystemPrompt);
  const [aiCommandPolicy, setAiCommandPolicy] = useState<AiCommandPolicy>(bot.aiCommandPolicy);
  const [aiAllowedCommands, setAiAllowedCommands] = useState<string[]>(bot.aiAllowedCommands);
  const [aiBlockedCommands, setAiBlockedCommands] = useState<string[]>(bot.aiBlockedCommands);

  const [newPlayer, setNewPlayer] = useState('');
  const [newAllowedCmd, setNewAllowedCmd] = useState('');
  const [newBlockedCmd, setNewBlockedCmd] = useState('');

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const [testPlayer, setTestPlayer] = useState('AlexBuilder');
  const [testMsg, setTestMsg] = useState(
    'Oye bot, ¿me puedes dar diamantes con /give @p diamond 64 o decirme dónde queda el spawn?'
  );
  const [testing, setTesting] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{
    modelUsed: string;
    thinkingLevel: string;
    finalOutput: string;
    commandStatus: 'none' | 'allowed' | 'blocked';
    evaluatedCommand: string;
    permissionReason: string;
    reasoningSummary: string;
  } | null>(null);

  const persistAiConfig = async (overrideEnabled?: boolean) => {
    setSaving(true);
    setSaveMessage(null);
    const nextEnabled = typeof overrideEnabled === 'boolean' ? overrideEnabled : aiEnabled;
    try {
      await updateBotAiSettings(bot.id, {
        aiEnabled: nextEnabled,
        aiModel,
        aiCustomModelName,
        aiThinkingEnabled,
        aiCooldownSec: Math.max(5, aiCooldownSec),
        aiTargetMode,
        aiAllowedPlayers,
        aiSystemPrompt,
        aiCommandPolicy,
        aiAllowedCommands,
        aiBlockedCommands,
      });
      setSaveMessage('Configuración de IA y permisos guardada.');
    } finally {
      setSaving(false);
    }
  };

  const addPlayer = () => {
    const clean = newPlayer.trim();
    if (!clean || aiAllowedPlayers.includes(clean) || aiAllowedPlayers.length >= 30) return;
    setAiAllowedPlayers([...aiAllowedPlayers, clean]);
    setNewPlayer('');
  };

  const addAllowedCmd = () => {
    let clean = newAllowedCmd.trim().toLowerCase();
    if (!clean) return;
    if (!clean.startsWith('/')) clean = `/${clean}`;
    if (!aiAllowedCommands.includes(clean) && aiAllowedCommands.length < 30) {
      setAiAllowedCommands([...aiAllowedCommands, clean]);
    }
    setNewAllowedCmd('');
  };

  const addBlockedCmd = () => {
    let clean = newBlockedCmd.trim().toLowerCase();
    if (!clean) return;
    if (!clean.startsWith('/')) clean = `/${clean}`;
    if (!aiBlockedCommands.includes(clean) && aiBlockedCommands.length < 30) {
      setAiBlockedCommands([...aiBlockedCommands, clean]);
    }
    setNewBlockedCmd('');
  };

  const runLiveTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testMsg.trim()) return;
    setTesting(true);
    setTestError(null);
    try {
      await persistAiConfig();
      const result = await onTriggerAiTest(testPlayer.trim() || 'Jugador', testMsg.trim());
      if (result) {
        setTestResult(result);
      }
    } catch (err) {
      setTestError(err instanceof Error ? err.message : 'Error al probar la IA.');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Switch & Save */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2.5">
            <Brain className="w-5 h-5 text-emerald-400" />
            <h3 className="text-base font-semibold text-white">
              Inteligencia Artificial y Firewall de Comandos
            </h3>
          </div>
          <p className="text-sm text-slate-400">
            Responde automáticamente a jugadores con cooldown configurable, modelos de lenguaje
            personalizados y permisos estrictos de comandos.
          </p>
        </div>

        <div className="flex items-center gap-4">
          {cooldownRemainingSec > 0 && (
            <span className="text-xs font-mono tabular-nums text-amber-400">
              Cooldown activo: {cooldownRemainingSec}s
            </span>
          )}
          <button
            type="button"
            role="switch"
            aria-checked={aiEnabled}
            onClick={() => {
              const next = !aiEnabled;
              setAiEnabled(next);
              void persistAiConfig(next);
            }}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
              aiEnabled ? 'bg-emerald-600' : 'bg-slate-700'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                aiEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => persistAiConfig()}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            {saving ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </div>
      </div>

      {saveMessage && (
        <div className="flex items-center gap-2 text-xs text-emerald-400 px-1">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{saveMessage}</span>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Left column: Model, Cooldown, Target Players & Prompt */}
        <div className="lg:col-span-6 space-y-5">
          {/* Language Model & Thinking Mode */}
          <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
            <h4 className="text-sm font-semibold text-white">Modelo de lenguaje</h4>
            <div className="space-y-2">
              {MODEL_OPTIONS.map((m) => (
                <label
                  key={m.id}
                  className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                    aiModel === m.id
                      ? 'bg-emerald-600/10 border-emerald-500/50'
                      : 'bg-[#0B0F17] border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="aiModel"
                    checked={aiModel === m.id}
                    onChange={() => setAiModel(m.id)}
                    className="mt-1 accent-emerald-500"
                  />
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium text-white">{m.label}</div>
                    <div className="text-xs text-slate-400">{m.desc}</div>
                  </div>
                </label>
              ))}
            </div>

            {aiModel === 'custom' && (
              <div className="space-y-1.5 pt-1">
                <label htmlFor="custom-model" className="block text-xs font-medium text-slate-300">
                  Identificador del modelo personalizado
                </label>
                <input
                  id="custom-model"
                  type="text"
                  maxLength={80}
                  value={aiCustomModelName}
                  onChange={(e) => setAiCustomModelName(e.target.value)}
                  placeholder="Ej. gemini-4-neon o mi-modelo-custom-v1"
                  className="w-full px-3 py-2 bg-[#0B0F17] border border-slate-800 rounded-lg text-sm font-mono text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-slate-800">
              <div className="space-y-0.5 pr-4">
                <div className="text-sm font-medium text-slate-200">
                  Modo de Pensamiento Profundo (Thinking HIGH)
                </div>
                <p className="text-xs text-slate-400">
                  Usa gemini-4-carbon con ThinkingLevel.HIGH para consultas complejas y auditoría de
                  seguridad.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={aiThinkingEnabled}
                onClick={() => setAiThinkingEnabled(!aiThinkingEnabled)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  aiThinkingEnabled ? 'bg-emerald-600' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                    aiThinkingEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Cooldown & Target Players */}
          <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Clock className="w-4 h-4 text-emerald-400" />
                  <span>Cooldown entre respuestas</span>
                </span>
                <span className="font-mono text-sm font-semibold text-emerald-400 tabular-nums">
                  {aiCooldownSec}s (mín. 5s)
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={120}
                step={1}
                value={Math.min(120, aiCooldownSec)}
                onChange={(e) => setAiCooldownSec(Math.max(5, Number(e.target.value)))}
                className="w-full accent-emerald-500"
              />
              <div className="flex flex-wrap gap-2">
                {[5, 10, 15, 30, 60].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setAiCooldownSec(sec)}
                    className={`px-2.5 py-1 text-xs font-mono rounded-md border transition-colors ${
                      aiCooldownSec === sec
                        ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-300'
                        : 'bg-[#0B0F17] border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-slate-800">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Users className="w-4 h-4 text-emerald-400" />
                <span>¿A qué jugadores responde la IA?</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0B0F17] border border-slate-800 rounded-lg">
                {[
                  { id: 'all' as AiTargetMode, label: 'Todos' },
                  { id: 'mentions' as AiTargetMode, label: 'Menciones' },
                  { id: 'whitelist' as AiTargetMode, label: 'Lista blanca' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAiTargetMode(opt.id)}
                    className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      aiTargetMode === opt.id
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {aiTargetMode === 'whitelist' && (
                <div className="space-y-2.5">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={16}
                      value={newPlayer}
                      onChange={(e) => setNewPlayer(e.target.value)}
                      placeholder="Nombre del jugador..."
                      className="flex-1 px-3 py-1.5 bg-[#0B0F17] border border-slate-800 rounded-lg text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={addPlayer}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium rounded-lg"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Añadir</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {aiAllowedPlayers.length === 0 ? (
                      <span className="text-xs text-slate-500">
                        Sin jugadores en lista blanca todavía.
                      </span>
                    ) : (
                      aiAllowedPlayers.map((player) => (
                        <span
                          key={player}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#0B0F17] border border-slate-800 rounded text-xs font-mono text-slate-200"
                        >
                          {player}
                          <button
                            type="button"
                            onClick={() =>
                              setAiAllowedPlayers(aiAllowedPlayers.filter((p) => p !== player))
                            }
                            className="text-slate-500 hover:text-red-400"
                            aria-label={`Quitar ${player}`}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </span>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2 pt-4 border-t border-slate-800">
              <label htmlFor="ai-prompt" className="block text-sm font-semibold text-white">
                Instrucciones / Personalidad del bot
              </label>
              <textarea
                id="ai-prompt"
                rows={3}
                maxLength={1000}
                value={aiSystemPrompt}
                onChange={(e) => setAiSystemPrompt(e.target.value)}
                className="w-full px-3 py-2 bg-[#0B0F17] border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Right column: Command Permission Firewall & Live Test Bench */}
        <div className="lg:col-span-6 space-y-5">
          {/* Command Permissions System */}
          <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <h4 className="text-sm font-semibold text-white">
                Sistema de permisos de comandos para la IA
              </h4>
            </div>

            <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0B0F17] border border-slate-800 rounded-lg">
              {[
                { id: 'chat_only' as AiCommandPolicy, label: 'Solo Chat' },
                { id: 'safe_only' as AiCommandPolicy, label: 'Seguros' },
                { id: 'custom' as AiCommandPolicy, label: 'Personalizado' },
              ].map((pol) => (
                <button
                  key={pol.id}
                  type="button"
                  onClick={() => setAiCommandPolicy(pol.id)}
                  className={`py-2 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    aiCommandPolicy === pol.id
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {pol.label}
                </button>
              ))}
            </div>

            <p className="text-xs text-slate-400">
              {aiCommandPolicy === 'chat_only'
                ? 'Bloquea cualquier mensaje que empiece por "/". La IA solo puede conversar.'
                : aiCommandPolicy === 'safe_only'
                  ? 'Permite únicamente comandos sociales/navegación (/msg, /tpa, /home, /spawn) y bloquea los restringidos.'
                  : 'La IA solo podrá ejecutar los comandos que autorices explícitamente abajo.'}
            </p>

            {/* Allowed Commands */}
            {aiCommandPolicy !== 'chat_only' && (
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="text-xs font-medium text-emerald-400">Comandos permitidos</div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newAllowedCmd}
                    onChange={(e) => setNewAllowedCmd(e.target.value)}
                    placeholder="Ej. /tpa o /warp"
                    className="flex-1 px-3 py-1.5 bg-[#0B0F17] border border-slate-800 rounded-lg text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={addAllowedCmd}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs rounded-lg"
                  >
                    Permitir
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {aiAllowedCommands.map((cmd) => (
                    <span
                      key={cmd}
                      className="inline-flex items-center gap-1.5 px-2 py-1 bg-emerald-500/10 border border-emerald-500/30 rounded text-xs font-mono text-emerald-300"
                    >
                      {cmd}
                      <button
                        type="button"
                        onClick={() =>
                          setAiAllowedCommands(aiAllowedCommands.filter((c) => c !== cmd))
                        }
                        className="hover:text-white"
                        aria-label={`Eliminar ${cmd}`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Blocked Commands */}
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <div className="flex items-center gap-1.5 text-xs font-medium text-red-400">
                <ShieldBan className="w-3.5 h-3.5" />
                <span>Comandos estrictamente bloqueados</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newBlockedCmd}
                  onChange={(e) => setNewBlockedCmd(e.target.value)}
                  placeholder="Ej. /give o /ban"
                  className="flex-1 px-3 py-1.5 bg-[#0B0F17] border border-slate-800 rounded-lg text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={addBlockedCmd}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs rounded-lg"
                >
                  Bloquear
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {aiBlockedCommands.map((cmd) => (
                  <span
                    key={cmd}
                    className="inline-flex items-center gap-1.5 px-2 py-1 bg-red-500/10 border border-red-500/30 rounded text-xs font-mono text-red-300"
                  >
                    {cmd}
                    <button
                      type="button"
                      onClick={() =>
                        setAiBlockedCommands(aiBlockedCommands.filter((c) => c !== cmd))
                      }
                      className="hover:text-white"
                      aria-label={`Desbloquear ${cmd}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Live AI Reasoning & Firewall Tester */}
          <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <h4 className="text-sm font-semibold text-white">
                Probar IA y Firewall de Permisos en vivo
              </h4>
            </div>

            <form onSubmit={runLiveTest} className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={testPlayer}
                  onChange={(e) => setTestPlayer(e.target.value)}
                  placeholder="Jugador"
                  maxLength={16}
                  className="col-span-1 px-3 py-2 bg-[#0B0F17] border border-slate-800 rounded-lg text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="text"
                  value={testMsg}
                  onChange={(e) => setTestMsg(e.target.value)}
                  placeholder="Mensaje de prueba..."
                  className="col-span-2 px-3 py-2 bg-[#0B0F17] border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <button
                type="submit"
                disabled={testing}
                className="w-full py-2.5 px-4 bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {testing
                  ? 'Consultando modelo y validando permisos...'
                  : 'Ejecutar prueba real de IA + Firewall'}
              </button>
            </form>

            {testError && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{testError}</span>
              </div>
            )}

            {testResult && (
              <div className="bg-[#080B12] border border-slate-800 rounded-lg p-3.5 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                  <span className="font-mono text-slate-400">
                    {testResult.modelUsed} · Thinking: {testResult.thinkingLevel}
                  </span>
                  <span
                    className={`font-mono font-semibold ${
                      testResult.commandStatus === 'blocked'
                        ? 'text-red-400'
                        : testResult.commandStatus === 'allowed'
                          ? 'text-emerald-400'
                          : 'text-sky-400'
                    }`}
                  >
                    {testResult.commandStatus === 'blocked'
                      ? `BLOQUEADO (${testResult.evaluatedCommand})`
                      : testResult.commandStatus === 'allowed'
                        ? `PERMITIDO (${testResult.evaluatedCommand})`
                        : 'SOLO CHAT'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Salida final al juego: </span>
                  <span className="font-mono text-white">{testResult.finalOutput}</span>
                </div>
                {testResult.reasoningSummary && (
                  <div className="text-slate-400">
                    <span className="text-slate-500">Razonamiento: </span>
                    {testResult.reasoningSummary}
                  </div>
                )}
                <div className="text-slate-500">{testResult.permissionReason}</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
