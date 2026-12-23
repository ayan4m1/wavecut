import { useEffect, useMemo, useState } from 'react';

import { CaptionWord, Transcription } from '../types';
import { realignWords } from '../utils/captions';

const WHISPER_SAMPLE_RATE = 16000;
// Wait for the selection to settle (drags, arrow-key nudges) before transcribing.
const DEBOUNCE_MS = 400;

// Whisper wants 16 kHz mono; let an OfflineAudioContext do the downmix and resample.
async function toWhisperInput(clip: AudioBuffer) {
  const ctx = new OfflineAudioContext(
    1,
    Math.ceil(clip.duration * WHISPER_SAMPLE_RATE),
    WHISPER_SAMPLE_RATE
  );
  const source = ctx.createBufferSource();

  source.buffer = clip;
  source.connect(ctx.destination);
  source.start();

  const rendered = await ctx.startRendering();

  // Copy so the transferred buffer isn't one the AudioBuffer still owns.
  return rendered.getChannelData(0).slice();
}

interface Options {
  clipBuffer: AudioBuffer | null;
  enabled: boolean;
  transcribe: (audio: Float32Array<ArrayBuffer>) => Promise<Transcription>;
}

export default function useCaptions({
  clipBuffer,
  enabled,
  transcribe
}: Options) {
  const [transcript, setTranscript] = useState<string>();
  // Whisper's own timings, tagged with the clip they came from; edits are always
  // re-aligned against these so they don't drift.
  const [timed, setTimed] = useState<{
    clip: AudioBuffer;
    words: CaptionWord[];
  }>();
  // The last clip whose transcription failed, so the spinner doesn't wait on it forever.
  const [failedClip, setFailedClip] = useState<AudioBuffer>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    // Already transcribed (e.g. captions toggled off and on); keep any edits.
    if (!enabled || !clipBuffer || timed?.clip === clipBuffer) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setError(undefined);
      setFailedClip(undefined);

      try {
        const { text, words } = await transcribe(
          await toWhisperInput(clipBuffer)
        );

        if (!cancelled) {
          setTranscript(text);
          setTimed({ clip: clipBuffer, words });
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
          setFailedClip(clipBuffer);
        }
      }
    }, DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [clipBuffer, enabled, timed, transcribe]);

  // Same test the effect uses to skip, so the two can't disagree.
  const isTranscribing =
    enabled &&
    clipBuffer !== null &&
    timed?.clip !== clipBuffer &&
    failedClip !== clipBuffer;

  const captionWords = useMemo(
    () =>
      // Timings for a previous selection would put every caption at the wrong moment.
      timed?.clip === clipBuffer && transcript !== undefined
        ? realignWords(timed.words, transcript)
        : undefined,
    [clipBuffer, timed, transcript]
  );

  return { captionWords, error, isTranscribing, setTranscript, transcript };
}
