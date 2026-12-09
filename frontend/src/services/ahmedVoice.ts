import { registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';

export interface AhmedVoiceStatus {
  offlineRecognitionAvailable: boolean;
  offlineArabicTtsAvailable: boolean;
  ready: boolean;
}

export interface AhmedVoicePlugin {
  getStatus(): Promise<AhmedVoiceStatus>;
  startListening(): Promise<{ started: boolean; offline: boolean }>;
  stopListening(): Promise<void>;
  speak(options: { text: string }): Promise<{ started: boolean; offline: boolean }>;
  stopSpeaking(): Promise<void>;
  addListener(
    eventName: 'speechResult',
    listener: (event: { text: string; isFinal: boolean }) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'speechError',
    listener: (event: { message: string; code: number }) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'speechStatus',
    listener: (event: { state: 'listening' | 'processing' | 'idle' }) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'ttsStatus',
    listener: (event: { state: 'speaking' | 'idle' }) => void
  ): Promise<PluginListenerHandle>;
}

export const AhmedVoice = registerPlugin<AhmedVoicePlugin>('AhmedVoice');
