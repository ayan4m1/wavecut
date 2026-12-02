import WaveSurfer from 'wavesurfer.js';
import { RefObject, useEffect, useState } from 'react';

import { MAX_ZOOM } from '../utils';
import { computePeaks } from '../utils/peaks';

// Hand wavesurfer precomputed peaks so it skips its own (duplicate) decode.
export default function useWaveformPeaks(
  wavesurfer: RefObject<WaveSurfer | null>,
  audioFile: Blob | undefined,
  fullBuffer: AudioBuffer | null | undefined
) {
  const [peaksLoadedFor, setPeaksLoadedFor] = useState<AudioBuffer>();

  useEffect(() => {
    if (!audioFile || !fullBuffer) {
      return;
    }

    let cancelled = false;

    computePeaks(fullBuffer, MAX_ZOOM)
      .then((peaks) => {
        if (!cancelled) {
          return wavesurfer.current?.loadBlob(
            audioFile,
            peaks,
            fullBuffer.duration
          );
        }
      })
      .catch(() => {
        // todo: show an error state for this
      })
      .finally(() => {
        if (!cancelled) setPeaksLoadedFor(fullBuffer);
      });

    return () => {
      cancelled = true;
    };
  }, [wavesurfer, audioFile, fullBuffer]);

  return Boolean(fullBuffer) && peaksLoadedFor !== fullBuffer;
}
