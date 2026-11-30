import type { Response } from 'express';
import mineflayer, { type Bot } from 'mineflayer';
import pathfinderPkg from 'mineflayer-pathfinder';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const { pathfinder, Movements, goals } = pathfinderPkg;

export const SAFE_COMMANDS = [
  '/msg',
  '/tell',
  '/w',
  '/r',
  '/tpa',
  '/tpaccept',
  '/home',
  '/spawn',
  '/warp',
  '/list',
  '/help',
  '/me',
];

export interface BotStartConfig {
  botId: string;
  name: string;
  host: string;
  port: number;
  version: string;
  edition: 'java' | 'bedrock';
  accountType: 'cracked' | 'premium';
  mode247: boolean;
  authServerEnabled: boolean;
  authPassword: string;
  hasRegistered: boolean;
  antiAfkEnabled: boolean;
  antiAfkIntervalSec: number;
  autoRespawn: boolean;
  aiConfig: AiRuntimeConfig;
}

export interface AiRuntimeConfig {
  aiEnabled: boolean;
  aiModel: string;
  aiCustomModelName: string;
  aiThinkingEnabled: boolean;
  aiCooldownSec: number;
  aiTargetMode: 'all' | 'mentions' | 'whitelist';
  aiAllowedPlayers: string[];
  aiSystemPrompt: string;
  aiCommandPolicy: 'chat_only' | 'safe_only' | 'custom';
  aiAllowedCommands: string[];
  aiBlockedCommands: string[];
}

export interface RuntimeLogEvent {
  type: 'chat' | 'system' | 'auth' | 'movement' | 'ai' | 'command' | 'error';
  sender: string;
  rawText: string;
  timestamp: string;
}

export interface RuntimeTelemetryEvent {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  health: number;
  food: number;
  xpLevel: number;
  dimension: 'Overworld' | 'Nether' | 'End';
  sneaking: boolean;
  sprinting: boolean;
  activeSlot: number;
  blockUnderfoot: string;
  nearbyPlayers: { name: string; distance: number }[];
  uptimeSec: number;
  hotbar: { slot: number; item: string; count: number }[];
}

interface ManagedBotSession {
  config: BotStartConfig;
  bot: Bot | null;
  status: 'offline' | 'connecting' | 'authenticating' | 'online';
  manualDisconnect: boolean;
  connectedAtMs: number;
  authSentForSession: boolean;
  lastAiReplyAtMs: number;
  reconnectTimer: ReturnType<typeof setTimeout> | null;
  antiAfkTimer: ReturnType<typeof setInterval> | null;
  telemetryTimer: ReturnType<typeof setInterval> | null;
  subscribers: Set<Response>;
  recentLogs: RuntimeLogEvent[];
}

const sessions = new Map<string, ManagedBotSession>();

export function evaluateCommandPermission(
  rawReply: string,
  intendedCommand: string,
  policy: string,
  allowedCommands: string[],
  blockedCommands: string[]
): {
  status: 'none' | 'allowed' | 'blocked';
  command: string;
  finalOutput: string;
  reason: string;
} {
  const trimmedReply = rawReply.trim();
  const cmdCandidate = intendedCommand.trim().startsWith('/')
    ? intendedCommand.trim()
    : trimmedReply.startsWith('/')
      ? trimmedReply
      : '';

  if (!cmdCandidate) {
    return {
      status: 'none',
      command: '',
      finalOutput: trimmedReply,
      reason: 'Mensaje de chat estándar sin ejecución de comandos.',
    };
  }

  const baseCmd = cmdCandidate.split(/\s+/)[0].toLowerCase();
  const normalizedBlocked = blockedCommands.map((c) => c.trim().toLowerCase());
  const normalizedAllowed = allowedCommands.map((c) => c.trim().toLowerCase());

  if (normalizedBlocked.includes(baseCmd)) {
    return {
      status: 'blocked',
      command: baseCmd,
      finalOutput: `No tengo permiso para ejecutar el comando ${baseCmd}.`,
      reason: `Comando ${baseCmd} está explícitamente en la lista negra.`,
    };
  }

  if (policy === 'chat_only') {
    return {
      status: 'blocked',
      command: baseCmd,
      finalOutput: `Modo Solo Chat activo: ejecución de ${baseCmd} bloqueada.`,
      reason: 'La política "Solo Chat" prohíbe ejecutar cualquier comando con "/".',
    };
  }

  if (policy === 'safe_only') {
    if (SAFE_COMMANDS.includes(baseCmd) || normalizedAllowed.includes(baseCmd)) {
      return {
        status: 'allowed',
        command: baseCmd,
        finalOutput: trimmedReply.startsWith('/') ? trimmedReply : cmdCandidate,
        reason: `Comando ${baseCmd} autorizado bajo política de Comandos Seguros.`,
      };
    }
    return {
      status: 'blocked',
      command: baseCmd,
      finalOutput: `Comando ${baseCmd} bloqueado por política de Comandos Seguros.`,
      reason: `El comando ${baseCmd} no forma parte de los comandos seguros permitidos.`,
    };
  }

  if (normalizedAllowed.includes(baseCmd)) {
    return {
      status: 'allowed',
      command: baseCmd,
      finalOutput: trimmedReply.startsWith('/') ? trimmedReply : cmdCandidate,
      reason: `Comando ${baseCmd} habilitado en tus reglas personalizadas.`,
    };
  }

  return {
    status: 'blocked',
    command: baseCmd,
    finalOutput: `Comando ${baseCmd} no está en la lista de comandos permitidos.`,
    reason: `La política personalizada requiere que ${baseCmd} esté permitido explícitamente.`,
  };
}

