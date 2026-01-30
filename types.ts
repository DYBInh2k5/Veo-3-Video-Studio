
export enum VeoModel {
  FAST = 'veo-3.1-fast-generate-preview',
  HQ = 'veo-3.1-generate-preview'
}

export type AspectRatio = '16:9' | '9:16';
export type Resolution = '720p' | '1080p';

export interface VideoGenerationRef {
  id: string;
  prompt: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  videoUri?: string;
  progressMessage?: string;
  model: VeoModel;
  error?: string;
  createdAt: number;
}

export interface GenerationSettings {
  model: VeoModel;
  aspectRatio: AspectRatio;
  resolution: Resolution;
  prompt: string;
}

// Fix: Define AIStudio interface to match environmental requirements and prevent type mismatch errors
export interface AIStudio {
  hasSelectedApiKey: () => Promise<boolean>;
  openSelectKey: () => Promise<void>;
}

declare global {
  interface Window {
    aistudio: AIStudio;
  }
}