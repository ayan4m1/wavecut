import { ChangeEvent, RefObject, useEffect } from 'react';
import { Col, Form, ProgressBar, Row } from 'react-bootstrap';

import { VIDEO_SIZES } from '../utils';
import { ExportSize } from '../types';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faMagnifyingGlass,
  faSpinner
} from '@fortawesome/free-solid-svg-icons';

const BAR_GAP = 1; // px
const BAR_COUNT = 64;
// Log-spaced band edges; most lossy audio is low-passed around 16 kHz, so going to Nyquist leaves empty bars.
const MIN_FREQ = 40; // Hz
const MAX_FREQ = 16000; // Hz

interface IProps {
  bgColor: string;
  encodeProgress?: number;
  exportSize: ExportSize;
  fgColor: string;
  getAnalyzer: () => AnalyserNode;
  isDecoding: boolean;
  isEncoding: boolean;
  isPlaying: boolean;
  maxZoom: number;
  minZoom?: number;
  ref: RefObject<HTMLCanvasElement | null>;
  zoom: number;
  onFrame?: () => void;
  onZoomChange: (e: ChangeEvent<HTMLInputElement>) => void;
}

// Renders one frame of the bar visualizer from the analyser's current frequency data.
// `data` is a reusable buffer of length analyser.frequencyBinCount; `edges` holds BAR_COUNT + 1 bin boundaries.
function drawFrame(
  ctx: CanvasRenderingContext2D,
  analyser: AnalyserNode,
  data: Uint8Array<ArrayBuffer>,
  edges: number[],
  bgColor: string,
  fgColor: string
) {
  // Draw at the export resolution (set via the width/height attributes); CSS scales the display.
  const { width, height } = ctx.canvas;
  const binCount = data.length;

  analyser.getByteFrequencyData(data);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = fgColor;

  ctx.beginPath();
  const slot = width / BAR_COUNT;
  const barWidth = Math.max(1, slot - BAR_GAP);
  for (let i = 0; i < BAR_COUNT; i++) {
    const start = edges[i];
    const end = Math.max(start + 1, edges[i + 1]);
    let peak = 0;
    for (let j = start; j < end && j < binCount; j++) {
      peak = Math.max(peak, data[j]);
    }
    const barHeight = (peak / 255) * height;
    ctx.roundRect(i * slot, height - barHeight, barWidth - 2, barHeight, 4);
  }
  ctx.fill();
}

export default function Viewer({
  bgColor,
  encodeProgress,
  exportSize,
  fgColor,
  getAnalyzer,
  isDecoding,
  isEncoding,
  isPlaying,
  maxZoom,
  minZoom,
  ref,
  zoom,
  onFrame,
  onZoomChange
}: IProps) {
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) {
      return;
    }

    // Only touch the analyser while playing; getAnalyzer lazily creates the AudioContext.
    // When stopped, leave the last drawn frame on the canvas.
    if (!isPlaying) {
      return;
    }

    const analyser = getAnalyzer();
    const binCount = analyser.frequencyBinCount;
    const data = new Uint8Array(binCount);
    const nyquist = analyser.context.sampleRate / 2;

    // edges[b]..edges[b + 1] is the bin range for bar b.
    const edges = Array.from({ length: BAR_COUNT + 1 }, (_, b) => {
      const freq = MIN_FREQ * (MAX_FREQ / MIN_FREQ) ** (b / BAR_COUNT);
      return Math.min(binCount - 1, Math.round((freq / nyquist) * binCount));
    });
    let frame = 0;

    const loop = () => {
      drawFrame(ctx, analyser, data, edges, bgColor, fgColor);
      onFrame?.();
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
    };
  }, [isPlaying, getAnalyzer, onFrame, ref, bgColor, fgColor]);

  return (
    <Col className="wc-editor d-flex align-items-center" xs={9}>
      <div className="w-100 p-2 text-center position-relative">
        {isDecoding && (
          <div className="position-absolute top-50 start-50 translate-middle">
            <FontAwesomeIcon icon={faSpinner} size="4x" spin />
            <h1>Decoding audio...</h1>
          </div>
        )}
        {/* stays mounted so wavesurfer keeps its container node */}
        <div className={isDecoding ? 'invisible' : undefined}>
          <div id="wc-editor-waveform"></div>
          <Row>
            {minZoom !== undefined && (
              <div className="d-flex justify-content-center align-items-center">
                <FontAwesomeIcon className="pe-2" icon={faMagnifyingGlass} />
                <Form.Range
                  className="my-2"
                  max={maxZoom}
                  min={minZoom}
                  onChange={onZoomChange}
                  step={1}
                  value={zoom}
                />
              </div>
            )}
            <canvas
              className="wc-editor-visualizer w-100 my-2 p-4"
              height={VIDEO_SIZES[exportSize][1]}
              ref={ref}
              width={VIDEO_SIZES[exportSize][0]}
            />
            {isEncoding && (
              <ProgressBar animated max={1} min={0} now={encodeProgress} />
            )}
          </Row>
        </div>
      </div>
    </Col>
  );
}
