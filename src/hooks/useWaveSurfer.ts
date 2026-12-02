import WaveSurfer from 'wavesurfer.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import ZoomPlugin from 'wavesurfer.js/dist/plugins/zoom.js';
import RegionsPlugin, { Region } from 'wavesurfer.js/dist/plugins/regions.js';

import useKeyEvents from './useKeyEvents';
import { AudioSelection } from '../types';
import { MAX_ZOOM } from '../utils';

const MIN_LENGTH = 5; // seconds
const MAX_LENGTH = 90; // seconds

export default function useWaveSurfer() {
  const wavesurfer = useRef<WaveSurfer>(null);
  const [audioRegion, setAudioRegion] = useState<Region>();
  const [audioSelection, setAudioSelection] = useState<AudioSelection>();
  const [zoom, setZoom] = useState(0);
  const [minZoom, setMinZoom] = useState<number>();
  const zoomTo = useCallback(
    (pxPerSec: number) => wavesurfer.current?.zoom(pxPerSec),
    []
  );
  const clearRegion = useCallback(() => {
    audioRegion?.remove();
    wavesurfer.current?.stop();
    setAudioSelection(undefined);
    setAudioRegion(undefined);
  }, [audioRegion]);

  useEffect(() => {
    if (wavesurfer.current) {
      return;
    }

    wavesurfer.current = WaveSurfer.create({
      container: '#wc-editor-waveform',
      waveColor: '#fefefe',
      dragToSeek: false
    });
    const regions = wavesurfer.current.registerPlugin(RegionsPlugin.create());
    wavesurfer.current.registerPlugin(ZoomPlugin.create({ maxZoom: MAX_ZOOM }));

    wavesurfer.current.on('ready', (duration) => {
      // px/sec at which the whole file fits the container; anything lower looks identical
      const fit = Math.floor((wavesurfer.current?.getWidth() ?? 0) / duration);
      setMinZoom(fit);
      wavesurfer.current?.zoom(fit);
    });
    wavesurfer.current.on('zoom', (minPxPerSec) => setZoom(minPxPerSec));

    regions.on('region-created', (region) => {
      setAudioRegion((prev) => {
        prev?.remove();
        return region;
      });
      setAudioSelection({
        start: region.start,
        end: region.end
      });
    });
    regions.on('region-updated', (region) =>
      setAudioSelection({
        start: region.start,
        end: region.end
      })
    );

    regions.enableDragSelection({
      color: '#ff00ff99',
      minLength: MIN_LENGTH,
      maxLength: MAX_LENGTH
    });

    return () => wavesurfer.current?.destroy();
  }, [wavesurfer]);

  useKeyEvents(wavesurfer, audioRegion, setAudioSelection);

  return {
    wavesurfer,
    audioRegion,
    audioSelection,
    zoom,
    minZoom,
    zoomTo,
    clearRegion
  };
}