export async function generateAiResponse(params: {
  botName: string;
  serverHost: string;
  edition: string;
  playerName: string;
  message: string;
  model: string;
  customModelName: string;
  thinkingEnabled: boolean;
  systemPrompt: string;
  commandPolicy: string;
  allowedCommands: string[];
  blockedCommands: string[];
  recentContext: string[];
}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'Falta GEMINI_API_KEY en el entorno del servidor. Configúrala en Settings > Secrets.'
    );
  }

  const requestedModel = (params.model || 'gemini-4-carbon').trim();
  let resolvedModel = 'gemini-4-carbon';
  let useHighThinking = true;

  if (params.thinkingEnabled || requestedModel === 'gemini-4-carbon') {
    resolvedModel = 'gemini-4-carbon';
    useHighThinking = true;
  } else if (requestedModel === 'gemini-4-hydrogen') {
    resolvedModel = 'gemini-4-hydrogen';
    useHighThinking = false;
  } else if (requestedModel === 'gemini-4-neon') {
    resolvedModel = 'gemini-4-neon';
    useHighThinking = true;
  } else if (requestedModel === 'custom') {
    const customName = (params.customModelName || '').trim();
    resolvedModel = customName.startsWith('gemini-') ? customName : 'gemini-4-hydrogen';
    useHighThinking = params.thinkingEnabled;
  }

  const policyDescription =
    params.commandPolicy === 'chat_only'
      ? 'NO puedes usar ningún comando que empiece con "/". Solo texto plano de chat.'
      : params.commandPolicy === 'safe_only'
        ? `Solo puedes usar comandos seguros (${SAFE_COMMANDS.join(', ')}). Nunca uses comandos bloqueados: ${params.blockedCommands.join(', ')}.`
        : `Comandos permitidos: ${params.allowedCommands.join(', ') || 'ninguno'}. Comandos bloqueados: ${params.blockedCommands.join(', ')}.`;

  const sysInstruction = [
    `Eres "${params.botName}", un bot conectado al servidor de Minecraft (${params.edition}) en ${params.serverHost}.`,
    `Un jugador llamado "${params.playerName}" escribió en el chat: "${params.message}".`,
    params.systemPrompt ? `Instrucciones personalizadas del dueño: ${params.systemPrompt}` : '',
    `Política de permisos de comandos: ${policyDescription}`,
    `Responde de forma breve y natural para el chat de Minecraft (máximo 180 caracteres en chatReply).`,
    `Si el jugador pide ejecutar un comando y no está permitido, explícalo brevemente sin ejecutar el comando. Si está permitido y es necesario, pon el comando en intendedCommand y en chatReply.`,
  ]
    .filter(Boolean)
    .join('\n');

  const contextBlock =
    params.recentContext.length > 0
      ? `Contexto reciente del chat:\n${params.recentContext.slice(-6).join('\n')}\n\n`
      : '';

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const response = await ai.models.generateContent({
    model: resolvedModel,
    contents: `${contextBlock}Mensaje de ${params.playerName}: ${params.message}`,
    config: {
      systemInstruction: sysInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          chatReply: {
            type: Type.STRING,
            description: 'Mensaje breve para enviar al chat de Minecraft o comando si corresponde.',
          },
          intendedCommand: {
            type: Type.STRING,
            description: 'El comando / que el bot intenta ejecutar, o cadena vacía si es solo chat.',
          },
          reasoningSummary: {
            type: Type.STRING,
            description: 'Resumen breve del razonamiento de la IA sobre el mensaje y permisos.',
          },
        },
        required: ['chatReply', 'intendedCommand', 'reasoningSummary'],
      },
      ...(useHighThinking
        ? {
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.HIGH,
            },
          }
        : {}),
    },
  });

  const rawText = (response.text || '{}').trim();
  let parsed: { chatReply?: string; intendedCommand?: string; reasoningSummary?: string } = {};
  try {
    parsed = JSON.parse(rawText);
  } catch {
    parsed = {
      chatReply: rawText.slice(0, 180),
      intendedCommand: '',
      reasoningSummary: 'Respuesta generada directamente.',
    };
  }

  const rawReply = (parsed.chatReply || '').trim() || 'Hola!';
  const intendedCmd = (parsed.intendedCommand || '').trim();
  const firewall = evaluateCommandPermission(
    rawReply,
    intendedCmd,
    params.commandPolicy,
    params.allowedCommands,
    params.blockedCommands
  );

  return {
    modelUsed: resolvedModel,
    thinkingLevel: useHighThinking ? 'HIGH' : 'STANDARD',
    rawReply,
    finalOutput: firewall.finalOutput,
    commandStatus: firewall.status,
    evaluatedCommand: firewall.command,
    permissionReason: firewall.reason,
    reasoningSummary: parsed.reasoningSummary || '',
  };
}

