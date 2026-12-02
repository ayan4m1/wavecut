import {
  PropsWithChildren,
  useCallback,
  useMemo,
  useRef,
  useState
} from 'react';

import useWebAudio from '../hooks/useWebAudio';
import useWaveSurfer from '../hooks/useWaveSurfer';
import useWaveformPeaks from '../hooks/useWaveformPeaks';
import useExportPipeline from '../hooks/useExportPipeline';
import { AudioEditContext } from '../hooks/useAudioEdit';
import { EditorViewContext } from '../hooks/useEditorView';
import { ExportSettingsContext } from '../hooks/useExportSettings';
import { ExportLevelStyle, ExportSize, ExportStyle } from '../types';

export default function AudioContextProvider({ children }: PropsWithChildren) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [audioFile, setAudioFile] = useState<Blob>();
  const [exportStyle, setExportStyle] = useState<ExportStyle>({
    colors: {
      bg: '#000000',
      fg: '#ff00ff'
    },
    levelStyle: ExportLevelStyle.Bar,
    size: ExportSize.Square
  });
  const {
    wavesurfer,
    audioRegion,
    audioSelection,
    zoom,
    minZoom,
    zoomTo,
    clearRegion
  } = useWaveSurfer();
  const {
    playClip,
    stopClip,
    getAnalyser,
    getRecorder,
    requestFrame,
    fullBuffer,
    isDecoding,
    isPlaying
  } = useWebAudio(audioFile, audioSelection, canvasRef);
  const isComputingPeaks = useWaveformPeaks(wavesurfer, audioFile, fullBuffer);
  const { exportClip, isExporting, isEncoding, encodeProgress } =
    useExportPipeline({ audioSelection, getRecorder, playClip, wavesurfer });
  const playRegion = useCallback(() => {
    stopClip();
    audioRegion?.play(true);
  }, [audioRegion, stopClip]);
  const setBgColor = useCallback(
    (color: string) =>
      setExportStyle((prev) => ({
        ...prev,
        colors: { ...prev.colors, bg: color }
      })),
    []
  );
  const setFgColor = useCallback(
    (color: string) =>
      setExportStyle((prev) => ({
        ...prev,
        colors: { ...prev.colors, fg: color }
      })),
    []
  );
  const setLevelStyle = useCallback(
    (levelStyle: ExportLevelStyle) =>
      setExportStyle((prev) => ({
        ...prev,
        levelStyle
      })),
    []
  );
  const setExportSize = useCallback(
    (size: ExportSize) =>
      setExportStyle((prev) => ({
        ...prev,
        size
      })),
    []
  );
  const audioEditValue = useMemo(
    () => ({
      audioSelection,
      canvasRef,
      isDecoding: isDecoding || isComputingPeaks,
      isEncoding,
      isExporting,
      isPlaying,
      clearRegion,
      exportClip,
      getAnalyser,
      playRegion,
      requestFrame,
      setAudioFile
    }),
    [
      audioSelection,
      isDecoding,
      isComputingPeaks,
      isEncoding,
      isExporting,
      isPlaying,
      clearRegion,
      exportClip,
      getAnalyser,
      playRegion,
      requestFrame
    ]
  );
  const editorViewValue = useMemo(
    () => ({ encodeProgress, minZoom, zoom, zoomTo }),
    [encodeProgress, minZoom, zoom, zoomTo]
  );
  const exportSettingsValue = useMemo(
    () => ({
      exportStyle,
      setBgColor,
      setExportSize,
      setFgColor,
      setLevelStyle
    }),
    [exportStyle, setBgColor, setExportSize, setFgColor, setLevelStyle]
  );

  return (
    <ExportSettingsContext.Provider value={exportSettingsValue}>
      <AudioEditContext.Provider value={audioEditValue}>
        <EditorViewContext.Provider value={editorViewValue}>
          {children}
        </EditorViewContext.Provider>
      </AudioEditContext.Provider>
    </ExportSettingsContext.Provider>
  );
}
