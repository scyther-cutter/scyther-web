import { useInfiniteQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Button } from '../ui/button.tsx';
import { Notice } from '../ui/notice.tsx';
import { StatusBadge } from './status-badge.tsx';
import { Thumbnail } from './thumbnail.tsx';
import {
  LoadingVideos,
  NoVideos,
  VideosUnavailable,
} from './video-list-states.tsx';
import { videosQuery } from './video-queries.ts';
import {
  statusLabels,
  videoSummary,
  type Video,
  type VideoStatus,
} from './video.ts';

export function VideoList() {
  const [status, setStatus] = useState<VideoStatus>();
  const list = useInfiniteQuery(videosQuery(status));
  const videos = list.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <section aria-labelledby="videos-title">
      <div className="mb-4 flex min-h-10 flex-wrap items-center justify-between gap-3">
        <h2 id="videos-title" className="text-xl font-bold">
          Seus vídeos
        </h2>
        {(status || videos.length > 0) && (
          <StatusFilter value={status} onChange={setStatus} />
        )}
      </div>
      {list.isPending && <LoadingVideos />}
      {list.isLoadingError && (
        <VideosUnavailable onRetry={() => void list.refetch()} />
      )}
      {list.data && videos.length === 0 && (
        <NoVideos
          status={status}
          onShowAll={() => {
            setStatus(undefined);
          }}
        />
      )}
      {videos.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {videos.map((video) => (
            <VideoItem key={video.id} video={video} />
          ))}
        </ul>
      )}
      {list.hasNextPage && (
        <LoadMore
          loading={list.isFetchingNextPage}
          failed={list.isFetchNextPageError}
          onLoad={() => void list.fetchNextPage()}
        />
      )}
    </section>
  );
}

interface StatusFilterProps {
  value: VideoStatus | undefined;
  onChange: (status: VideoStatus | undefined) => void;
}

function StatusFilter({ value, onChange }: StatusFilterProps) {
  return (
    <label className="flex items-center gap-2 text-sm text-muted">
      Mostrar
      <select
        className="field min-h-10 w-auto pr-8 text-sm"
        value={value ?? ''}
        onChange={(event) => {
          onChange(
            (event.target.value || undefined) as VideoStatus | undefined,
          );
        }}
      >
        <option value="">Todos</option>
        {Object.entries(statusLabels).map(([status, label]) => (
          <option key={status} value={status}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}

interface LoadMoreProps {
  loading: boolean;
  failed: boolean;
  onLoad: () => void;
}

function LoadMore({ loading, failed, onLoad }: LoadMoreProps) {
  const label = failed ? 'Tentar de novo' : 'Carregar mais';

  return (
    <div className="mt-5 flex flex-col items-center gap-3">
      {failed && (
        <Notice tone="danger">Não deu para carregar mais vídeos.</Notice>
      )}
      <Button variant="ghost" busy={loading} onClick={onLoad}>
        {loading ? 'Carregando' : label}
      </Button>
    </div>
  );
}

function VideoItem({ video }: { video: Video }) {
  const { filename, status } = video;

  return (
    <li className="grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-x-4 gap-y-3 p-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
      <Link
        to="/videos/$id"
        resetScroll={false}
        params={{ id: video.id }}
        aria-label={`Ver detalhes de ${filename}`}
        className="rounded-lg"
      >
        <Thumbnail video={video} />
      </Link>
      <div className="min-w-0">
        <h3 className="truncate font-semibold" title={filename}>
          {filename}
        </h3>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
          <StatusBadge status={status} />
          <span
            className={`tabular-nums ${status === 'FAILED' ? 'text-danger' : 'text-muted'}`}
          >
            {videoSummary(video)}
          </span>
        </div>
      </div>
    </li>
  );
}