function getOrCreateSession(botId: string, fallbackConfig?: BotStartConfig): ManagedBotSession {
  let session = sessions.get(botId);
  if (!session) {
    session = {
      config: fallbackConfig || {
        botId,
        name: 'Bot',
        host: 'localhost',
        port: 25565,
        version: '1.21.4',
        edition: 'java',
        accountType: 'cracked',
        mode247: false,
        authServerEnabled: false,
        authPassword: '',
        hasRegistered: false,
        antiAfkEnabled: true,
        antiAfkIntervalSec: 30,
        autoRespawn: true,
        aiConfig: {
          aiEnabled: false,
          aiModel: 'gemini-4-carbon',
          aiCustomModelName: '',
          aiThinkingEnabled: true,
          aiCooldownSec: 10,
          aiTargetMode: 'mentions',
          aiAllowedPlayers: [],
          aiSystemPrompt: '',
          aiCommandPolicy: 'safe_only',
          aiAllowedCommands: ['/msg', '/spawn', '/home'],
          aiBlockedCommands: ['/op', '/ban', '/give'],
        },
      },
      bot: null,
      status: 'offline',
      manualDisconnect: false,
      connectedAtMs: 0,
      authSentForSession: false,
      lastAiReplyAtMs: 0,
      reconnectTimer: null,
      antiAfkTimer: null,
      telemetryTimer: null,
      subscribers: new Set(),
      recentLogs: [],
    };
    sessions.set(botId, session);
  }
  return session;
}

function broadcastEvent(session: ManagedBotSession, event: string, data: unknown) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of session.subscribers) {
    try {
      res.write(payload);
    } catch {
      session.subscribers.delete(res);
    }
  }
}

function emitLog(
  session: ManagedBotSession,
  type: RuntimeLogEvent['type'],
  sender: string,
  rawText: string
) {
  const entry: RuntimeLogEvent = {
    type,
    sender,
    rawText,
    timestamp: new Date().toLocaleTimeString('es-ES', { hour12: false }),
  };
  session.recentLogs.push(entry);
  if (session.recentLogs.length > 100) {
    session.recentLogs.shift();
  }
  broadcastEvent(session, 'log', entry);
}

function emitStatus(
  session: ManagedBotSession,
  status: ManagedBotSession['status'],
  hasRegistered?: boolean
) {
  session.status = status;
  if (typeof hasRegistered === 'boolean') {
    session.config.hasRegistered = hasRegistered;
  }
  broadcastEvent(session, 'status', {
    status,
    hasRegistered: session.config.hasRegistered,
  });
}

function cleanupBotTimers(session: ManagedBotSession) {
  if (session.antiAfkTimer) {
    clearInterval(session.antiAfkTimer);
    session.antiAfkTimer = null;
  }
  if (session.telemetryTimer) {
    clearInterval(session.telemetryTimer);
    session.telemetryTimer = null;
  }
}

