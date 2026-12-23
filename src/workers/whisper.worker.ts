import {
  AutomaticSpeechRecognitionOutput,
  AutomaticSpeechRecognitionPipeline,
  pipeline,
  ProgressInfo
} from '@huggingface/transformers';

import {
  CaptionWord,
  WhisperDevice,
  WhisperWorkerRequest,
  WhisperWorkerResponse
} from '../types';

// The _timestamped export exposes the decoder's cross-attentions, which word-level timestamps need.
const MODEL_ID = 'onnx-community/whisper-base_timestamped';
// const MODEL_ID = 'onnx-community/cohere-transcribe-2.0-nano-ONNX';
const SAMPLE_RATE = 16000;

let transcriber: Promise<AutomaticSpeechRecognitionPipeline> | undefined;

function post(message: WhisperWorkerResponse) {
  self.postMessage(message);
}

async function pickDevice(): Promise<WhisperDevice> {
  try {
    // navigator.gpu exists on some browsers that can't actually hand out an adapter.
    const { gpu } = navigator as Navigator & {
      gpu?: { requestAdapter: () => Promise<unknown> };
    };
    if (gpu && (await gpu.requestAdapter())) {
      return 'webgpu';
    }
  } catch {
    // fall through to wasm
  }

  return 'wasm';
}

function handleProgress(info: ProgressInfo) {
  // The library aggregates per-file byte counts for us; per-file events are just noise here.
  if (info.status === 'progress_total') {
    post({
      type: 'progress',
      loaded: info.loaded,
      total: info.total
    });
  }
}

async function load() {
  const device = await pickDevice();

  post({ type: 'loading', device });

  // The fp32 encoder is much more accurate on WebGPU than quantized; q4 keeps the decoder small.
  // WASM has no fast fp32 path, so q8 is the usual tradeoff there.
  return (await pipeline('automatic-speech-recognition', MODEL_ID, {
    device,
    dtype:
      //device === 'webgpu'
      //  ? { encoder_model: 'fp32', decoder_model_merged: 'q4' }
      //  : 'q8',
      'q4',
    progress_callback: handleProgress
  })) as AutomaticSpeechRecognitionPipeline;
}

// Whisper words carry their leading space and can come back with a missing or
// out-of-order end; clean them up so captions can be scheduled as-is.
function toCaptionWords(
  output: AutomaticSpeechRecognitionOutput,
  duration: number
): CaptionWord[] {
  const chunks = (output.chunks ?? [])
    .map(({ text, timestamp: [start, end] }) => ({
      text: text.trim(),
      start,
      end
    }))
    .filter(({ text }) => text.length > 0);

  return chunks.map(({ text, start, end }, i) => {
    const clampedStart = Math.min(Math.max(start ?? 0, 0), duration);
    // The final word is sometimes left open-ended when speech runs to the end of the clip.
    const fallbackEnd = chunks[i + 1]?.start ?? duration;

    return {
      text,
      start: clampedStart,
      end: Math.min(Math.max(end ?? fallbackEnd, clampedStart), duration)
    };
  });
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

async function handleLoad() {
  try {
    // Reuse the in-flight or finished load if asked again.
    transcriber ??= load();
    await transcriber;
    post({ type: 'ready' });
  } catch (error) {
    transcriber = undefined;
    post({ type: 'error', message: errorMessage(error) });
  }
}

let latestId = -1;
// Inference runs one request at a time; WebGPU sessions don't tolerate concurrent runs.
let queue = Promise.resolve();

async function handleTranscribe(id: number, audio: Float32Array) {
  if (id !== latestId) {
    post({ type: 'skipped', id });
    return;
  }

  try {
    const asr = await (transcriber ??= load());
    // Selections can run past Whisper's 30 s window, so let the pipeline chunk them.
    const output = await asr(audio, {
      chunk_length_s: 30,
      stride_length_s: 5,
      return_timestamps: 'word'
    });
    const result = Array.isArray(output) ? output[0] : output;

    post({
      type: 'result',
      id,
      text: result.text.trim(),
      words: toCaptionWords(result, audio.length / SAMPLE_RATE)
    });
  } catch (error) {
    post({ type: 'transcribe-error', id, message: errorMessage(error) });
  }
}

self.addEventListener('message', (e: MessageEvent<WhisperWorkerRequest>) => {
  const request = e.data;

  switch (request.type) {
    case 'load':
      handleLoad();
      break;
    case 'transcribe':
      latestId = request.id;
      queue = queue.then(() => handleTranscribe(request.id, request.audio));
      break;
  }
});
