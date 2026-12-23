import WaveSurfer from 'wavesurfer.js';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';
import { RefObject, useCallback, useRef, useState } from 'react';

import { AudioSelection } from '../types';
import { pickMimeType } from '../utils';

interface Options {
  audioSelection?: AudioSelection;
  exportName: string;
  getRecorder: () => MediaRecorder;
  playClip: () => Promise<void>;
  wavesurfer: RefObject<WaveSurfer | null>;
}

export default function useExportPipeline({
  audioSelection,
  exportName,
  getRecorder,
  playClip,
  wavesurfer
}: Options) {
  const ffmpegRef = useRef<FFmpeg>(new FFmpeg());
  const [isExporting, setIsExporting] = useState(false);
  const [isEncoding, setIsEncoding] = useState(false);
  const [encodeProgress, setEncodeProgress] = useState<number>();
  const loadFfmpeg = async () => {
    const baseURL =
      'https://cdn.jsdelivr.net/npm/@ffmpeg/core-mt@0.12.10/dist/umd';
    const ffmpeg = ffmpegRef.current;

    await ffmpeg.load({
      coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
      wasmURL: await toBlobURL(
        `${baseURL}/ffmpeg-core.wasm`,
        'application/wasm'
      ),
      workerURL: await toBlobURL(
        `${baseURL}/ffmpeg-core.worker.js`,
        'text/javascript'
      )
    });
  };
  const exportClip = useCallback(async () => {
    if (isExporting) {
      return;
    }

    setIsExporting(true);

    wavesurfer.current?.stop();

    const recorder = getRecorder();
    const mimeType = pickMimeType();

    // load ffmpeg.wasm core only if needed
    if (mimeType?.includes('webm')) {
      await loadFfmpeg();
    }

    recorder.addEventListener('dataavailable', async (e: BlobEvent) => {
      let blob: Blob;

      if (mimeType?.includes('webm')) {
        ffmpegRef.current.on('progress', ({ time }) => {
          const currentSeconds = time / 1_000_000;
          const progress = Math.min(
            Math.max(
              currentSeconds /
                ((audioSelection?.end ?? 0) - (audioSelection?.start ?? 0)),
              0
            ),
            1
          );

          setEncodeProgress(progress);
        });

        await ffmpegRef.current.writeFile(
          'input.webm',
          await fetchFile(e.data)
        );

        setIsEncoding(true);

        // prettier-ignore
        const args = [
          '-i',
          'input.webm',

          // Video: H.264, the format every platform accepts
          '-c:v', 'libx264',
          '-preset', 'veryfast',
          '-crf', '21',
          '-profile:v', 'high',
          '-level:v', '4.1',
          '-pix_fmt', 'yuv420p',
          '-r', '30', // constant 30 fps (see below)
          '-g', '60', // a keyframe every 2 s, which helps seeking and platform processing
          // x264's threaded paths trap in core-mt ("indirect call signature mismatch")
          '-x264-params', 'threads=1:lookahead-threads=1',

          // Audio: AAC stereo
          '-c:a', 'aac',
          '-b:a', '192k',
          '-ar', '48000',
          '-ac', '2',

          // Index at the front of the file
          '-movflags',
          '+faststart',

          'output.mp4'
        ];

        await ffmpegRef.current.exec(args);

        setIsEncoding(false);

        const data = (await ffmpegRef.current.readFile(
          'output.mp4'
        )) as Uint8Array<ArrayBuffer>;
        blob = new Blob([data], { type: 'video/mp4' });
      } else {
        blob = e.data;
      }

      const url = URL.createObjectURL(blob);
      const aTag = document.createElement('a');
      aTag.href = url;
      aTag.download = `${exportName}.mp4`;

      document.body.appendChild(aTag);
      aTag.click();
      document.body.removeChild(aTag);

      setTimeout(() => {
        URL.revokeObjectURL(url);

        if (mimeType?.includes('webm')) {
          ffmpegRef.current.deleteFile('input.webm');
          ffmpegRef.current.deleteFile('output.mp4');
        }

        setIsExporting(false);
      }, 100);
    });

    recorder.start();
    await playClip();
    recorder.stop();
  }, [
    exportName,
    playClip,
    getRecorder,
    isExporting,
    audioSelection,
    wavesurfer
  ]);

  return { exportClip, isExporting, isEncoding, encodeProgress };
}
