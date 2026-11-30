import type { Timestamp } from 'firebase/firestore';

export type ServerEdition = 'java' | 'bedrock';
export type AccountType = 'cracked' | 'premium';
export type BotStatus = 'offline' | 'connecting' | 'authenticating' | 'online';
export type AiTargetMode = 'all' | 'mentions' | 'whitelist';
export type AiCommandPolicy = 'chat_only' | 'safe_only' | 'custom';
export type LogType = 'chat' | 'system' | 'auth' | 'movement' | 'ai' | 'command' | 'error';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  preferredHandle?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface MinecraftBot {
  id: string;
  ownerId: string;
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
  status: BotStatus;
  antiAfkEnabled: boolean;
  antiAfkIntervalSec: number;
  autoRespawn?: boolean;
  manualMode: boolean;
  aiEnabled: boolean;
  aiModel: string;
  aiCustomModelName: string;
  aiThinkingEnabled: boolean;
  aiCooldownSec: number;
  aiTargetMode: AiTargetMode;
  aiAllowedPlayers: string[];
  aiSystemPrompt: string;
  aiCommandPolicy: AiCommandPolicy;
  aiAllowedCommands: string[];
  aiBlockedCommands: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface BotLogEntry {
  id: string;
  ownerId: string;
  type: LogType;
  sender: string;
  rawText: string;
  cleanText: string;
  createdAt: Timestamp | null;
  localTimestamp?: string;
}

export interface BotTelemetry {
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

export interface ServerPingResult {
  reachable: boolean;
  latencyMs: number;
  version?: string;
  playersOnline?: number;
  playersMax?: number;
  motd?: string;
  error?: string;
}

export interface BotMacro {
  id: string;
  label: string;
  command: string;
  intervalSec: number;
  enabled: boolean;
}
