import { useInfiniteQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Button } from '../ui/button.tsx';
import { Notice } from '../ui/notice.tsx';
import type { Upload } from '../uploads/upload-manager.ts';
import { UploadActions } from '../uploads/upload-actions.tsx';
import { UploadProgress, UploadStatus } from '../uploads/upload-status.tsx';
import { useUploads } from '../uploads/use-uploads.ts';
import { panel, videoRow } from './list-styles.ts';
import { ProcessingProgress } from './processing-progress.tsx';
import { StatusAnnouncer } from './status-announcer.tsx';
import { StatusBadge } from './status-badge.tsx';
import { Thumbnail } from './thumbnail.tsx';
import { useAvailableActions } from './use-available-actions.ts';
import { useProcessingPercent } from './use-processing-percent.ts';
import {
  VideoActionDialog,
  type ActionDialog,
} from './video-action-dialog.tsx';
import { VideoActions } from './video-actions.tsx';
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

interface VideoListProps {
  status: VideoStatus | undefined;
  onStatusChange: (status: VideoStatus | undefined) => void;
  onPickFiles: () => void;
}

export function VideoList({
  status,
  onStatusChange,
  onPickFiles,
}: VideoListProps) {
  const { uploads, previews } = useUploads();
  const list = useInfiniteQuery(videosQuery(status));
  const [dialog, setDialog] = useState<ActionDialog>();
  const videos = list.data?.pages.flatMap((page) => page.items) ?? [];
  const rows = status
    ? withoutUploads(videos, uploads)
    : withUploads(videos, uploads);

  return (
    <section aria-labelledby="videos-title">
      <StatusAnnouncer videos={videos} uploads={uploads} />
      <div className="mb-4 flex min-h-10 flex-wrap items-center justify-between gap-3">
        <h2 id="videos-title" className="text-xl font-bold">
          Seus vídeos
        </h2>
        {(status || rows.length > 0) && (
          <StatusFilter value={status} onChange={onStatusChange} />
        )}
      </div>
      {list.isPending && <LoadingVideos />}
      {list.isLoadingError && (
        <VideosUnavailable onRetry={() => void list.refetch()} />
      )}
      {list.data && rows.length === 0 && (
        <NoVideos
          status={status}
          onShowAll={() => {
            onStatusChange(undefined);
          }}
          onPickFiles={onPickFiles}
        />
      )}
      {rows.length > 0 && (
        <ul className={`divide-y divide-line overflow-hidden ${panel}`}>
          {rows.map(({ video, upload }) => (
            <VideoItem
              key={upload ? `upload-${upload.key}` : video.id}
              video={video}
              upload={upload}
              preview={upload?.preview ?? previews.get(video.id)}
              onOpenDialog={setDialog}
            />
          ))}
        </ul>
      )}
      {list.data && list.hasNextPage && (
        <LoadMore
          key={status}
          loadedPages={list.data.pages.length}
          fetching={list.isFetching}
          failed={list.isFetchNextPageError}
          onLoad={() => void list.fetchNextPage()}
        />
      )}
      {dialog && <VideoActionDialog dialog={dialog} onChange={setDialog} />}
    </section>
  );
}

interface Row {
  video: Video;
  upload?: Upload;
}

function withUploads(videos: Video[], uploads: Upload[]): Row[] {
  const listed = new Set(videos.map(({ id }) => id));
  const uploadOf = new Map(uploads.map((upload) => [upload.video.id, upload]));
  return [
    ...uploads
      .filter(({ video }) => !listed.has(video.id))
      .map((upload) => ({ video: upload.video, upload })),
    ...videos.map((video) => ({ video, upload: uploadOf.get(video.id) })),
  ];
}

function withoutUploads(videos: Video[], uploads: Upload[]): Row[] {
  const uploading = new Set(uploads.map(({ video }) => video.id));
  return videos
    .filter(({ id }) => !uploading.has(id))
    .map((video) => ({ video }));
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
  loadedPages: number;
  fetching: boolean;
  failed: boolean;
  onLoad: () => void;
}

function LoadMore({ loadedPages, fetching, failed, onLoad }: LoadMoreProps) {
  const [wantedPages, setWantedPages] = useState(loadedPages);
  const loading = wantedPages > loadedPages && !failed;

  useEffect(() => {
    if (loading && !fetching) onLoad();
  });

  const label = failed ? 'Tentar de novo' : 'Carregar mais';

  return (
    <div className="mt-5 flex flex-col items-center gap-3">
      {failed && (
        <Notice tone="danger">Não deu para carregar mais vídeos.</Notice>
      )}
      <Button
        variant="ghost"
        busy={loading}
        onClick={() => {
          if (failed) onLoad();
          else setWantedPages(loadedPages + 1);
        }}
      >
        {loading ? 'Carregando' : label}
      </Button>
    </div>
  );
}

interface VideoItemProps extends Row {
  preview: string | undefined;
  onOpenDialog: (dialog: ActionDialog) => void;
}

function VideoItem({ video, upload, preview, onOpenDialog }: VideoItemProps) {
  const { filename, status } = video;
  const processingPercent = useProcessingPercent(video);
  const available = useAvailableActions(video);
  const thumbnail = (
    <Thumbnail
      video={video}
      preview={preview}
      progress={upload?.percent ?? processingPercent}
    />
  );

  return (
    <li className={videoRow}>
      {upload?.created === false ? (
        thumbnail
      ) : (
        <Link
          to="/videos/$id"
          resetScroll={false}
          params={{ id: video.id }}
          aria-label={`Ver detalhes de ${filename}`}
          className="rounded-lg"
        >
          {thumbnail}
        </Link>
      )}
      <div className="min-w-0">
        <h3 className="truncate font-semibold" title={filename}>
          {filename}
        </h3>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
          {upload ? (
            <UploadStatus upload={upload} />
          ) : (
            <>
              <StatusBadge status={status} />
              <span
                className={`tabular-nums ${status === 'FAILED' ? 'text-danger' : 'text-muted'}`}
              >
                {videoSummary(video)}
              </span>
            </>
          )}
        </div>
        {upload ? (
          <UploadProgress upload={upload} />
        ) : (
          <ProcessingProgress video={video} percent={processingPercent} />
        )}
      </div>
      <div className="col-span-2 flex flex-wrap justify-end gap-1 empty:hidden lg:col-span-1">
        {upload ? (
          <UploadActions upload={upload} />
        ) : (
          <VideoActions
            video={video}
            available={available}
            onOpenDialog={onOpenDialog}
          />
        )}
      </div>
    </li>
  );
}
