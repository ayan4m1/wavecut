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
import useWhisper from '../hooks/useWhisper';
import useCaptions from '../hooks/useCaptions';
import { AudioEditContext } from '../hooks/useAudioEdit';
import { EditorViewContext } from '../hooks/useEditorView';
import { ExportSettingsContext } from '../hooks/useExportSettings';
import { ExportLevelStyle, ExportSize, ExportStyle } from '../types';

export default function AudioContextProvider({ children }: PropsWithChildren) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [audioFile, setAudioFileState] = useState<Blob>();
  const [exportName, setExportName] = useState('clip');
  const [captionsEnabled, setCaptionsEnabled] = useState(false);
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
    getElapsed,
    getRecorder,
    requestFrame,
    fullBuffer,
    clipBuffer,
    isDecoding,
    isPlaying
  } = useWebAudio(audioFile, audioSelection, canvasRef);
  const isComputingPeaks = useWaveformPeaks(wavesurfer, audioFile, fullBuffer);
  const { exportClip, isExporting, isEncoding, encodeProgress } =
    useExportPipeline({
      audioSelection,
      exportName,
      getRecorder,
      playClip,
      wavesurfer
    });
  const {
    progress: whisperProgress,
    status: whisperStatus,
    transcribe
  } = useWhisper(captionsEnabled);
  const {
    captionWords,
    error: captionsError,
    isTranscribing,
    setTranscript,
    transcript
  } = useCaptions({ clipBuffer, enabled: captionsEnabled, transcribe });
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
  const setAudioFile = useCallback((file: Blob, name: string) => {
    setAudioFileState(file);
    setExportName(name);
  }, []);
  const audioEditValue = useMemo(
    () => ({
      audioSelection,
      canvasRef,
      captionWords,
      captionsEnabled,
      captionsError,
      exportName,
      isDecoding: isDecoding || isComputingPeaks,
      isEncoding,
      isExporting,
      isPlaying,
      isTranscribing,
      transcript,
      clearRegion,
      exportClip,
      getAnalyser,
      getElapsed,
      playRegion,
      requestFrame,
      setAudioFile,
      setCaptionsEnabled,
      setTranscript
    }),
    [
      audioSelection,
      captionWords,
      captionsEnabled,
      captionsError,
      exportName,
      isDecoding,
      isComputingPeaks,
      isEncoding,
      isExporting,
      isPlaying,
      isTranscribing,
      transcript,
      clearRegion,
      exportClip,
      getAnalyser,
      getElapsed,
      playRegion,
      requestFrame,
      setAudioFile,
      setTranscript
    ]
  );
  const editorViewValue = useMemo(
    () => ({
      encodeProgress,
      minZoom,
      whisperProgress,
      whisperStatus,
      zoom,
      zoomTo
    }),
    [encodeProgress, minZoom, whisperProgress, whisperStatus, zoom, zoomTo]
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
