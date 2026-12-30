import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

interface Announcement {
  id: number;
  text: string;
}

interface AnnouncementsContext {
  announcements: Announcement[];
  announce: (text: string) => void;
}

const keptAnnouncements = 20;

const Context = createContext<AnnouncementsContext>({
  announcements: [],
  announce: () => undefined,
});

export const useAnnounce = () => useContext(Context).announce;

export function AnnouncementsProvider({ children }: { children: ReactNode }) {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const announce = useCallback((text: string) => {
    setAnnouncements((earlier) => [
      ...earlier.slice(1 - keptAnnouncements),
      { id: lastId(earlier) + 1, text },
    ]);
  }, []);
  const context = useMemo(
    () => ({ announcements, announce }),
    [announcements, announce],
  );

  return <Context value={context}>{children}</Context>;
}

export function Announcer() {
  const { announcements } = useContext(Context);
  const [heardBefore] = useState(() => lastId(announcements));

  return (
    <div
      role="status"
      aria-label="Avisos"
      aria-atomic="false"
      className="sr-only"
    >
      {announcements
        .filter(({ id }) => id > heardBefore)
        .map(({ id, text }) => (
          <p key={id}>{text}</p>
        ))}
    </div>
  );
}

const lastId = (announcements: Announcement[]) => announcements.at(-1)?.id ?? 0;
