import { ColorState, SketchPicker } from 'react-color';
import {
  ChangeEvent,
  Fragment,
  useCallback,
  useMemo,
  useRef,
  useState
} from 'react';
import {
  Button,
  ButtonGroup,
  Card,
  Col,
  Form,
  InputGroup,
  Overlay,
  ProgressBar,
  Row
} from 'react-bootstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faChartBar,
  faChartLine,
  faDeleteLeft,
  faGripHorizontal,
  faGripVertical,
  faPlay,
  faSpinner,
  faSquare,
  faUpload
} from '@fortawesome/free-solid-svg-icons';

import useRssFeed from '../hooks/useRssFeed';
import { formatSeconds } from '../utils';
import { ExportLevelStyle, ExportSize } from '../types';
import useExportSettings from '../hooks/useExportSettings';
import useAudioEdit from '../hooks/useAudioEdit';
import useEditorView from '../hooks/useEditorView';
import CaptionsTextarea from './CaptionsTextarea';

export default function SidePanel() {
  const {
    audioSelection,
    captionsEnabled,
    captionsError,
    isExporting,
    isTranscribing,
    transcript,
    clearRegion,
    exportClip,
    playRegion,
    setAudioFile,
    setCaptionsEnabled,
    setTranscript
  } = useAudioEdit();
  const { whisperProgress, whisperStatus } = useEditorView();
  const { exportStyle, setBgColor, setExportSize, setFgColor, setLevelStyle } =
    useExportSettings();
  const bgRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<HTMLDivElement>(null);
  const [rssUrl, setRssUrl] = useState<string>();
  const [loadedRssUrl, setLoadedRssUrl] = useState<string>();
  const {
    episodes: rssEpisodes,
    loadError: rssLoadError,
    fetchError: rssFetchError,
    fetchEpisode,
    isFetching
  } = useRssFeed(loadedRssUrl);
  const [rssEpisodeUrl, setRssEpisodeUrl] = useState<string>();
  const rssEpisode = useMemo(
    () =>
      rssEpisodes?.find((ep) => ep.url === rssEpisodeUrl) ?? rssEpisodes?.[0],
    [rssEpisodeUrl, rssEpisodes]
  );
  const [showBgColor, setShowBgColor] = useState(false);
  const [showFgColor, setShowFgColor] = useState(false);
  const handleFileChange = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const { files } = e.target;

      if (!files || !files.length) {
        return;
      }

      const [file] = files;

      if (!file.type.startsWith('audio/')) {
        // todo: tell the user to pick an audio file
        return;
      }

      if (file.size > 300_000_000) {
        // todo: tell the user they are over limit
        return;
      }

      setAudioFile(
        new Blob([await file.arrayBuffer()], { type: file.type }),
        file.name.replace(/\.[^.]+$/, '')
      );
    },
    [setAudioFile]
  );
  const handleBgColorChange = useCallback(
    (color: ColorState) => setBgColor(color.hex),
    [setBgColor]
  );
  const handleFgColorChange = useCallback(
    (color: ColorState) => setFgColor(color.hex),
    [setFgColor]
  );
  const handleBarStyleClick = useCallback(
    () => setLevelStyle(ExportLevelStyle.Bar),
    [setLevelStyle]
  );
  const handleLineStyleClick = useCallback(
    () => setLevelStyle(ExportLevelStyle.Line),
    [setLevelStyle]
  );
  const handleRssUrlChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => setRssUrl(e.target.value),
    []
  );
  const handleRssUrlClick = useCallback(() => {
    if (rssUrl) {
      setLoadedRssUrl(rssUrl);
    }
  }, [rssUrl]);
  const handleRssFeedChange = useCallback(
    (e: ChangeEvent<HTMLSelectElement>) => setRssEpisodeUrl(e.target.value),
    []
  );
  const handleRssFetchClick = useCallback(async () => {
    if (!rssEpisode) {
      return;
    }

    const blob = await fetchEpisode(rssEpisode);

    if (blob) {
      setAudioFile(
        blob,
        [rssEpisode.podcastTitle, rssEpisode.title].filter(Boolean).join('-')
      );
    }
  }, [rssEpisode, fetchEpisode, setAudioFile]);
  const toggleShowBgColor = useCallback(
    () => setShowBgColor((prev) => !prev),
    []
  );
  const toggleShowFgColor = useCallback(
    () => setShowFgColor((prev) => !prev),
    []
  );
  const handleCaptionsChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => setCaptionsEnabled(e.target.checked),
    [setCaptionsEnabled]
  );
  const hideBgColor = useCallback(() => setShowBgColor(false), []);
  const hideFgColor = useCallback(() => setShowFgColor(false), []);

  return (
    <Col className="p-0" xs={3}>
      <Form className="wc-side-panel ms-2 ps-2 pt-2">
        <Form.Group className="mb-2" style={{ width: '95%' }}>
          <Form.Label>Enter a podcast (RSS feed) URL</Form.Label>
          <InputGroup>
            <Form.Control onChange={handleRssUrlChange} type="text" />
            <Button
              disabled={isFetching}
              onClick={handleRssUrlClick}
              variant={rssLoadError ? 'danger' : 'primary'}
            >
              Load
            </Button>
          </InputGroup>
        </Form.Group>
        {Boolean(rssEpisodes?.length) && (
          <Form.Group className="mb-2" style={{ width: '95%' }}>
            <Form.Label>Select Episode</Form.Label>
            <InputGroup>
              <Form.Select onChange={handleRssFeedChange}>
                {rssEpisodes?.map((episode) => (
                  <option key={episode.url} value={episode.url}>
                    {episode.title}
                  </option>
                ))}
              </Form.Select>
              <Button
                disabled={isFetching}
                onClick={handleRssFetchClick}
                variant={rssFetchError ? 'danger' : 'primary'}
              >
                {isFetching && <FontAwesomeIcon icon={faSpinner} spin />} Fetch
              </Button>
            </InputGroup>
          </Form.Group>
        )}
        <h5>OR</h5>
        <Form.Group className="mb-2" style={{ width: '95%' }}>
          <Form.Label>Pick an audio file</Form.Label>
          <Form.Control onChange={handleFileChange} type="file" />
        </Form.Group>
        <Fragment>
          <Form.Label>Video Size</Form.Label>
          <Form.Group className="mb-2">
            <ButtonGroup>
              <Button
                onClick={() => setExportSize(ExportSize.Square)}
                variant={
                  exportStyle.size === ExportSize.Square
                    ? 'primary'
                    : 'outline-primary'
                }
              >
                <FontAwesomeIcon icon={faSquare} /> Square
              </Button>
              <Button
                onClick={() => setExportSize(ExportSize.Horizontal)}
                variant={
                  exportStyle.size === ExportSize.Horizontal
                    ? 'primary'
                    : 'outline-primary'
                }
              >
                <FontAwesomeIcon icon={faGripHorizontal} /> Wide
              </Button>
              <Button
                onClick={() => setExportSize(ExportSize.Vertical)}
                variant={
                  exportStyle.size === ExportSize.Vertical
                    ? 'primary'
                    : 'outline-primary'
                }
              >
                <FontAwesomeIcon icon={faGripVertical} /> Tall
              </Button>
            </ButtonGroup>
          </Form.Group>
          <Form.Label>Level Style</Form.Label>
          <Form.Group className="mb-2">
            <ButtonGroup>
              <Button
                onClick={handleBarStyleClick}
                variant={
                  exportStyle.levelStyle === ExportLevelStyle.Bar
                    ? 'primary'
                    : 'outline-primary'
                }
              >
                <FontAwesomeIcon icon={faChartBar} /> Bar
              </Button>
              <Button
                onClick={handleLineStyleClick}
                variant={
                  exportStyle.levelStyle === ExportLevelStyle.Line
                    ? 'primary'
                    : 'outline-primary'
                }
              >
                <FontAwesomeIcon icon={faChartLine} /> Line
              </Button>
            </ButtonGroup>
          </Form.Group>
          <Row className="mb-2">
            <Col md={6} sm={12}>
              <Form.Group>
                <Form.Label>Background Color</Form.Label>
                <div
                  className="wc-color-swatch"
                  onMouseDown={toggleShowBgColor}
                  ref={bgRef}
                  style={{
                    backgroundColor: exportStyle.colors.bg
                  }}
                />
                <Overlay
                  onHide={hideBgColor}
                  placement="bottom"
                  rootClose
                  rootCloseEvent="mousedown"
                  show={showBgColor}
                  // eslint-disable-next-line react-hooks/refs
                  target={bgRef.current}
                >
                  {({ ref, style, 'aria-labelledby': labelledBy }) => (
                    <div
                      aria-labelledby={labelledBy}
                      ref={ref}
                      style={{ ...style, zIndex: 1000 }}
                    >
                      <SketchPicker
                        color={exportStyle.colors.bg}
                        onChange={handleBgColorChange}
                        presetColors={[]}
                      />
                    </div>
                  )}
                </Overlay>
              </Form.Group>
            </Col>
            <Col md={6} sm={12}>
              <Form.Group className="text-end pe-2">
                <Form.Label>Foreground Color</Form.Label>
                <div
                  className="wc-color-swatch"
                  onMouseDown={toggleShowFgColor}
                  ref={fgRef}
                  style={{
                    backgroundColor: exportStyle.colors.fg
                  }}
                />
                <Overlay
                  onHide={hideFgColor}
                  placement="bottom"
                  rootClose
                  rootCloseEvent="mousedown"
                  show={showFgColor}
                  // eslint-disable-next-line react-hooks/refs
                  target={fgRef.current}
                >
                  {({ ref, style, 'aria-labelledby': labelledBy }) => (
                    <div
                      aria-labelledby={labelledBy}
                      ref={ref}
                      style={{ ...style, zIndex: 1000 }}
                    >
                      <SketchPicker
                        color={exportStyle.colors.fg}
                        onChange={handleFgColorChange}
                        presetColors={[]}
                      />
                    </div>
                  )}
                </Overlay>
              </Form.Group>
            </Col>
          </Row>
          <Form.Group className="mb-2 pe-2">
            <div className="d-flex align-items-center gap-2">
              <Form.Check
                checked={captionsEnabled}
                id="wc-captions"
                label="Captions"
                onChange={handleCaptionsChange}
                type="checkbox"
              />
              {captionsEnabled && isTranscribing && (
                <FontAwesomeIcon
                  aria-label="Transcribing"
                  icon={faSpinner}
                  spin
                />
              )}
            </div>
            {whisperStatus === 'loading' && (
              <ProgressBar
                animated
                className="wc-side-panel-model-progress my-1"
                label="Loading speech model"
                max={1}
                min={0}
                now={whisperProgress ?? 0}
                visuallyHidden
              />
            )}
            {captionsEnabled && captionsError && (
              <Form.Text className="text-danger">{captionsError}</Form.Text>
            )}
            {captionsEnabled && audioSelection && transcript !== undefined && (
              <CaptionsTextarea
                disabled={isTranscribing}
                setTranscript={setTranscript}
                transcript={transcript}
              />
            )}
          </Form.Group>
          {audioSelection && (
            <Form.Group className="pe-2">
              <Card body>
                <Card.Title>
                  {Math.round(
                    (audioSelection?.end ?? 0) - (audioSelection?.start ?? 0)
                  )}{' '}
                  Second Selection
                </Card.Title>
                <Card.Text>
                  From {formatSeconds(audioSelection?.start ?? 0)} to{' '}
                  {formatSeconds(audioSelection?.end ?? 0)}
                </Card.Text>
                <ButtonGroup>
                  <Button disabled={isExporting} onClick={playRegion}>
                    <FontAwesomeIcon icon={faPlay} /> Play
                  </Button>
                  <Button
                    disabled={isExporting}
                    onClick={clearRegion}
                    variant="danger"
                  >
                    <FontAwesomeIcon icon={faDeleteLeft} /> Clear
                  </Button>
                  <Button
                    disabled={isExporting}
                    onClick={exportClip}
                    variant="success"
                  >
                    <FontAwesomeIcon icon={faUpload} /> Export
                  </Button>
                </ButtonGroup>
              </Card>
            </Form.Group>
          )}
        </Fragment>
      </Form>
    </Col>
  );
}