function buildTelemetrySnapshot(session: ManagedBotSession): RuntimeTelemetryEvent | null {
  const bot = session.bot;
  if (!bot || !bot.entity) return null;

  const pos = bot.entity.position;
  const yawDeg = Math.round(((bot.entity.yaw * 180) / Math.PI) % 360);
  const pitchDeg = Math.round((bot.entity.pitch * 180) / Math.PI);

  const dimRaw = String(bot.game?.dimension || 'overworld').toLowerCase();
  const dimension: RuntimeTelemetryEvent['dimension'] = dimRaw.includes('nether')
    ? 'Nether'
    : dimRaw.includes('end')
      ? 'End'
      : 'Overworld';

  let blockUnderfoot = 'minecraft:air';
  try {
    const below = bot.blockAt(pos.offset(0, -1, 0));
    if (below?.name) {
      blockUnderfoot = `minecraft:${below.name}`;
    }
  } catch {
    // World chunk may still be loading
  }

  const nearbyPlayers: { name: string; distance: number }[] = [];
  for (const [username, playerInfo] of Object.entries(bot.players || {})) {
    if (username === bot.username) continue;
    if (playerInfo?.entity?.position) {
      const dist = Number(pos.distanceTo(playerInfo.entity.position).toFixed(1));
      if (dist <= 64) {
        nearbyPlayers.push({ name: username, distance: dist });
      }
    }
  }
  nearbyPlayers.sort((a, b) => a.distance - b.distance);

  const hotbar = Array.from({ length: 9 }, (_, slot) => {
    const item = bot.inventory?.slots?.[36 + slot];
    return {
      slot,
      item: item ? item.displayName || item.name : 'Vacío',
      count: item ? item.count : 0,
    };
  });

  return {
    x: Number(pos.x.toFixed(1)),
    y: Number(pos.y.toFixed(1)),
    z: Number(pos.z.toFixed(1)),
    yaw: yawDeg,
    pitch: pitchDeg,
    health: Math.round(bot.health ?? 20),
    food: Math.round(bot.food ?? 20),
    xpLevel: bot.experience?.level ?? 0,
    dimension,
    sneaking: Boolean(bot.getControlState?.('sneak')),
    sprinting: Boolean(bot.getControlState?.('sprint')),
    activeSlot: bot.quickBarSlot ?? 0,
    blockUnderfoot,
    nearbyPlayers: nearbyPlayers.slice(0, 8),
    uptimeSec: session.connectedAtMs
      ? Math.max(0, Math.floor((Date.now() - session.connectedAtMs) / 1000))
      : 0,
    hotbar,
  };
}

function setupAntiAfk(session: ManagedBotSession) {
  if (session.antiAfkTimer) {
    clearInterval(session.antiAfkTimer);
    session.antiAfkTimer = null;
  }
  if (!session.config.antiAfkEnabled || !session.bot || session.status !== 'online') return;

  const ms = Math.max(5, session.config.antiAfkIntervalSec) * 1000;
  session.antiAfkTimer = setInterval(() => {
    const bot = session.bot;
    if (!bot || !bot.entity) return;
    try {
      const nextYaw = bot.entity.yaw + 0.45;
      void bot.look(nextYaw, 0, false);
      bot.setControlState('jump', true);
      setTimeout(() => {
        try {
          bot.setControlState('jump', false);
        } catch {
          // Ignore if disconnected
        }
      }, 220);
      emitLog(
        session,
        'movement',
        session.config.name,
        `§7[Anti-AFK] §fSalto y giro suave ejecutado en el servidor.`
      );
    } catch {
      // Ignore transient physics errors
    }
  }, ms);
}

