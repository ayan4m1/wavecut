import { useCallback, useEffect, useRef, useState } from 'react';

import {
  Transcription,
  WhisperDevice,
  WhisperStatus,
  WhisperWorkerRequest,
  WhisperWorkerResponse
} from '../types';

type PendingTranscription = {
  resolve: (transcription: Transcription) => void;
  reject: (error: Error) => void;
};

// The worker (and the model download) is only started once `enabled` is true.
export default function useWhisper(enabled: boolean) {
  const workerRef = useRef<Worker>(undefined);
  const isReadyRef = useRef(false);
  const nextIdRef = useRef(0);
  const pendingRef = useRef(new Map<number, PendingTranscription>());
  const [status, setStatus] = useState<WhisperStatus>('idle');
  const [device, setDevice] = useState<WhisperDevice>();
  const [progress, setProgress] = useState<number>();
  const [error, setError] = useState<string>();

  const terminate = useCallback(() => {
    workerRef.current?.terminate();
    workerRef.current = undefined;

    for (const { reject } of pendingRef.current.values()) {
      reject(new Error('Speech model was unloaded'));
    }
    pendingRef.current.clear();
  }, []);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    if (!workerRef.current) {
      const worker = new Worker(
        new URL('../workers/whisper.worker.ts', import.meta.url),
        { type: 'module' }
      );

      worker.addEventListener(
        'message',
        (e: MessageEvent<WhisperWorkerResponse>) => {
          const message = e.data;
          const pending =
            'id' in message ? pendingRef.current.get(message.id) : undefined;

          if ('id' in message) {
            pendingRef.current.delete(message.id);
          }

          switch (message.type) {
            case 'loading':
              setStatus('loading');
              setDevice(message.device);
              setError(undefined);
              break;
            case 'progress':
              // total grows as each file starts, so this can briefly step backwards.
              setProgress(message.total ? message.loaded / message.total : 0);
              break;
            case 'ready':
              isReadyRef.current = true;
              setStatus('ready');
              setProgress(1);
              break;
            case 'error':
              setStatus('error');
              setError(message.message);
              break;
            case 'result':
              pending?.resolve({ text: message.text, words: message.words });
              break;
            case 'skipped':
              pending?.reject(new Error('Superseded by a newer request'));
              break;
            case 'transcribe-error':
              pending?.reject(new Error(message.message));
              break;
          }
        }
      );

      workerRef.current = worker;
    }

    // Safe to repeat: the worker reuses a finished load and retries a failed one.
    workerRef.current.postMessage({
      type: 'load'
    } satisfies WhisperWorkerRequest);

    return () => {
      // Keep a loaded model around, but abandon a download that's still in progress.
      if (!isReadyRef.current) {
        terminate();
        setStatus('idle');
        setProgress(undefined);
      }
    };
  }, [enabled, terminate]);

  useEffect(
    () => () => {
      terminate();
      isReadyRef.current = false;
    },
    [terminate]
  );

  const transcribe = useCallback(
    (audio: Float32Array<ArrayBuffer>) =>
      new Promise<Transcription>((resolve, reject) => {
        const worker = workerRef.current;

        if (!worker) {
          reject(new Error('Speech model is not enabled'));
          return;
        }

        const id = nextIdRef.current++;

        pendingRef.current.set(id, { resolve, reject });
        worker.postMessage(
          { type: 'transcribe', id, audio } satisfies WhisperWorkerRequest,
          [audio.buffer]
        );
      }),
    []
  );

  return { device, error, progress, status, transcribe };
}
