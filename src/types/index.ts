import { RefObject } from 'react';

export type AudioSource = {
  blob: Blob;
  name: string;
};

export type AudioSelection = {
  start: number;
  end: number;
};

export enum ExportLevelStyle {
  Bar,
  Line
}

export type ExportStyle = {
  colors: {
    fg: string;
    bg: string;
    text?: string;
  };
  levelStyle: ExportLevelStyle;
  size: ExportSize;
  text?: {
    outline: boolean;
  };
};

export enum ExportSize {
  Square = 'square',
  Vertical = 'vertical',
  Horizontal = 'horizontal'
}

export type RssEpisode = {
  url: string;
  title: string;
  podcastTitle?: string;
  imageUrl?: string;
  pubDate?: Date;
};

export type WhisperDevice = 'webgpu' | 'wasm';

// Times are in seconds from the start of the transcribed clip.
export type CaptionWord = {
  text: string;
  start: number;
  end: number;
};

export type Transcription = {
  text: string;
  words: CaptionWord[];
};

export type WhisperWorkerRequest =
  | { type: 'load' }
  // 16 kHz mono PCM
  | { type: 'transcribe'; id: number; audio: Float32Array<ArrayBuffer> };

export type WhisperWorkerResponse =
  | { type: 'loading'; device: WhisperDevice }
  | { type: 'progress'; loaded: number; total: number }
  | { type: 'ready' }
  | { type: 'error'; message: string }
  | ({ type: 'result'; id: number } & Transcription)
  // a newer transcribe request arrived before this one started
  | { type: 'skipped'; id: number }
  | { type: 'transcribe-error'; id: number; message: string };

export type WhisperStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface ClipPlayerOptions {
  /** Fade-in length in seconds (default 0.4) */
  fadeIn?: number;
  /** Fade-out length in seconds (default 0.4) */
  fadeOut?: number;
}

export interface ClipPlayer {
  /** Plays the clip with fades. Resolves when playback ends or is stopped. */
  playClip: () => Promise<void>;
  /** Stops playback with a short ramp to avoid a click. */
  stopClip: () => void;
  /** Seconds since the current playback started (0 when stopped). Call from requestAnimationFrame. */
  getElapsed: () => number;
  /** Shared AnalyserNode. Read levels from it, or connect it to a MediaStreamAudioDestinationNode for export. */
  getAnalyser: () => AnalyserNode;
  /** The trimmed clip, or null while decoding/slicing. */
  clipBuffer: AudioBuffer | null;
  /** Full episode duration in seconds (0 until decoded). */
  duration: number;
  isDecoding: boolean;
  isPlaying: boolean;
  error: Error | null;
}

export interface AudioEditContext {
  audioSelection?: AudioSelection;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  captionWords?: CaptionWord[];
  captionsEnabled: boolean;
  captionsError?: string;
  exportName: string;
  isDecoding: boolean;
  isEncoding: boolean;
  isExporting: boolean;
  isPlaying: boolean;
  isTranscribing: boolean;
  transcript?: string;
  clearRegion: () => void;
  exportClip: () => Promise<void>;
  getAnalyser: () => AnalyserNode;
  /** Seconds since the current playback started (0 when stopped). */
  getElapsed: () => number;
  playRegion: () => void;
  requestFrame: () => void;
  setAudioFile: (file: Blob, name: string) => void;
  setCaptionsEnabled: (enabled: boolean) => void;
  setTranscript: (transcript: string) => void;
}

// Values that change many times per second; kept apart so only the Viewer re-renders.
export interface EditorViewContext {
  encodeProgress?: number;
  whisperProgress?: number;
  whisperStatus: WhisperStatus;
  minZoom?: number;
  zoom: number;
  zoomTo: (pxPerSec: number) => void;
}

export interface ExportSettingsContext {
  exportStyle: ExportStyle;
  setBgColor: (color: string) => void;
  setExportSize: (size: ExportSize) => void;
  setFgColor: (color: string) => void;
  setLevelStyle: (levelStyle: ExportLevelStyle) => void;
}
