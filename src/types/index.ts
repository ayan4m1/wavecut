import { RefObject } from 'react';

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
  isDecoding: boolean;
  isEncoding: boolean;
  isExporting: boolean;
  isPlaying: boolean;
  clearRegion: () => void;
  exportClip: () => Promise<void>;
  getAnalyser: () => AnalyserNode;
  playRegion: () => void;
  requestFrame: () => void;
  setAudioFile: (audioFile: Blob) => void;
}

// Values that change many times per second; kept apart so only the Viewer re-renders.
export interface EditorViewContext {
  encodeProgress?: number;
  minZoom?: number;
  zoom: number;
  zoomTo: (pxPerSec: number) => void;
}

export interface ExportSettingsContext {
  exportSize: ExportSize;
  exportStyle: ExportStyle;
  setBgColor: (color: string) => void;
  setExportSize: (size: ExportSize) => void;
  setFgColor: (color: string) => void;
  setLevelStyle: (levelStyle: ExportLevelStyle) => void;
}
