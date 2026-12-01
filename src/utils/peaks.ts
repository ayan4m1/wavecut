import WaveformData from 'waveform-data';

const MIN_SCALE = 256; // samples per peak

// Reduce a decoded buffer to a single (channel-merged) peak array that wavesurfer can draw
// without decoding the file itself. Aims for ~4 samples per pixel at maximum zoom.
export function computePeaks(
  buffer: AudioBuffer,
  maxZoom: number
): Promise<number[][]> {
  const targetPoints = Math.ceil((buffer.duration * maxZoom) / 4);
  const scale = Math.max(MIN_SCALE, Math.ceil(buffer.length / targetPoints));

  return new Promise((resolve, reject) =>
    WaveformData.createFromAudio(
      { audio_buffer: buffer, scale, bits: 16 },
      (err, waveform) => {
        if (err) {
          reject(err);
          return;
        }

        // waveform-data yields signed integers at `bits` depth; wavesurfer expects -1..1
        const range = 2 ** (waveform.bits - 1);
        resolve([
          waveform
            .channel(0)
            .max_array()
            .map((v) => v / range)
        ]);
      }
    )
  );
}
