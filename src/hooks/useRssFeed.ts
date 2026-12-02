import { useCallback, useEffect, useRef, useState } from 'react';
import { RssEpisode } from '../types';

const itunesNamespace = 'http://www.itunes.com/dtds/podcast-1.0.dtd';

function getChildText(parent: Element, tagName: string): string | undefined {
  return (
    parent.querySelector(`:scope > ${tagName}`)?.textContent?.trim() ||
    undefined
  );
}

function getItunesImage(parent: Element): string | undefined {
  const image = Array.from(
    parent.getElementsByTagNameNS(itunesNamespace, 'image')
  ).find((el) => el.parentElement === parent);

  return image?.getAttribute('href') ?? undefined;
}

export default function useRssFeed(url?: string) {
  const parserRef = useRef<DOMParser>(new DOMParser());
  const [episodes, setEpisodes] = useState<RssEpisode[]>([]);
  const [loadError, setLoadError] = useState<Error>();
  const [fetchError, setFetchError] = useState<Error>();
  const [isFetching, setIsFetching] = useState(false);
  const fetchEpisode = useCallback(
    async (episode: RssEpisode): Promise<Blob | undefined> => {
      setFetchError(undefined);
      setIsFetching(true);

      try {
        const res = await fetch(
          `/api/proxy?url=${encodeURIComponent(episode.url)}`
        );

        if (res.status !== 200) {
          throw new Error(`Got HTTP ${res.status} - ${res.statusText}`);
        }

        return new Blob([await res.arrayBuffer()], { type: 'audio/mp3' });
      } catch (error) {
        if (error instanceof Error) {
          setFetchError(error);
        }
      } finally {
        setIsFetching(false);
      }
    },
    []
  );

  useEffect(() => {
    async function fetchData() {
      if (!url) {
        return;
      }

      setLoadError(undefined);

      try {
        const res = await fetch(`/api/proxy?url=${encodeURIComponent(url)}`);

        if (res.status !== 200) {
          throw new Error(`Got HTTP ${res.status} - ${res.statusText}`);
        }

        const doc = parserRef.current.parseFromString(
          await res.text(),
          'application/xml'
        );
        if (doc.querySelector('parsererror')) {
          throw new Error('Failed to parse RSS feed XML');
        }

        const channel = doc.querySelector('rss > channel');

        if (!channel) {
          throw new Error('RSS feed has no channel element');
        }

        const podcastTitle = getChildText(channel, 'title');
        const channelImageUrl = getItunesImage(channel);
        const results: RssEpisode[] = [];

        for (const item of channel.querySelectorAll(':scope > item')) {
          const enclosureUrl = item
            .querySelector(':scope > enclosure')
            ?.getAttribute('url');

          if (!enclosureUrl) {
            continue;
          }

          const pubDateText = getChildText(item, 'pubDate');
          const pubDate = pubDateText ? new Date(pubDateText) : undefined;

          results.push({
            url: enclosureUrl,
            title: getChildText(item, 'title') ?? enclosureUrl,
            podcastTitle,
            imageUrl: getItunesImage(item) ?? channelImageUrl,
            pubDate: pubDate && !isNaN(pubDate.getTime()) ? pubDate : undefined
          });
        }

        setEpisodes(results);
      } catch (error) {
        if (error instanceof Error) {
          setLoadError(error);
        }
      }
    }

    fetchData();
  }, [url]);

  return {
    episodes,
    loadError,
    fetchError,
    fetchEpisode,
    isFetching
  };
}