function spawnMineflayerInstance(session: ManagedBotSession) {
  const cfg = session.config;
  if (session.reconnectTimer) {
    clearTimeout(session.reconnectTimer);
    session.reconnectTimer = null;
  }
  cleanupBotTimers(session);

  if (session.bot) {
    try {
      session.bot.removeAllListeners();
      session.bot.quit();
    } catch {
      // Ignore cleanup error
    }
    session.bot = null;
  }

  session.authSentForSession = false;
  emitStatus(session, 'connecting');
  emitLog(
    session,
    'system',
    'Mineflayer',
    `§7Conectando con Mineflayer a §b${cfg.host}:${cfg.port} §7(Nick: §f${cfg.name}§7 · ${
      cfg.accountType === 'premium' ? 'Premium Microsoft' : 'Offline / Cracked'
    } · v${cfg.version})...`
  );

  if (cfg.edition === 'bedrock') {
    emitLog(
      session,
      'system',
      'Mineflayer',
      `§eAviso Bedrock: Mineflayer conecta por protocolo Java/GeyserMC TCP. Si tu servidor Bedrock usa Geyser en este puerto/IP entrará directo; los puertos UDP puros sin Geyser no aceptan clientes Mineflayer.`
    );
  }

  let bot: Bot;
  try {
    bot = mineflayer.createBot({
      host: cfg.host,
      port: cfg.port,
      username: cfg.name,
      auth: cfg.accountType === 'premium' ? 'microsoft' : 'offline',
      version: cfg.version === 'Auto' || cfg.version === 'auto' ? false : cfg.version,
      respawn: false,
      hideErrors: false,
      onMsaCode: (data) => {
        emitLog(
          session,
          'auth',
          'Microsoft',
          `§e[Cuenta Premium] Abre §b${data.verification_uri} §ee introduce el código: §a§l${data.user_code}`
        );
      },
    } as Parameters<typeof mineflayer.createBot>[0]);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    emitLog(session, 'error', 'Mineflayer', `§cError al iniciar Mineflayer: ${msg}`);
    emitStatus(session, 'offline');
    return;
  }

  session.bot = bot;

  try {
    bot.loadPlugin(pathfinder);
  } catch {
    // Ignore if plugin already attached
  }

  bot.once('login', () => {
    emitLog(
      session,
      'system',
      'Mineflayer',
      `§aHandshake completado. Entrando al mundo como §f${bot.username}§a...`
    );
  });

  bot.once('spawn', () => {
    session.connectedAtMs = Date.now();

    try {
      const movements = new Movements(bot);
      bot.pathfinder.setMovements(movements);
    } catch {
      // Movements optional if version registry partial
    }

    if (cfg.authServerEnabled && cfg.authPassword && !session.authSentForSession) {
      emitStatus(session, 'authenticating');
      session.authSentForSession = true;
      setTimeout(() => {
        if (!session.bot) return;
        if (!cfg.hasRegistered) {
          bot.chat(`/register ${cfg.authPassword} ${cfg.authPassword}`);
          emitLog(
            session,
            'auth',
            cfg.name,
            `§e[Auth] Ejecutado §f/register •••••• •••••• §een el servidor.`
          );
          emitStatus(session, 'online', true);
        } else {
          bot.chat(`/login ${cfg.authPassword}`);
          emitLog(session, 'auth', cfg.name, `§e[Auth] Ejecutado §f/login •••••• §een el servidor.`);
          emitStatus(session, 'online');
        }
      }, 1200);
    } else {
      emitStatus(session, 'online');
    }

    emitLog(
      session,
      'system',
      'Mineflayer',
      `§a¡${bot.username} apareció dentro del servidor! (${Math.round(bot.entity.position.x)}, ${Math.round(
        bot.entity.position.y
      )}, ${Math.round(bot.entity.position.z)})`
    );

    setupAntiAfk(session);

    session.telemetryTimer = setInterval(() => {
      const snap = buildTelemetrySnapshot(session);
      if (snap) {
        broadcastEvent(session, 'telemetry', snap);
      }
    }, 1000);
  });

  bot.on('message', (jsonMsg) => {
    let formatted = '';
    try {
      formatted = typeof jsonMsg.toMotd === 'function' ? jsonMsg.toMotd() : jsonMsg.toString();
    } catch {
      formatted = jsonMsg.toString();
    }
    const clean = jsonMsg.toString().trim();
    if (!clean) return;

    emitLog(session, 'chat', 'Servidor', formatted || clean);

    // Smart AuthMe chat detection
    if (cfg.authServerEnabled && cfg.authPassword) {
      const lower = clean.toLowerCase();
      if (
        (lower.includes('already registered') ||
          lower.includes('ya estas registrado') ||
          lower.includes('ya estás registrado')) &&
        !cfg.hasRegistered
      ) {
        bot.chat(`/login ${cfg.authPassword}`);
        emitLog(session, 'auth', cfg.name, `§e[Auth] Cuenta existente detectada -> /login ••••••`);
        emitStatus(session, 'online', true);
      } else if (
        (lower.includes('successfully registered') || lower.includes('registrado correctamente')) &&
        !cfg.hasRegistered
      ) {
        emitStatus(session, 'online', true);
      }
    }
  });

  bot.on('chat', (username, message) => {
    if (!username || username === bot.username) return;
    const ai = cfg.aiConfig;
    if (!ai.aiEnabled) return;

    const lowerMsg = message.toLowerCase();
    const lowerBot = cfg.name.toLowerCase();

    if (ai.aiTargetMode === 'mentions' && !lowerMsg.includes(lowerBot)) {
      return;
    }
    if (
      ai.aiTargetMode === 'whitelist' &&
      !ai.aiAllowedPlayers.some((p) => p.toLowerCase() === username.toLowerCase())
    ) {
      return;
    }

    const now = Date.now();
    const minCooldownMs = Math.max(5, ai.aiCooldownSec) * 1000;
    if (session.lastAiReplyAtMs && now - session.lastAiReplyAtMs < minCooldownMs) {
      const waitSec = Math.ceil((minCooldownMs - (now - session.lastAiReplyAtMs)) / 1000);
      emitLog(
        session,
        'system',
        'IA',
        `§e[Cooldown IA] Esperando ${waitSec}s antes de responder a ${username}.`
      );
      return;
    }

    session.lastAiReplyAtMs = now;
    const recentContext = session.recentLogs
      .filter((l) => l.type === 'chat' || l.type === 'ai')
      .slice(-6)
      .map((l) => `${l.sender}: ${l.rawText.replace(/§[0-9a-fklmnor]/gi, '')}`);

    void generateAiResponse({
      botName: cfg.name,
      serverHost: cfg.host,
      edition: cfg.edition,
      playerName: username,
      message,
      model: ai.aiModel,
      customModelName: ai.aiCustomModelName,
      thinkingEnabled: ai.aiThinkingEnabled,
      systemPrompt: ai.aiSystemPrompt,
      commandPolicy: ai.aiCommandPolicy,
      allowedCommands: ai.aiAllowedCommands,
      blockedCommands: ai.aiBlockedCommands,
      recentContext,
    })
      .then((res) => {
        if (res.commandStatus === 'blocked') {
          emitLog(
            session,
            'error',
            'Firewall IA',
            `§c[Firewall IA] Comando ${res.evaluatedCommand} bloqueado: ${res.permissionReason}`
          );
        }
        if (session.bot && session.status === 'online') {
          session.bot.chat(res.finalOutput);
        }
        emitLog(session, 'ai', cfg.name, `§a<${cfg.name} · IA> §f${res.finalOutput}`);
      })
      .catch((err) => {
        emitLog(
          session,
          'error',
          'IA',
          `§c[Error IA] ${err instanceof Error ? err.message : String(err)}`
        );
      });
  });

  bot.on('death', () => {
    emitLog(session, 'error', 'Mineflayer', `§c[Muerte] §fEl bot ha muerto en el servidor.`);
    if (session.config.autoRespawn) {
      setTimeout(() => {
        if (!session.bot) return;
        try {
          session.bot.respawn();
          emitLog(
            session,
            'system',
            'Auto-Respawn',
            `§a[Auto-Respawn] §fReapareciendo automáticamente en el servidor...`
          );
        } catch {
          // Ignore respawn errors if disconnected
        }
      }, 900);
    } else {
      emitLog(
        session,
        'system',
        'Respawn Manual',
        `§e[Respawn Manual] §fModo automático desactivado. Pulsa "Respawn" en el panel para reaparecer.`
      );
    }
  });

  bot.on('kicked', (reason) => {
    let text = '';
    try {
      const parsed = JSON.parse(reason);
      text = parsed?.text || parsed?.translate || reason;
    } catch {
      text = String(reason);
    }
    emitLog(session, 'error', 'Servidor', `§cExpulsado del servidor: §f${text}`);
  });

  bot.on('error', (err) => {
    emitLog(session, 'error', 'Mineflayer', `§cError de conexión: §f${err.message}`);
  });

  bot.on('end', (reason) => {
    cleanupBotTimers(session);
    session.bot = null;
    session.connectedAtMs = 0;
    emitStatus(session, 'offline');
    emitLog(session, 'system', 'Mineflayer', `§7Desconectado (${reason || 'socket cerrado'}).`);

    if (!session.manualDisconnect && session.config.mode247) {
      emitLog(
        session,
        'system',
        '24/7',
        `§eModo 24/7 activo: reconectando automáticamente en 5 segundos...`
      );
      session.reconnectTimer = setTimeout(() => {
        if (!session.manualDisconnect) {
          spawnMineflayerInstance(session);
        }
      }, 5000);
    }
  });
}

