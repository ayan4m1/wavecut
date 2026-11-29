import { useEffect, useRef, useState } from 'react';
import { RssEpisode } from '../types';

export default function useRssFeed(url?: string) {
  const parserRef = useRef<DOMParser>(new DOMParser());
  const [episodes, setEpisodes] = useState<RssEpisode[]>([]);
  const [error, setError] = useState<Error>();

  useEffect(() => {
    async function fetchData() {
      if (!url) {
        return;
      }

      try {
        const res = await fetch(url);

        if (res.status !== 200) {
          throw new Error(`Got HTTP ${res.status} - ${res.statusText}`);
        }

        const doc = parserRef.current.parseFromString(
          await res.text(),
          'application/xml'
        );
        const results: RssEpisode[] = [];

        // todo: use doc to build results array
        console.dir(doc);

        setEpisodes(results);
      } catch (error) {
        if (error instanceof Error) {
          setError(error);
        }
      }
    }

    fetchData();
  }, [url]);

  return {
    episodes,
    error
  };
}
