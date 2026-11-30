import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AiCommandPolicy,
  AiTargetMode,
  BotLogEntry,
  BotStatus,
  LogType,
  MinecraftBot,
  ServerEdition,
  AccountType,
  UserProfile,
} from '../types/bot';
import { stripMinecraftColors } from '../utils/mcColors';

export interface CreateBotPayload {
  name: string;
  edition: ServerEdition;
  accountType: AccountType;
  mode247: boolean;
  serverHost: string;
  serverPort: number;
  version: string;
  authServerEnabled: boolean;
  authPassword: string;
  hasRegistered: boolean;
  autoRespawn?: boolean;
}

let upsertQueue: Promise<void> = Promise.resolve();

export async function upsertUserProfile(preferredHandle?: string): Promise<void> {
  const task = upsertQueue.then(async () => {
    const user = auth.currentUser;
    if (!user) return;
    const path = `users/${user.uid}`;
    const ref = doc(db, 'users', user.uid);

    try {
      const snap = await getDoc(ref);
      const cleanHandle = (preferredHandle || '').trim().slice(0, 32);

      if (!snap.exists()) {
        await setDoc(ref, {
          uid: user.uid,
          displayName: (user.displayName || 'Operador').slice(0, 64),
          email: (user.email || 'user@example.com').slice(0, 160),
          preferredHandle: cleanHandle,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (cleanHandle && snap.data()?.preferredHandle !== cleanHandle) {
        await updateDoc(ref, {
          displayName: (user.displayName || snap.data().displayName || 'Operador').slice(0, 64),
          preferredHandle: cleanHandle,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  });

  upsertQueue = task.catch(() => undefined);
  return task;
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserProfile) : null);
    },
    (error) => handleFirestoreError(error, OperationType.GET, path)
  );
}

export function subscribeUserBots(
  uid: string,
  onData: (bots: MinecraftBot[]) => void
): Unsubscribe {
  const path = 'bots';
  const q = query(collection(db, 'bots'), where('ownerId', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const bots: MinecraftBot[] = snapshot.docs
        .map((d) => ({
          ...(d.data() as Omit<MinecraftBot, 'id'>),
          id: d.id,
        }))
        .sort((a, b) => {
          const ta = a.createdAt && typeof a.createdAt.toMillis === 'function' ? a.createdAt.toMillis() : 0;
          const tb = b.createdAt && typeof b.createdAt.toMillis === 'function' ? b.createdAt.toMillis() : 0;
          return tb - ta;
        });
      onData(bots);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function createBot(payload: CreateBotPayload): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Debes iniciar sesión para crear un bot.');

  const cleanName = payload.name.trim().replace(/[^a-zA-Z0-9_]/g, '').slice(0, 16);
  if (cleanName.length < 3) {
    throw new Error('El nombre del bot debe tener entre 3 y 16 caracteres válidos (letras, números o _).');
  }

  const cleanHost = payload.serverHost.trim().slice(0, 128);
  if (!cleanHost) {
    throw new Error('Debes ingresar la IP o dominio del servidor.');
  }

  const port = Math.max(1, Math.min(65535, Math.floor(Number(payload.serverPort) || 25565)));
  const path = 'bots';

  try {
    const docRef = await addDoc(collection(db, 'bots'), {
      ownerId: user.uid,
      name: cleanName,
      edition: payload.edition,
      accountType: payload.accountType,
      mode247: Boolean(payload.mode247),
      serverHost: cleanHost,
      serverPort: port,
      version: (payload.version || '1.21.4').trim().slice(0, 24),
      authServerEnabled: Boolean(payload.authServerEnabled),
      authPassword: (payload.authPassword || '').slice(0, 64),
      hasRegistered: Boolean(payload.hasRegistered),
      status: 'offline' as BotStatus,
      antiAfkEnabled: true,
      antiAfkIntervalSec: 30,
      autoRespawn: payload.autoRespawn !== false,
      manualMode: false,
      aiEnabled: false,
      aiModel: 'gemini-4-carbon',
      aiCustomModelName: '',
      aiThinkingEnabled: true,
      aiCooldownSec: 10,
      aiTargetMode: 'mentions' as AiTargetMode,
      aiAllowedPlayers: [],
      aiSystemPrompt:
        'Eres un jugador amigable y útil dentro del servidor. Responde de forma concisa y natural en español.',
      aiCommandPolicy: 'safe_only' as AiCommandPolicy,
      aiAllowedCommands: ['/msg', '/tell', '/r', '/tpa', '/home', '/spawn'],
      aiBlockedCommands: ['/op', '/deop', '/ban', '/kick', '/give', '/gamemode', '/kill', '/stop'],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBotConnectionState(
  botId: string,
  updates: { status?: BotStatus; hasRegistered?: boolean }
): Promise<void> {
  const path = `bots/${botId}`;
  try {
    await updateDoc(doc(db, 'bots', botId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateBotControlSettings(
  botId: string,
  updates: {
    manualMode?: boolean;
    antiAfkEnabled?: boolean;
    antiAfkIntervalSec?: number;
    autoRespawn?: boolean;
  }
): Promise<void> {
  const path = `bots/${botId}`;
  const cleanUpdates = { ...updates };
  if (typeof cleanUpdates.antiAfkIntervalSec === 'number') {
    cleanUpdates.antiAfkIntervalSec = Math.max(5, Math.min(300, Math.round(cleanUpdates.antiAfkIntervalSec)));
  }
  try {
    await updateDoc(doc(db, 'bots', botId), {
      ...cleanUpdates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateBotAiSettings(
  botId: string,
  updates: {
    aiEnabled?: boolean;
    aiModel?: string;
    aiCustomModelName?: string;
    aiThinkingEnabled?: boolean;
    aiCooldownSec?: number;
    aiTargetMode?: AiTargetMode;
    aiAllowedPlayers?: string[];
    aiSystemPrompt?: string;
    aiCommandPolicy?: AiCommandPolicy;
    aiAllowedCommands?: string[];
    aiBlockedCommands?: string[];
  }
): Promise<void> {
  const path = `bots/${botId}`;
  const clean = { ...updates };
  if (typeof clean.aiCooldownSec === 'number') {
    clean.aiCooldownSec = Math.max(5, Math.min(600, Math.round(clean.aiCooldownSec)));
  }
  if (clean.aiAllowedPlayers) {
    clean.aiAllowedPlayers = clean.aiAllowedPlayers
      .map((p) => p.trim().slice(0, 16))
      .filter(Boolean)
      .slice(0, 30);
  }
  if (clean.aiAllowedCommands) {
    clean.aiAllowedCommands = clean.aiAllowedCommands
      .map((c) => c.trim().toLowerCase().slice(0, 32))
      .filter(Boolean)
      .slice(0, 30);
  }
  if (clean.aiBlockedCommands) {
    clean.aiBlockedCommands = clean.aiBlockedCommands
      .map((c) => c.trim().toLowerCase().slice(0, 32))
      .filter(Boolean)
      .slice(0, 30);
  }
  if (typeof clean.aiSystemPrompt === 'string') {
    clean.aiSystemPrompt = clean.aiSystemPrompt.slice(0, 1000);
  }
  if (typeof clean.aiCustomModelName === 'string') {
    clean.aiCustomModelName = clean.aiCustomModelName.slice(0, 80);
  }

  try {
    await updateDoc(doc(db, 'bots', botId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateBotGeneralConfig(
  botId: string,
  updates: Partial<CreateBotPayload>
): Promise<void> {
  const path = `bots/${botId}`;
  const clean = { ...updates };
  if (typeof clean.serverPort === 'number') {
    clean.serverPort = Math.max(1, Math.min(65535, Math.round(clean.serverPort)));
  }
  try {
    await updateDoc(doc(db, 'bots', botId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBot(botId: string): Promise<void> {
  const path = `bots/${botId}`;
  try {
    await deleteDoc(doc(db, 'bots', botId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeBotLogs(
  botId: string,
  uid: string,
  onData: (logs: BotLogEntry[]) => void
): Unsubscribe {
  const path = `bots/${botId}/logs`;
  const q = query(
    collection(db, 'bots', botId, 'logs'),
    where('ownerId', '==', uid),
    limit(150)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const entries: BotLogEntry[] = snapshot.docs
        .map((d) => ({
          ...(d.data() as Omit<BotLogEntry, 'id'>),
          id: d.id,
        }))
        .sort((a, b) => {
          const ta =
            a.createdAt && typeof a.createdAt.toMillis === 'function'
              ? a.createdAt.toMillis()
              : Number.MAX_SAFE_INTEGER;
          const tb =
            b.createdAt && typeof b.createdAt.toMillis === 'function'
              ? b.createdAt.toMillis()
              : Number.MAX_SAFE_INTEGER;
          return ta - tb;
        });
      onData(entries);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function addBotLog(
  botId: string,
  type: LogType,
  sender: string,
  rawText: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = `bots/${botId}/logs`;
  const safeRaw = (rawText || ' ').slice(0, 500);
  const safeClean = (stripMinecraftColors(safeRaw) || safeRaw).slice(0, 500);

  try {
    await addDoc(collection(db, 'bots', botId, 'logs'), {
      ownerId: user.uid,
      type,
      sender: sender.slice(0, 32),
      rawText: safeRaw,
      cleanText: safeClean,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
