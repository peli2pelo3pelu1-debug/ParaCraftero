import React, { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  KeyRound,
  Power,
  RefreshCw,
  RotateCcw,
  Server,
  Trash2,
} from 'lucide-react';
import type { BotTelemetry, MinecraftBot, ServerPingResult } from '../../types/bot';
import { deleteBot, updateBotGeneralConfig } from '../../services/botService';

interface OverviewTabProps {
  bot: MinecraftBot;
  telemetry: BotTelemetry;
  onConnect: () => void;
  onDisconnect: () => void;
  onResetRegistration: () => Promise<void>;
  onToggleAutoRespawn: (enabled: boolean) => Promise<void>;
  onManualRespawn: () => void;
  onDeleted: () => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  bot,
  telemetry,
  onConnect,
  onDisconnect,
  onResetRegistration,
  onToggleAutoRespawn,
  onManualRespawn,
  onDeleted,
}) => {
  const [pinging, setPinging] = useState(false);
  const [pingResult, setPingResult] = useState<ServerPingResult | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [host, setHost] = useState(bot.serverHost);
  const [port, setPort] = useState(bot.serverPort);
  const [mode247, setMode247] = useState(bot.mode247);
  const [authEnabled, setAuthEnabled] = useState(bot.authServerEnabled);
  const [authPass, setAuthPass] = useState(bot.authPassword);
  const [saving, setSaving] = useState(false);
  const isAutoRespawn = bot.autoRespawn !== false;

  const handlePing = async () => {
    setPinging(true);
    try {
      const res = await fetch('/api/mc/ping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          host: bot.serverHost,
          port: bot.serverPort,
          edition: bot.edition,
        }),
      });
      setPingResult((await res.json()) as ServerPingResult);
    } finally {
      setPinging(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateBotGeneralConfig(bot.id, {
        serverHost: host.trim(),
        serverPort: Number(port) || 25565,
        mode247,
        authServerEnabled: authEnabled,
        authPassword: authPass.trim(),
      });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const formatUptime = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Estado del Bot</div>
          <div className="text-lg font-semibold text-white mt-1 flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                bot.status === 'online'
                  ? 'bg-emerald-400'
                  : bot.status === 'connecting' || bot.status === 'authenticating'
                    ? 'bg-amber-400'
                    : 'bg-slate-600'
              }`}
            />
            <span>
              {bot.status === 'online'
                ? 'Conectado'
                : bot.status === 'authenticating'
                  ? 'Autenticando...'
                  : bot.status === 'connecting'
                    ? 'Conectando...'
                    : 'Desconectado'}
            </span>
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums mt-1">
            Uptime: {formatUptime(telemetry.uptimeSec)}
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Edición y Cuenta</div>
          <div className="text-lg font-semibold text-white mt-1">
            {bot.edition === 'java' ? 'Java' : 'Bedrock'} ·{' '}
            {bot.accountType === 'cracked' ? 'No Premium' : 'Premium'}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Versión {bot.version} · {bot.mode247 ? '24/7 Auto-Reconnect' : 'Bajo demanda'}
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Servidor destino</div>
          <div className="text-base font-mono font-semibold text-white truncate mt-1">
            {bot.serverHost}:{bot.serverPort}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {pingResult
              ? pingResult.reachable
                ? `En línea (${pingResult.latencyMs} ms)`
                : 'Ping sin respuesta'
              : 'Pulsa Probar Ping'}
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Auth /register y /login</div>
          <div className="text-base font-semibold text-white mt-1">
            {!bot.authServerEnabled
              ? 'Desactivado'
              : bot.hasRegistered
                ? 'Listo (/login)'
                : 'Pendiente (/register)'}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {bot.authServerEnabled
              ? bot.hasRegistered
                ? 'Ya registró 1 vez; usará /login'
                : 'Usará /register en primer ingreso'
              : 'Servidor sin plugin de login'}
          </div>
        </div>
      </div>

      {/* Connection Control & AuthMe Management */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Server className="w-5 h-5 text-emerald-400" />
              <h3 className="text-base font-semibold text-white">Control de sesión y red</h3>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pinging}
                onClick={handlePing}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#0B0F17] hover:bg-slate-800 border border-slate-800 text-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                <Activity className="w-3.5 h-3.5 text-emerald-400" />
                <span>{pinging ? 'Probando...' : 'Probar Ping'}</span>
              </button>

              {bot.status === 'offline' ? (
                <button
                  type="button"
                  onClick={onConnect}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors cursor-pointer"
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>Conectar ahora</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onDisconnect}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg transition-colors cursor-pointer"
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>Desconectar</span>
                </button>
              )}
            </div>
          </div>

          {pingResult && (
            <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-3.5 text-xs space-y-1">
              {pingResult.reachable ? (
                <div className="flex items-center gap-2 text-emerald-400 font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {pingResult.motd} · {pingResult.playersOnline}/{pingResult.playersMax} jugadores ·{' '}
                    {pingResult.latencyMs} ms
                  </span>
                </div>
              ) : (
                <div className="text-amber-400">
                  Estado de red: {pingResult.error || 'El servidor no respondió al ping.'}
                </div>
              )}
            </div>
          )}

          {/* AuthMe Cycle Explanation & Reset */}
          <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-medium text-white">
                <KeyRound className="w-4 h-4 text-amber-400" />
                <span>Flujo automático /register y /login</span>
              </div>
              {bot.authServerEnabled && bot.hasRegistered && (
                <button
                  type="button"
                  onClick={onResetRegistration}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reiniciar a /register</span>
                </button>
              )}
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {!bot.authServerEnabled
                ? 'La autenticación por comandos está deshabilitada para este servidor.'
                : bot.hasRegistered
                  ? 'El bot ya completó /register anteriormente. Cada vez que entre o reconecte enviará /login {contraseña}.'
                  : 'En la próxima conexión enviará /register {contraseña} {contraseña} una sola vez y marcará la cuenta como registrada para futuros /login.'}
            </p>
          </div>

          {/* Respawn Mode Control */}
          <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-medium text-white">
                Modo Respawn ({isAutoRespawn ? 'Automático' : 'Manual'})
              </div>
              <p className="text-xs text-slate-400">
                {isAutoRespawn
                  ? 'El bot reaparece automáticamente cuando muere.'
                  : 'El bot espera hasta que pulses Respawn manualmente.'}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {bot.status !== 'offline' && (
                <button
                  type="button"
                  onClick={onManualRespawn}
                  className="px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-amber-300 rounded-lg transition-colors cursor-pointer"
                >
                  Forzar Respawn
                </button>
              )}
              <button
                type="button"
                role="switch"
                aria-checked={isAutoRespawn}
                onClick={() => void onToggleAutoRespawn(!isAutoRespawn)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  isAutoRespawn ? 'bg-emerald-600' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                    isAutoRespawn ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Edit Config & Danger Zone */}
        <div className="lg:col-span-5 bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-white">Ajustes rápidos</h3>
            <button
              type="button"
              onClick={() => setEditing(!editing)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{editing ? 'Cancelar edición' : 'Editar IP / Auth'}</span>
            </button>
          </div>

          {editing ? (
            <form onSubmit={handleSaveConfig} className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={host}
                  onChange={(e) => setHost(e.target.value)}
                  className="col-span-2 px-3 py-2 bg-[#0B0F17] border border-slate-800 rounded-lg text-xs font-mono text-white"
                />
                <input
                  type="number"
                  value={port}
                  onChange={(e) => setPort(Number(e.target.value))}
                  className="col-span-1 px-3 py-2 bg-[#0B0F17] border border-slate-800 rounded-lg text-xs font-mono tabular-nums text-white"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={mode247}
                  onChange={(e) => setMode247(e.target.checked)}
                />
                <span>Mantener Bot 24/7 (reconexión automática)</span>
              </label>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={authEnabled}
                  onChange={(e) => setAuthEnabled(e.target.checked)}
                />
                <span>Servidor con /register y /login</span>
              </label>

              {authEnabled && (
                <input
                  type="password"
                  value={authPass}
                  onChange={(e) => setAuthPass(e.target.value)}
                  placeholder="Contraseña de AuthMe"
                  className="w-full px-3 py-2 bg-[#0B0F17] border border-slate-800 rounded-lg text-xs font-mono text-white"
                />
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg transition-colors"
              >
                {saving ? 'Guardando...' : 'Guardar ajustes'}
              </button>
            </form>
          ) : (
            <div className="space-y-2 text-xs text-slate-400">
              <div className="flex justify-between py-1.5 border-b border-slate-800/70">
                <span>Nombre del bot</span>
                <span className="font-mono text-slate-200">{bot.name}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-800/70">
                <span>Modo 24/7</span>
                <span className="text-slate-200">{bot.mode247 ? 'Habilitado' : 'Deshabilitado'}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-800/70">
                <span>Respawn</span>
                <span className="text-slate-200">{isAutoRespawn ? 'Automático' : 'Manual'}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-800/70">
                <span>Modo Manual</span>
                <span className="text-slate-200">{bot.manualMode ? 'Activo' : 'Inactivo'}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span>IA Auto-Responder</span>
                <span className="text-slate-200">
                  {bot.aiEnabled ? `${bot.aiModel} (${bot.aiCooldownSec}s)` : 'Apagada'}
                </span>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-slate-800">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 text-xs text-red-400 hover:text-red-300"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Eliminar este bot</span>
              </button>
            ) : (
              <div className="flex items-center justify-between gap-2 bg-red-500/10 border border-red-500/30 rounded-lg p-2.5">
                <span className="text-xs text-red-300">¿Eliminar permanentemente?</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2 py-1 text-xs text-slate-300 hover:text-white"
                  >
                    No
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteBot(bot.id);
                      onDeleted();
                    }}
                    className="px-2.5 py-1 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded"
                  >
                    Sí, eliminar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
