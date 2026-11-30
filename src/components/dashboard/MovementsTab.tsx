import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Compass,
  Navigation,
  Repeat,
  UserCheck,
} from 'lucide-react';
import type { BotTelemetry, MinecraftBot } from '../../types/bot';

interface MovementsTabProps {
  bot: MinecraftBot;
  telemetry: BotTelemetry;
  onMoveStep: (dx: number, dz: number, label: string) => void;
  onJump: () => void;
  onToggleSneak: () => void;
  onToggleSprint: () => void;
  onRotateLook: (yaw: number, pitch: number) => void;
  onToggleAntiAfk: (enabled: boolean, intervalSec: number) => Promise<void>;
  onFollowPlayer: (playerName: string) => void;
  onPathfindTo: (x: number, y: number, z: number) => void;
}

export const MovementsTab: React.FC<MovementsTabProps> = ({
  bot,
  telemetry,
  onMoveStep,
  onJump,
  onToggleSneak,
  onToggleSprint,
  onRotateLook,
  onToggleAntiAfk,
  onFollowPlayer,
  onPathfindTo,
}) => {
  const [antiAfkInterval, setAntiAfkInterval] = useState(bot.antiAfkIntervalSec);
  const [followTarget, setFollowTarget] = useState('');
  const [targetX, setTargetX] = useState(Math.round(telemetry.x));
  const [targetY, setTargetY] = useState(Math.round(telemetry.y));
  const [targetZ, setTargetZ] = useState(Math.round(telemetry.z));
  const [savingAfk, setSavingAfk] = useState(false);

  const handleSaveAntiAfk = async (nextEnabled: boolean, nextInterval: number) => {
    setSavingAfk(true);
    try {
      await onToggleAntiAfk(nextEnabled, nextInterval);
    } finally {
      setSavingAfk(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Position & Posture Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-[#111827] border border-slate-800 rounded-xl p-4">
        <div>
          <div className="text-xs text-slate-400">Coordenadas (X / Y / Z)</div>
          <div className="text-base font-mono font-semibold text-white tabular-nums mt-0.5">
            {telemetry.x.toFixed(1)}, {telemetry.y.toFixed(1)}, {telemetry.z.toFixed(1)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-400">Orientación (Yaw / Pitch)</div>
          <div className="text-base font-mono font-semibold text-white tabular-nums mt-0.5">
            {telemetry.yaw}° / {telemetry.pitch}°
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-400">Postura actual</div>
          <div className="text-base font-semibold text-emerald-400 mt-0.5">
            {telemetry.sneaking
              ? 'Agachado (Sneak)'
              : telemetry.sprinting
                ? 'Corriendo (Sprint)'
                : 'De pie'}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-400">Bloque inferior</div>
          <div className="text-sm font-mono text-slate-200 truncate mt-1">
            {telemetry.blockUnderfoot}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Directional Pad & Postures */}
        <div className="lg:col-span-6 bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-white">Control direccional y postura</h3>
            <span className="text-xs text-slate-400">Paso: 1.5 bloques</span>
          </div>

          <div className="flex flex-col items-center gap-2 py-2">
            <button
              type="button"
              onClick={() => onMoveStep(0, -1.5, 'Adelante (W)')}
              className="w-24 h-12 flex items-center justify-center gap-1.5 bg-[#0B0F17] hover:bg-slate-800 border border-slate-700 rounded-lg text-sm font-medium text-white transition-colors cursor-pointer"
            >
              <ArrowUp className="w-4 h-4 text-emerald-400" />
              <span>W</span>
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onMoveStep(-1.5, 0, 'Izquierda (A)')}
                className="w-24 h-12 flex items-center justify-center gap-1.5 bg-[#0B0F17] hover:bg-slate-800 border border-slate-700 rounded-lg text-sm font-medium text-white transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 text-emerald-400" />
                <span>A</span>
              </button>
              <button
                type="button"
                onClick={() => onMoveStep(0, 1.5, 'Atrás (S)')}
                className="w-24 h-12 flex items-center justify-center gap-1.5 bg-[#0B0F17] hover:bg-slate-800 border border-slate-700 rounded-lg text-sm font-medium text-white transition-colors cursor-pointer"
              >
                <ArrowDown className="w-4 h-4 text-emerald-400" />
                <span>S</span>
              </button>
              <button
                type="button"
                onClick={() => onMoveStep(1.5, 0, 'Derecha (D)')}
                className="w-24 h-12 flex items-center justify-center gap-1.5 bg-[#0B0F17] hover:bg-slate-800 border border-slate-700 rounded-lg text-sm font-medium text-white transition-colors cursor-pointer"
              >
                <ArrowRight className="w-4 h-4 text-emerald-400" />
                <span>D</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onJump}
              className="py-2.5 px-3 bg-slate-800 hover:bg-slate-700 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              Saltar
            </button>
            <button
              type="button"
              onClick={onToggleSneak}
              className={`py-2.5 px-3 text-sm font-medium rounded-lg border transition-colors cursor-pointer ${
                telemetry.sneaking
                  ? 'bg-amber-600/20 border-amber-500/50 text-amber-300'
                  : 'bg-[#0B0F17] border-slate-800 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {telemetry.sneaking ? 'Sneak: ON' : 'Agacharse'}
            </button>
            <button
              type="button"
              onClick={onToggleSprint}
              className={`py-2.5 px-3 text-sm font-medium rounded-lg border transition-colors cursor-pointer ${
                telemetry.sprinting
                  ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-300'
                  : 'bg-[#0B0F17] border-slate-800 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {telemetry.sprinting ? 'Sprint: ON' : 'Correr'}
            </button>
          </div>

          {/* Look Yaw / Pitch */}
          <div className="space-y-3 pt-3 border-t border-slate-800">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
              <Compass className="w-4 h-4 text-emerald-400" />
              <span>Rotación de cabeza (Yaw / Pitch)</span>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-xs text-slate-400 mb-1">
                  <span>Yaw Horizontal</span>
                  <span className="font-mono tabular-nums">{telemetry.yaw}°</span>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={telemetry.yaw}
                  onChange={(e) => onRotateLook(Number(e.target.value), telemetry.pitch)}
                  className="w-full accent-emerald-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs text-slate-400 mb-1">
                  <span>Pitch Vertical</span>
                  <span className="font-mono tabular-nums">{telemetry.pitch}°</span>
                </div>
                <input
                  type="range"
                  min={-90}
                  max={90}
                  value={telemetry.pitch}
                  onChange={(e) => onRotateLook(telemetry.yaw, Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: 'Norte', yaw: 180 },
                { label: 'Este', yaw: -90 },
                { label: 'Sur', yaw: 0 },
                { label: 'Oeste', yaw: 90 },
              ].map((dir) => (
                <button
                  key={dir.label}
                  type="button"
                  onClick={() => onRotateLook(dir.yaw, 0)}
                  className="py-1.5 text-xs font-medium bg-[#0B0F17] hover:bg-slate-800 border border-slate-800 rounded text-slate-300 transition-colors"
                >
                  {dir.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Anti-AFK & Pathfinding */}
        <div className="lg:col-span-6 space-y-5">
          {/* Anti-AFK Card */}
          <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 text-base font-semibold text-white">
                  <Repeat className="w-4 h-4 text-emerald-400" />
                  <span>Rutina Anti-AFK 24/7</span>
                </div>
                <p className="text-xs text-slate-400">
                  Evita que el servidor expulse al bot por inactividad con saltos y giros suaves.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                disabled={savingAfk}
                aria-checked={bot.antiAfkEnabled}
                onClick={() => handleSaveAntiAfk(!bot.antiAfkEnabled, antiAfkInterval)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  bot.antiAfkEnabled ? 'bg-emerald-600' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                    bot.antiAfkEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Intervalo entre acciones Anti-AFK</span>
                <span className="font-mono tabular-nums text-emerald-400">{antiAfkInterval}s</span>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={5}
                  max={180}
                  step={5}
                  value={antiAfkInterval}
                  onChange={(e) => setAntiAfkInterval(Number(e.target.value))}
                  className="flex-1 accent-emerald-500"
                />
                <button
                  type="button"
                  disabled={savingAfk}
                  onClick={() => handleSaveAntiAfk(bot.antiAfkEnabled, antiAfkInterval)}
                  className="px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition-colors whitespace-nowrap"
                >
                  Guardar
                </button>
              </div>
            </div>
          </div>

          {/* Pathfinder & Follow */}
          <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-5">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Navigation className="w-4 h-4 text-emerald-400" />
                <span>Navegar a coordenadas (Pathfinder)</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                <input
                  type="number"
                  value={targetX}
                  onChange={(e) => setTargetX(Number(e.target.value))}
                  aria-label="Coordenada X"
                  className="px-3 py-2 bg-[#0B0F17] border border-slate-800 rounded-lg text-sm font-mono tabular-nums text-white focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="number"
                  value={targetY}
                  onChange={(e) => setTargetY(Number(e.target.value))}
                  aria-label="Coordenada Y"
                  className="px-3 py-2 bg-[#0B0F17] border border-slate-800 rounded-lg text-sm font-mono tabular-nums text-white focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="number"
                  value={targetZ}
                  onChange={(e) => setTargetZ(Number(e.target.value))}
                  aria-label="Coordenada Z"
                  className="px-3 py-2 bg-[#0B0F17] border border-slate-800 rounded-lg text-sm font-mono tabular-nums text-white focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => onPathfindTo(targetX, targetY, targetZ)}
                  className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Ir allí
                </button>
              </div>
            </div>

            <div className="space-y-3 pt-3 border-t border-slate-800">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <UserCheck className="w-4 h-4 text-emerald-400" />
                <span>Seguir a un jugador cercano</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={followTarget}
                  onChange={(e) => setFollowTarget(e.target.value)}
                  placeholder="Nombre exacto del jugador..."
                  maxLength={16}
                  className="flex-1 px-3 py-2 bg-[#0B0F17] border border-slate-800 rounded-lg text-sm font-mono text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (followTarget.trim()) onFollowPlayer(followTarget.trim());
                  }}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Seguir
                </button>
              </div>
              {telemetry.nearbyPlayers.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span>Cerca ahora:</span>
                  {telemetry.nearbyPlayers.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => {
                        setFollowTarget(p.name);
                        onFollowPlayer(p.name);
                      }}
                      className="text-emerald-400 hover:underline font-mono"
                    >
                      {p.name} ({p.distance}m)
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
