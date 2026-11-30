import React, { useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock,
  KeyRound,
  Server,
  Shield,
  User,
  X,
} from 'lucide-react';
import { createBot } from '../services/botService';
import type { AccountType, ServerEdition, ServerPingResult } from '../types/bot';

interface BotCreatorProps {
  onCreated: (botId: string) => void;
  onCancel?: () => void;
  isModal?: boolean;
}

const JAVA_VERSIONS = ['Auto', '1.21.4', '1.21.1', '1.20.4', '1.20.1', '1.19.4', '1.16.5', '1.12.2', '1.8.9'];
const BEDROCK_VERSIONS = ['Auto', '1.21.50', '1.21.40', '1.21.20', '1.20.80'];

export const BotCreator: React.FC<BotCreatorProps> = ({
  onCreated,
  onCancel,
  isModal = false,
}) => {
  const [name, setName] = useState('');
  const [edition, setEdition] = useState<ServerEdition>('java');
  const [accountType, setAccountType] = useState<AccountType>('cracked');
  const [mode247, setMode247] = useState(true);
  const [serverHost, setServerHost] = useState('');
  const [serverPort, setServerPort] = useState(25565);
  const [version, setVersion] = useState('Auto');
  const [authServerEnabled, setAuthServerEnabled] = useState(true);
  const [authPassword, setAuthPassword] = useState('');
  const [hasRegistered, setHasRegistered] = useState(false);
  const [autoRespawn, setAutoRespawn] = useState(true);

  const [pinging, setPinging] = useState(false);
  const [pingResult, setPingResult] = useState<ServerPingResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleEditionChange = (next: ServerEdition) => {
    setEdition(next);
    setServerPort(next === 'bedrock' ? 19132 : 25565);
    setVersion(next === 'bedrock' ? '1.21.50' : '1.21.4');
    setPingResult(null);
  };

  const handlePingServer = async () => {
    if (!serverHost.trim()) {
      setError('Ingresa primero la IP o dominio del servidor para probar la conexión.');
      return;
    }
    setError(null);
    setPinging(true);
    setPingResult(null);

    try {
      const res = await fetch('/api/mc/ping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          host: serverHost.trim(),
          port: Number(serverPort) || (edition === 'bedrock' ? 19132 : 25565),
          edition,
        }),
      });
      const data = (await res.json()) as ServerPingResult;
      setPingResult(data);
    } catch {
      setPingResult({
        reachable: false,
        latencyMs: 0,
        error: 'No se pudo consultar el endpoint de verificación.',
      });
    } finally {
      setPinging(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanName = name.trim();
    if (!/^[a-zA-Z0-9_]{3,16}$/.test(cleanName)) {
      setError('El nombre del bot debe tener entre 3 y 16 caracteres (solo letras, números y _).');
      return;
    }
    if (!serverHost.trim()) {
      setError('Debes indicar la IP o dirección del servidor.');
      return;
    }
    if (authServerEnabled && authPassword.trim().length < 4) {
      setError('Si el servidor usa /register y /login, ingresa una contraseña de al menos 4 caracteres.');
      return;
    }

    setSubmitting(true);
    try {
      const newBotId = await createBot({
        name: cleanName,
        edition,
        accountType,
        mode247,
        serverHost: serverHost.trim(),
        serverPort: Number(serverPort) || (edition === 'bedrock' ? 19132 : 25565),
        version,
        authServerEnabled,
        authPassword: authPassword.trim(),
        hasRegistered,
        autoRespawn,
      });
      onCreated(newBotId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el bot.');
    } finally {
      setSubmitting(false);
    }
  };

  const versions = edition === 'bedrock' ? BEDROCK_VERSIONS : JAVA_VERSIONS;

  return (
    <div
      className={
        isModal
          ? 'bg-[#111827] border border-slate-800 rounded-xl w-full max-w-3xl max-h-[92vh] overflow-y-auto'
          : 'bg-[#111827] border border-slate-800 rounded-xl w-full max-w-4xl mx-auto'
      }
    >
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-white tracking-tight">
            Configurar nuevo bot de Minecraft
          </h2>
          <p className="text-sm text-slate-400">
            Define identidad, red Java o Bedrock, permanencia 24/7 y autenticación automática.
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            aria-label="Cerrar menú"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-6">
        {error && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Section 1: Identity & Persistence */}
        <div className="grid md:grid-cols-2 gap-5">
          <div className="space-y-2">
            <label htmlFor="bot-name" className="flex items-center gap-2 text-sm font-medium text-slate-200">
              <User className="w-4 h-4 text-emerald-400" />
              <span>Nombre del bot (Nick)</span>
            </label>
            <input
              id="bot-name"
              type="text"
              required
              maxLength={16}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. GuardianAFK_24"
              className="w-full px-3.5 py-2.5 bg-[#0B0F17] border border-slate-800 rounded-lg text-sm font-mono text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
            <p className="text-xs text-slate-400">
              De 3 a 16 caracteres (letras, números y guion bajo).
            </p>
          </div>

          <div className="space-y-2">
            <span className="flex items-center gap-2 text-sm font-medium text-slate-200">
              <Clock className="w-4 h-4 text-emerald-400" />
              <span>Modo de actividad</span>
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 bg-[#0B0F17] border border-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setMode247(true)}
                className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode247
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Bot 24/7 Activo
              </button>
              <button
                type="button"
                onClick={() => setMode247(false)}
                className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  !mode247
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Sesión Manual / No 24/7
              </button>
            </div>
            <p className="text-xs text-slate-400">
              {mode247
                ? 'Se reconecta automáticamente si cae el servidor o es expulsado.'
                : 'Se mantiene conectado únicamente cuando lo enciendes manualmente.'}
            </p>
          </div>
        </div>

        {/* Section 2: Edition & Account Mode */}
        <div className="grid md:grid-cols-2 gap-5 pt-4 border-t border-slate-800/80">
          <div className="space-y-2">
            <span className="flex items-center gap-2 text-sm font-medium text-slate-200">
              <Server className="w-4 h-4 text-emerald-400" />
              <span>Plataforma del servidor</span>
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 bg-[#0B0F17] border border-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => handleEditionChange('java')}
                className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  edition === 'java'
                    ? 'bg-slate-800 text-white border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Java Edition
              </button>
              <button
                type="button"
                onClick={() => handleEditionChange('bedrock')}
                className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  edition === 'bedrock'
                    ? 'bg-slate-800 text-white border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Bedrock Edition
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <span className="flex items-center gap-2 text-sm font-medium text-slate-200">
              <Shield className="w-4 h-4 text-emerald-400" />
              <span>Tipo de cuenta</span>
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 bg-[#0B0F17] border border-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setAccountType('cracked')}
                className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  accountType === 'cracked'
                    ? 'bg-amber-600/20 text-amber-300 border border-amber-500/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Cracked / No Premium
              </button>
              <button
                type="button"
                onClick={() => setAccountType('premium')}
                className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  accountType === 'premium'
                    ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Premium (Microsoft)
              </button>
            </div>
          </div>
        </div>

        {/* Section 3: Server IP, Port, Version & Ping */}
        <div className="space-y-4 pt-4 border-t border-slate-800/80">
          <div className="grid sm:grid-cols-12 gap-4">
            <div className="sm:col-span-6 space-y-2">
              <label htmlFor="server-host" className="block text-sm font-medium text-slate-200">
                IP o dominio del servidor
              </label>
              <input
                id="server-host"
                type="text"
                required
                value={serverHost}
                onChange={(e) => {
                  setServerHost(e.target.value);
                  setPingResult(null);
                }}
                placeholder={edition === 'bedrock' ? 'play.servidor-bedrock.net' : 'mc.hypixel.net o 127.0.0.1'}
                className="w-full px-3.5 py-2.5 bg-[#0B0F17] border border-slate-800 rounded-lg text-sm font-mono text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="sm:col-span-3 space-y-2">
              <label htmlFor="server-port" className="block text-sm font-medium text-slate-200">
                Puerto
              </label>
              <input
                id="server-port"
                type="number"
                min={1}
                max={65535}
                value={serverPort}
                onChange={(e) => setServerPort(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-[#0B0F17] border border-slate-800 rounded-lg text-sm font-mono tabular-nums text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="sm:col-span-3 space-y-2">
              <label htmlFor="server-version" className="block text-sm font-medium text-slate-200">
                Versión
              </label>
              <select
                id="server-version"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0B0F17] border border-slate-800 rounded-lg text-sm font-mono text-white focus:outline-none focus:border-emerald-500"
              >
                {versions.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0B0F17] border border-slate-800 rounded-lg p-3.5">
            <div className="text-xs text-slate-400">
              {pingResult ? (
                pingResult.reachable ? (
                  <div className="flex items-center gap-2 text-emerald-400">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span className="font-medium">
                      Servidor en línea · {pingResult.latencyMs} ms · {pingResult.playersOnline ?? 0}/
                      {pingResult.playersMax ?? 0} jugadores · {pingResult.version}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-amber-400">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>
                      No respondió al ping ({pingResult.error || 'inaccesible desde la red'}). Puedes
                      crearlo de todos modos.
                    </span>
                  </div>
                )
              ) : (
                <span>Verifica en tiempo real si el servidor {edition.toUpperCase()} está accesible.</span>
              )}
            </div>

            <button
              type="button"
              disabled={pinging}
              onClick={handlePingServer}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Activity className="w-3.5 h-3.5 text-emerald-400" />
              <span>{pinging ? 'Probando...' : 'Probar Ping Real'}</span>
            </button>
          </div>
        </div>

        {/* Section 4: Server Auth (/register & /login) */}
        <div className="space-y-4 pt-4 border-t border-slate-800/80">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
                <KeyRound className="w-4 h-4 text-emerald-400" />
                <span>Autenticación dentro del servidor (/register y /login)</span>
              </div>
              <p className="text-xs text-slate-400">
                Si el servidor tiene AuthMe/LoginSecurity, el bot ejecutará /register la primera vez
                y /login en todas las siguientes.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={authServerEnabled}
              onClick={() => setAuthServerEnabled(!authServerEnabled)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                authServerEnabled ? 'bg-emerald-600' : 'bg-slate-700'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                  authServerEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {authServerEnabled && (
            <div className="grid sm:grid-cols-2 gap-4 bg-[#0B0F17] border border-slate-800 rounded-lg p-4">
              <div className="space-y-2">
                <label htmlFor="auth-password" className="block text-sm font-medium text-slate-200">
                  Contraseña del bot en el servidor
                </label>
                <input
                  id="auth-password"
                  type="password"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="Contraseña para /register y /login"
                  className="w-full px-3.5 py-2 bg-[#111827] border border-slate-800 rounded-lg text-sm font-mono text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
                <p className="text-xs text-slate-400 font-mono">
                  {hasRegistered
                    ? 'Siguiente comando: /login ••••••••'
                    : 'Primer ingreso: /register •••••••• ••••••••'}
                </p>
              </div>

              <div className="space-y-2 flex flex-col justify-center">
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={hasRegistered}
                    onChange={(e) => setHasRegistered(e.target.checked)}
                    className="mt-1 rounded border-slate-700 bg-[#111827] text-emerald-500 focus:ring-emerald-500"
                  />
                  <span className="text-sm text-slate-300 leading-snug">
                    Este nick ya ejecutó <span className="font-mono text-emerald-400">/register</span>{' '}
                    antes en este servidor (usar <span className="font-mono text-amber-300">/login</span>{' '}
                    directamente).
                  </span>
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Section 5: Respawn Mode */}
        <div className="flex items-center justify-between gap-4 pt-4 border-t border-slate-800/80">
          <div className="space-y-0.5">
            <div className="text-sm font-medium text-slate-200">
              Modo Respawn automático al morir
            </div>
            <p className="text-xs text-slate-400">
              {autoRespawn
                ? 'Automático: el bot reaparece solo tras morir.'
                : 'Manual: permanece en pantalla de muerte hasta que pulses Respawn en el panel.'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoRespawn}
            onClick={() => setAutoRespawn(!autoRespawn)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
              autoRespawn ? 'bg-emerald-600' : 'bg-slate-700'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                autoRespawn ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 text-sm font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
            >
              Cancelar
            </button>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            {submitting ? 'Creando bot...' : 'Crear bot y abrir Dashboard'}
          </button>
        </div>
      </form>
    </div>
  );
};
