import { ChangeEvent, useCallback, useEffect } from 'react';
import { Col, Form, ProgressBar, Row } from 'react-bootstrap';

import { MAX_ZOOM, VIDEO_SIZES } from '../utils';
import { ExportLevelStyle } from '../types';
import useExportSettings from '../hooks/useExportSettings';
import useAudioEdit from '../hooks/useAudioEdit';
import useEditorView from '../hooks/useEditorView';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faMagnifyingGlass,
  faSpinner
} from '@fortawesome/free-solid-svg-icons';

const BAR_GAP = 1; // px
const BAR_COUNT = 64;
const LINE_WIDTH = 4; // px
// Log-spaced band edges; most lossy audio is low-passed around 16 kHz, so going to Nyquist leaves empty bars.
const MIN_FREQ = 40; // Hz
const MAX_FREQ = 16000; // Hz

// Renders one frame of the visualizer from the analyser's current frequency data.
// `data` is a reusable buffer of length analyser.frequencyBinCount; `edges` holds BAR_COUNT + 1 bin boundaries.
function drawFrame(
  ctx: CanvasRenderingContext2D,
  analyser: AnalyserNode,
  data: Uint8Array<ArrayBuffer>,
  edges: number[],
  bgColor: string,
  fgColor: string,
  levelStyle: ExportLevelStyle
) {
  // Draw at the export resolution (set via the width/height attributes); CSS scales the display.
  const { width, height } = ctx.canvas;
  const binCount = data.length;

  analyser.getByteFrequencyData(data);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, width, height);

  const slot = width / BAR_COUNT;
  const levels = new Array<number>(BAR_COUNT);
  for (let i = 0; i < BAR_COUNT; i++) {
    const start = edges[i];
    const end = Math.max(start + 1, edges[i + 1]);
    let peak = 0;
    for (let j = start; j < end && j < binCount; j++) {
      peak = Math.max(peak, data[j]);
    }
    levels[i] = (peak / 255) * height;
  }

  ctx.beginPath();
  if (levelStyle === ExportLevelStyle.Line) {
    // Keep the stroke fully on-canvas at silence and at full scale.
    const half = LINE_WIDTH / 2;
    const points = levels.map((level, i) => ({
      x: i * slot + slot / 2,
      y: Math.min(height - half, Math.max(half, height - level))
    }));

    // Smooth by curving through each point toward the midpoint of the next segment.
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length - 1; i++) {
      const next = points[i + 1];
      ctx.quadraticCurveTo(
        points[i].x,
        points[i].y,
        (points[i].x + next.x) / 2,
        (points[i].y + next.y) / 2
      );
    }
    const last = points[points.length - 1];
    ctx.lineTo(last.x, last.y);

    ctx.strokeStyle = fgColor;
    ctx.lineWidth = LINE_WIDTH;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  } else {
    const barWidth = Math.max(1, slot - BAR_GAP);
    for (let i = 0; i < BAR_COUNT; i++) {
      ctx.roundRect(i * slot, height - levels[i], barWidth - 2, levels[i], 4);
    }
    ctx.fillStyle = fgColor;
    ctx.fill();
  }
}

export default function Viewer() {
  const {
    canvasRef,
    getAnalyser,
    isDecoding,
    isEncoding,
    isPlaying,
    requestFrame
  } = useAudioEdit();
  const { encodeProgress, minZoom, zoom, zoomTo } = useEditorView();
  const {
    exportSize,
    exportStyle: {
      colors: { bg: bgColor, fg: fgColor },
      levelStyle
    }
  } = useExportSettings();
  const handleZoomChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => zoomTo(Number(e.target.value)),
    [zoomTo]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) {
      return;
    }

    // Only touch the analyser while playing; getAnalyser lazily creates the AudioContext.
    // When stopped, leave the last drawn frame on the canvas.
    if (!isPlaying) {
      return;
    }

    const analyser = getAnalyser();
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
      drawFrame(ctx, analyser, data, edges, bgColor, fgColor, levelStyle);
      requestFrame();
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
    };
  }, [
    isPlaying,
    getAnalyser,
    requestFrame,
    canvasRef,
    bgColor,
    fgColor,
    levelStyle
  ]);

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
                  max={MAX_ZOOM}
                  min={minZoom}
                  onChange={handleZoomChange}
                  step={1}
                  value={zoom}
                />
              </div>
            )}
            <canvas
              className="wc-editor-visualizer w-100 my-2 p-4"
              height={VIDEO_SIZES[exportSize][1]}
              ref={canvasRef}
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