export function startBotSession(config: BotStartConfig) {
  const session = getOrCreateSession(config.botId, config);
  session.config = config;
  session.manualDisconnect = false;
  spawnMineflayerInstance(session);
  return { status: session.status };
}

export function stopBotSession(botId: string) {
  const session = sessions.get(botId);
  if (!session) return { status: 'offline' };

  session.manualDisconnect = true;
  if (session.reconnectTimer) {
    clearTimeout(session.reconnectTimer);
    session.reconnectTimer = null;
  }
  cleanupBotTimers(session);

  if (session.bot) {
    try {
      session.bot.quit('Desconectado por el operador');
    } catch {
      // Ignore quit error
    }
    session.bot = null;
  }
  session.connectedAtMs = 0;
  emitStatus(session, 'offline');
  emitLog(session, 'system', 'Mineflayer', `§cBot desconectado manualmente.`);
  return { status: 'offline' };
}

export function updateBotAiRuntimeConfig(botId: string, aiConfig: AiRuntimeConfig) {
  const session = sessions.get(botId);
  if (session) {
    session.config.aiConfig = aiConfig;
  }
}

export function updateBotControlRuntimeConfig(
  botId: string,
  updates: {
    antiAfkEnabled?: boolean;
    antiAfkIntervalSec?: number;
    autoRespawn?: boolean;
    hasRegistered?: boolean;
  }
) {
  const session = sessions.get(botId);
  if (!session) return;
  if (typeof updates.antiAfkEnabled === 'boolean') {
    session.config.antiAfkEnabled = updates.antiAfkEnabled;
  }
  if (typeof updates.antiAfkIntervalSec === 'number') {
    session.config.antiAfkIntervalSec = updates.antiAfkIntervalSec;
  }
  if (typeof updates.autoRespawn === 'boolean') {
    session.config.autoRespawn = updates.autoRespawn;
  }
  if (typeof updates.hasRegistered === 'boolean') {
    session.config.hasRegistered = updates.hasRegistered;
  }
  setupAntiAfk(session);
}

