import 'dotenv/config';
import express from 'express';
import net from 'node:net';
import dgram from 'node:dgram';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  controlBotAction,
  generateAiResponse,
  sendBotChatOrCommand,
  startBotSession,
  stopBotSession,
  subscribeBotEvents,
  updateBotAiRuntimeConfig,
  updateBotControlRuntimeConfig,
  type AiRuntimeConfig,
  type BotStartConfig,
} from './server/botManager.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

function encodeVarInt(value: number): Buffer {
  const bytes: number[] = [];
  let val = value >>> 0;
  while (true) {
    if ((val & ~0x7f) === 0) {
      bytes.push(val);
      break;
    }
    bytes.push((val & 0x7f) | 0x80);
    val >>>= 7;
  }
  return Buffer.from(bytes);
}

function readVarInt(buffer: Buffer, offset: number): { value: number; bytesRead: number } | null {
  let numRead = 0;
  let result = 0;
  let read: number;
  do {
    if (offset + numRead >= buffer.length) {
      return null;
    }
    read = buffer[offset + numRead];
    const value = read & 0x7f;
    result |= value << (7 * numRead);
    numRead++;
    if (numRead > 5) {
      throw new Error('VarInt too big');
    }
  } while ((read & 0x80) !== 0);

  return { value: result, bytesRead: numRead };
}

function extractDescriptionText(desc: unknown): string {
  if (typeof desc === 'string') return desc;
  if (desc && typeof desc === 'object') {
    const obj = desc as { text?: string; extra?: unknown[] };
    let out = typeof obj.text === 'string' ? obj.text : '';
    if (Array.isArray(obj.extra)) {
      for (const item of obj.extra) {
        out += extractDescriptionText(item);
      }
    }
    return out;
  }
  return '';
}

function pingJavaServer(host: string, port: number): Promise<{
  reachable: boolean;
  latencyMs: number;
  version?: string;
  playersOnline?: number;
  playersMax?: number;
  motd?: string;
  error?: string;
}> {
  return new Promise((resolve) => {
    const start = Date.now();
    const socket = net.createConnection({ host, port });
    let settled = false;
    const chunks: Buffer[] = [];

    const finish = (payload: {
      reachable: boolean;
      latencyMs: number;
      version?: string;
      playersOnline?: number;
      playersMax?: number;
      motd?: string;
      error?: string;
    }) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(payload);
    };

    socket.setTimeout(3500);

    socket.on('connect', () => {
      try {
        const hostBuf = Buffer.from(host, 'utf8');
        const portBuf = Buffer.alloc(2);
        portBuf.writeUInt16BE(port, 0);

        const handshakeData = Buffer.concat([
          encodeVarInt(0x00),
          encodeVarInt(765),
          encodeVarInt(hostBuf.length),
          hostBuf,
          portBuf,
          encodeVarInt(1),
        ]);

        const handshakePacket = Buffer.concat([
          encodeVarInt(handshakeData.length),
          handshakeData,
        ]);

        const statusRequestPacket = Buffer.from([0x01, 0x00]);
        socket.write(Buffer.concat([handshakePacket, statusRequestPacket]));
      } catch (err) {
        finish({
          reachable: false,
          latencyMs: Date.now() - start,
          error: err instanceof Error ? err.message : 'Error encoding handshake',
        });
      }
    });

    socket.on('data', (chunk: Buffer) => {
      chunks.push(chunk);
      const combined = Buffer.concat(chunks);
      try {
        const packetLen = readVarInt(combined, 0);
        if (!packetLen) return;
        const totalExpected = packetLen.bytesRead + packetLen.value;
        if (combined.length < totalExpected) return;

        let offset = packetLen.bytesRead;
        const packetId = readVarInt(combined, offset);
        if (!packetId) return;
        offset += packetId.bytesRead;

        if (packetId.value !== 0x00) {
          finish({
            reachable: false,
            latencyMs: Date.now() - start,
            error: `Unexpected packet ID: ${packetId.value}`,
          });
          return;
        }

        const strLen = readVarInt(combined, offset);
        if (!strLen) return;
        offset += strLen.bytesRead;

        const jsonStr = combined.subarray(offset, offset + strLen.value).toString('utf8');
        const parsed = JSON.parse(jsonStr) as {
          version?: { name?: string };
          players?: { online?: number; max?: number };
          description?: unknown;
        };

        finish({
          reachable: true,
          latencyMs: Date.now() - start,
          version: parsed.version?.name || 'Java Server',
          playersOnline: parsed.players?.online ?? 0,
          playersMax: parsed.players?.max ?? 0,
          motd: extractDescriptionText(parsed.description) || 'Minecraft Server',
        });
      } catch {
        // Wait for remaining chunks
      }
    });

    socket.on('timeout', () => {
      finish({
        reachable: false,
        latencyMs: Date.now() - start,
        error: 'Tiempo de espera agotado (3.5s)',
      });
    });

    socket.on('error', (err) => {
      finish({
        reachable: false,
        latencyMs: Date.now() - start,
        error: err.message || 'No se pudo conectar al servidor Java',
      });
    });
  });
}

