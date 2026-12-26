import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

/** The rate can change while running, e.g. when a headset is plugged in. */
export type OnSamples = (samples: Float32Array, sampleRate: number) => void;

export interface Mic {
  /** Rejects when the permission is denied. */
  start(onSamples: OnSamples): Promise<void>;
  stop(): Promise<void>;
}

interface NativeMicPlugin {
  start(): Promise<void>;
  stop(): Promise<void>;
  addListener(event: 'audio', cb: (e: { data: string; sampleRate: number }) => void): Promise<PluginListenerHandle>;
}

/** Raw microphone through the platform APIs, without voice processing. */
class NativeMic implements Mic {
  private plugin = registerPlugin<NativeMicPlugin>('Mic');
  private listener: PluginListenerHandle | null = null;

  async start(onSamples: OnSamples): Promise<void> {
    await this.listener?.remove();
    this.listener = await this.plugin.addListener('audio', (e) => onSamples(decode(e.data), e.sampleRate));
    await this.plugin.start();
  }

  async stop(): Promise<void> {
    await this.plugin.stop();
    await this.listener?.remove();
    this.listener = null;
  }
}

/** Base64 of 16 bit little endian PCM. */
export function decode(data: string): Float32Array {
  const bytes = atob(data);
  const out = new Float32Array(bytes.length >> 1);
  for (let i = 0; i < out.length; i++) {
    const v = bytes.charCodeAt(2 * i) | (bytes.charCodeAt(2 * i + 1) << 8);
    out[i] = (v >= 32768 ? v - 65536 : v) / 32768;
  }
  return out;
}

class WebMic implements Mic {
  private context: AudioContext | null = null;
  private stream: MediaStream | null = null;

  async start(onSamples: OnSamples): Promise<void> {
    await this.stop();
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
    });
    const context = (this.context = new AudioContext({ latencyHint: 'interactive' }));
    await context.audioWorklet.addModule('./capture-worklet.js');
    const node = new AudioWorkletNode(context, 'capture', { numberOfOutputs: 0 });
    node.port.onmessage = (e: MessageEvent<Float32Array>) => onSamples(e.data, context.sampleRate);
    context.createMediaStreamSource(this.stream).connect(node);
    await context.resume();
  }

  async stop(): Promise<void> {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    await this.context?.close();
    this.context = null;
  }
}

export const mic: Mic = Capacitor.isNativePlatform() ? new NativeMic() : new WebMic();
export const canAutoStart = Capacitor.isNativePlatform();