export function sendBotChatOrCommand(botId: string, text: string) {
  const session = sessions.get(botId);
  if (!session || !session.bot || session.status === 'offline') {
    throw new Error('El bot no está conectado al servidor en este momento.');
  }
  session.bot.chat(text);
  const isCmd = text.startsWith('/');
  emitLog(
    session,
    isCmd ? 'command' : 'chat',
    session.config.name,
    isCmd ? `§d[CMD] §f${text}` : `§a<${session.config.name}> §f${text}`
  );
}

export async function controlBotAction(
  botId: string,
  payload: {
    action: string;
    direction?: 'forward' | 'back' | 'left' | 'right';
    enabled?: boolean;
    yaw?: number;
    pitch?: number;
    x?: number;
    y?: number;
    z?: number;
    playerName?: string;
    slot?: number;
  }
) {
  const session = sessions.get(botId);
  if (!session || !session.bot || session.status === 'offline') {
    throw new Error('Conecta el bot primero para ejecutar acciones en el servidor.');
  }
  const bot = session.bot;

  switch (payload.action) {
    case 'move': {
      const dir = payload.direction || 'forward';
      bot.setControlState(dir, true);
      setTimeout(() => {
        try {
          bot.setControlState(dir, false);
        } catch {
          // Ignore
        }
      }, 450);
      emitLog(session, 'movement', session.config.name, `§9[Mov] §fPaso hacia ${dir}`);
      break;
    }
    case 'jump': {
      bot.setControlState('jump', true);
      setTimeout(() => {
        try {
          bot.setControlState('jump', false);
        } catch {
          // Ignore
        }
      }, 250);
      emitLog(session, 'movement', session.config.name, `§9[Mov] §fSalto ejecutado`);
      break;
    }
    case 'sneak': {
      const next = typeof payload.enabled === 'boolean' ? payload.enabled : !bot.getControlState('sneak');
      bot.setControlState('sneak', next);
      emitLog(
        session,
        'movement',
        session.config.name,
        `§9[Mov] §fSneak ${next ? 'activado' : 'desactivado'}`
      );
      break;
    }
    case 'sprint': {
      const next =
        typeof payload.enabled === 'boolean' ? payload.enabled : !bot.getControlState('sprint');
      bot.setControlState('sprint', next);
      emitLog(
        session,
        'movement',
        session.config.name,
        `§9[Mov] §fSprint ${next ? 'activado' : 'desactivado'}`
      );
      break;
    }
    case 'look': {
      const yawRad = ((payload.yaw ?? 0) * Math.PI) / 180;
      const pitchRad = ((payload.pitch ?? 0) * Math.PI) / 180;
      await bot.look(yawRad, pitchRad, true);
      break;
    }
    case 'pathfind': {
      const tx = Number(payload.x ?? 0);
      const ty = Number(payload.y ?? 64);
      const tz = Number(payload.z ?? 0);
      bot.pathfinder.setGoal(new goals.GoalNear(tx, ty, tz, 1));
      emitLog(
        session,
        'movement',
        session.config.name,
        `§9[Pathfinder] §fCaminando hacia ${tx}, ${ty}, ${tz}`
      );
      break;
    }
    case 'follow': {
      const targetName = (payload.playerName || '').trim();
      const target = bot.players[targetName];
      if (!target || !target.entity) {
        throw new Error(`No veo al jugador "${targetName}" dentro del rango visible del bot.`);
      }
      bot.pathfinder.setGoal(new goals.GoalFollow(target.entity, 2), true);
      emitLog(
        session,
        'movement',
        session.config.name,
        `§9[Pathfinder] §fSiguiendo a §b${targetName}`
      );
      break;
    }
    case 'hotbar': {
      const slot = Math.max(0, Math.min(8, Number(payload.slot ?? 0)));
      bot.setQuickBarSlot(slot);
      emitLog(session, 'movement', session.config.name, `§7Slot ${slot + 1} seleccionado`);
      break;
    }
    case 'attack': {
      bot.swingArm('right', false);
      const nearest = bot.nearestEntity();
      if (nearest && bot.entity.position.distanceTo(nearest.position) <= 4.2) {
        bot.attack(nearest);
        emitLog(session, 'movement', session.config.name, `§e[Manual] §fAtacó entidad cercana`);
      } else {
        emitLog(session, 'movement', session.config.name, `§e[Manual] §fGolpe al aire / brazo`);
      }
      break;
    }
    case 'use': {
      bot.activateItem();
      emitLog(session, 'movement', session.config.name, `§e[Manual] §fUsar ítem en mano`);
      break;
    }
    case 'drop': {
      if (bot.heldItem) {
        await bot.tossStack(bot.heldItem);
        emitLog(
          session,
          'movement',
          session.config.name,
          `§e[Manual] §fSoltó ${bot.heldItem.displayName}`
        );
      } else {
        emitLog(session, 'movement', session.config.name, `§7Mano vacía, nada que soltar`);
      }
      break;
    }
    case 'swap': {
      if (bot.heldItem) {
        await bot.equip(bot.heldItem, 'off-hand');
        emitLog(
          session,
          'movement',
          session.config.name,
          `§e[Manual] §fMovió ítem a mano secundaria`
        );
      }
      break;
    }
    case 'eat': {
      const foodItem = bot.inventory.items().find((i) =>
        ['bread', 'apple', 'cooked_beef', 'cooked_porkchop', 'golden_apple', 'carrot', 'baked_potato'].includes(
          i.name
        )
      );
      if (!foodItem) {
        throw new Error('No hay comida disponible en el inventario del bot.');
      }
      await bot.equip(foodItem, 'hand');
      await bot.consume();
      emitLog(
        session,
        'movement',
        session.config.name,
        `§e[Manual] §fComió ${foodItem.displayName}`
      );
      break;
    }
    case 'respawn': {
      bot.respawn();
      emitLog(session, 'movement', session.config.name, `§e[Manual] §fRespawn solicitado`);
      break;
    }
    default:
      throw new Error(`Acción desconocida: ${payload.action}`);
  }
}

export function subscribeBotEvents(botId: string, res: Response) {
  const session = getOrCreateSession(botId);

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });

  session.subscribers.add(res);

  // Send initial snapshot
  res.write(
    `event: init\ndata: ${JSON.stringify({
      status: session.status,
      hasRegistered: session.config.hasRegistered,
      recentLogs: session.recentLogs,
      telemetry: buildTelemetrySnapshot(session),
    })}\n\n`
  );

  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
    }
  }, 15000);

  res.on('close', () => {
    clearInterval(keepAlive);
    session.subscribers.delete(res);
  });
}