function pingBedrockServer(host: string, port: number): Promise<{
  reachable: boolean;
  latencyMs: number;
  version?: string;
  playersOnline?: number;
  playersMax?: number;
  motd?: string;
  error?: string;
}> {
  return new Promise((resolve) => {
    const start = Date.now();
    const client = dgram.createSocket('udp4');
    let settled = false;

    const finish = (payload: {
      reachable: boolean;
      latencyMs: number;
      version?: string;
      playersOnline?: number;
      playersMax?: number;
      motd?: string;
      error?: string;
    }) => {
      if (settled) return;
      settled = true;
      try {
        client.close();
      } catch {
        // Ignore close error
      }
      resolve(payload);
    };

    const timer = setTimeout(() => {
      finish({
        reachable: false,
        latencyMs: Date.now() - start,
        error: 'Tiempo de espera UDP agotado (3.5s)',
      });
    }, 3500);

    const magic = Buffer.from('00ffff00fefefefefdfdfdfd12345678', 'hex');
    const packet = Buffer.alloc(1 + 8 + 16 + 8);
    packet.writeUInt8(0x01, 0);
    packet.writeBigInt64BE(BigInt(Date.now()), 1);
    magic.copy(packet, 9);
    packet.writeBigInt64BE(BigInt(987654321), 25);

    client.on('message', (msg) => {
      clearTimeout(timer);
      if (msg.length > 35 && msg[0] === 0x1c) {
        const strLen = msg.readUInt16BE(33);
        const serverId = msg.subarray(35, 35 + strLen).toString('utf8');
        const parts = serverId.split(';');
        finish({
          reachable: true,
          latencyMs: Date.now() - start,
          motd: parts[1] || 'Bedrock Server',
          version: parts[3] || 'Bedrock',
          playersOnline: Number(parts[4]) || 0,
          playersMax: Number(parts[5]) || 0,
        });
      } else {
        finish({
          reachable: true,
          latencyMs: Date.now() - start,
          motd: 'Bedrock Server Online',
          version: 'Bedrock',
        });
      }
    });

    client.on('error', (err) => {
      clearTimeout(timer);
      finish({
        reachable: false,
        latencyMs: Date.now() - start,
        error: err.message || 'Error UDP Bedrock',
      });
    });

    client.send(packet, port, host, (err) => {
      if (err) {
        clearTimeout(timer);
        finish({
          reachable: false,
          latencyMs: Date.now() - start,
          error: err.message,
        });
      }
    });
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/mc/ping', async (req, res) => {
    const body = req.body as { host?: string; port?: number; edition?: string };
    const host = (body.host || '').trim();
    const edition = body.edition === 'bedrock' ? 'bedrock' : 'java';
    const port = Number(body.port) || (edition === 'bedrock' ? 19132 : 25565);

    if (!host || host.length > 128 || /\s/.test(host)) {
      res.status(400).json({ reachable: false, error: 'Host de servidor inválido.' });
      return;
    }

    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      res.status(400).json({ reachable: false, error: 'Puerto inválido (1-65535).' });
      return;
    }

    try {
      const result =
        edition === 'bedrock'
          ? await pingBedrockServer(host, port)
          : await pingJavaServer(host, port);
      res.json(result);
    } catch (err) {
      res.status(500).json({
        reachable: false,
        latencyMs: 0,
        error: err instanceof Error ? err.message : 'Error interno al hacer ping al servidor',
      });
    }
  });

  // Real-time Mineflayer SSE events stream
  app.get('/api/bots/:botId/events', (req, res) => {
    subscribeBotEvents(req.params.botId, res);
  });

  // Connect real Mineflayer bot
  app.post('/api/bots/:botId/connect', (req, res) => {
    const body = req.body as Partial<BotStartConfig>;
    if (!body.host || !body.name) {
      res.status(400).json({ error: 'Falta host o nombre del bot.' });
      return;
    }
    const config: BotStartConfig = {
      botId: req.params.botId,
      name: body.name,
      host: body.host,
      port: Number(body.port) || 25565,
      version: body.version || '1.21.4',
      edition: body.edition === 'bedrock' ? 'bedrock' : 'java',
      accountType: body.accountType === 'premium' ? 'premium' : 'cracked',
      mode247: Boolean(body.mode247),
      authServerEnabled: Boolean(body.authServerEnabled),
      authPassword: body.authPassword || '',
      hasRegistered: Boolean(body.hasRegistered),
      antiAfkEnabled: Boolean(body.antiAfkEnabled),
      antiAfkIntervalSec: Number(body.antiAfkIntervalSec) || 30,
      autoRespawn: body.autoRespawn !== false,
      aiConfig: body.aiConfig || {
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
    };
    const result = startBotSession(config);
    res.json(result);
  });

  // Disconnect Mineflayer bot
  app.post('/api/bots/:botId/disconnect', (req, res) => {
    const result = stopBotSession(req.params.botId);
    res.json(result);
  });

  // Send live chat or command into Minecraft server
  app.post('/api/bots/:botId/chat', (req, res) => {
    const { text } = req.body as { text?: string };
    if (!text || !text.trim()) {
      res.status(400).json({ error: 'Mensaje vacío.' });
      return;
    }
    try {
      sendBotChatOrCommand(req.params.botId, text.trim());
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'No se pudo enviar al chat del servidor.',
      });
    }
  });

  // Execute live movement, pathfinder, hotbar, or manual action
  app.post('/api/bots/:botId/control', async (req, res) => {
    try {
      await controlBotAction(req.params.botId, req.body);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'No se pudo ejecutar la acción.',
      });
    }
  });

  // Sync AI config to running bot session
  app.post('/api/bots/:botId/ai-config', (req, res) => {
    updateBotAiRuntimeConfig(req.params.botId, req.body as AiRuntimeConfig);
    res.json({ ok: true });
  });

  // Sync Anti-AFK / hasRegistered to running bot session
  app.post('/api/bots/:botId/control-config', (req, res) => {
    updateBotControlRuntimeConfig(req.params.botId, req.body);
    res.json({ ok: true });
  });

  app.post('/api/ai/respond', async (req, res) => {
    const body = req.body as {
      botName?: string;
      serverHost?: string;
      edition?: string;
      playerName?: string;
      message?: string;
      model?: string;
      customModelName?: string;
      thinkingEnabled?: boolean;
      systemPrompt?: string;
      commandPolicy?: string;
      allowedCommands?: string[];
      blockedCommands?: string[];
      recentContext?: string[];
    };

    const playerName = (body.playerName || 'Jugador').slice(0, 32);
    const message = (body.message || '').trim().slice(0, 500);
    if (!message) {
      res.status(400).json({ error: 'El mensaje del jugador no puede estar vacío.' });
      return;
    }

    try {
      const result = await generateAiResponse({
        botName: (body.botName || 'Bot').slice(0, 16),
        serverHost: body.serverHost || 'servidor',
        edition: body.edition || 'java',
        playerName,
        message,
        model: body.model || 'gemini-4-carbon',
        customModelName: body.customModelName || '',
        thinkingEnabled: Boolean(body.thinkingEnabled),
        systemPrompt: body.systemPrompt || '',
        commandPolicy: body.commandPolicy || 'safe_only',
        allowedCommands: Array.isArray(body.allowedCommands) ? body.allowedCommands : [],
        blockedCommands: Array.isArray(body.blockedCommands) ? body.blockedCommands : [],
        recentContext: Array.isArray(body.recentContext) ? body.recentContext : [],
      });
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isQuotaOrPaid =
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('429') ||
        msg.includes('PERMISSION_DENIED') ||
        msg.includes('403');

      res.status(isQuotaOrPaid ? 403 : 502).json({
        error: isQuotaOrPaid
          ? `El modelo solicitado requiere una clave de API de pago o excedió la cuota gratuita. Selecciona "gemini-4-hydrogen" o configura una clave con facturación en Settings > Secrets.`
          : `Error al consultar Gemini: ${msg}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VoxelOps server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
