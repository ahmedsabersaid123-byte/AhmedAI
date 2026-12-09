import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';

export interface NativeLlamaStatus {
  supported: boolean;
  reason?: string;
  modelInstalled: boolean;
  modelName?: string;
  modelSizeBytes: number;
  loaded: boolean;
  contextSize: number;
  busy: boolean;
}

export interface NativeChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface NativeGenerateOptions {
  requestId: string;
  messages: NativeChatMessage[];
  maxTokens: number;
  temperature: number;
  topP: number;
  topK: number;
  repeatPenalty: number;
}

export interface NativeGenerateResult {
  text: string;
  finishReason: 'stop' | 'length' | 'cancelled';
  stats: string;
}

export interface AhmedLlamaPlugin {
  getStatus(): Promise<NativeLlamaStatus>;
  pickModelFile(): Promise<{ uri: string }>;
  importModel(options: { uri: string }): Promise<{ name: string; sizeBytes: number }>;
  loadModel(options?: { contextSize?: number; threads?: number }): Promise<{ contextSize: number; info: string }>;
  unloadModel(): Promise<void>;
  deleteModel(): Promise<void>;
  generate(options: NativeGenerateOptions): Promise<NativeGenerateResult>;
  cancel(options: { requestId: string }): Promise<void>;
  addListener(
    eventName: 'token',
    listener: (event: { requestId: string; text: string }) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'modelCopyProgress',
    listener: (event: { copied: number; total: number }) => void
  ): Promise<PluginListenerHandle>;
}

export const AhmedLlama = registerPlugin<AhmedLlamaPlugin>('AhmedLlama');

/** True inside the Android APK (Capacitor); false in the browser / Vite dev server. */
export const isNativeApp = (): boolean => Capacitor.isNativePlatform();
