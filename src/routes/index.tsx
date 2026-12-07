import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { LockKeyhole, Music2, Pause, Play } from "lucide-react";

import {
  List as TabsList,
  Root as Tabs,
  Trigger as TabsTrigger,
} from "@radix-ui/react-tabs";
import { getSupabaseClient } from "../lib/supabase";
import { SiteFooter } from "../components/SiteFooter";

type Collection = "ghazals" | "qawwali";
type AudioTrack = {
  id: string;
  collection: Collection;
  title: string;
  storage_path: string;
};

type RecordGesture = {
  pointerId: number;
  previousAngle: number;
  moved: boolean;
};

const collectionNames: Record<Collection, string> = {
  ghazals: "Ghazals",
  qawwali: "Qawwali",
};

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Mehfil — Ghazals & Qawwali" },
      {
        name: "description",
        content: "Listen to a curated collection of Ghazals and Qawwali at Mehfil.",
      },
      { property: "og:title", content: "Mehfil — Ghazals & Qawwali" },
      {
        property: "og:description",
        content: "A listening room for curated Ghazals and Qawwali.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  const [collection, setCollection] = useState<Collection>("ghazals");
  const [tracks, setTracks] = useState<AudioTrack[]>([]);
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);
  const [selectedTrackId, setSelectedTrackId] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackError, setPlaybackError] = useState("");
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [recordRotation, setRecordRotation] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);
  const recordGestureRef = useRef<RecordGesture | null>(null);
  const suppressClickRef = useRef(false);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setMessage("Mehfil is not configured yet.");
      setIsError(true);
      setIsLoading(false);
      return;
    }

    let isCurrent = true;
    async function loadTracks(
      client: NonNullable<ReturnType<typeof getSupabaseClient>>,
    ) {
      try {
        const { data, error } = await client
          .from("site_audio_tracks")
          .select("id, collection, title, storage_path")
          .order("created_at", { ascending: false });

        if (!isCurrent) return;
        if (error) {
          console.error("Supabase audio library query failed", {
            code: error.code,
            message: error.message,
            details: error.details,
            hint: error.hint,
          });
          setMessage("Could not load the music library.");
          setIsError(true);
        } else {
          setTracks((data ?? []) as AudioTrack[]);
        }
      } catch (error) {
        if (!isCurrent) return;
        const detail =
          error instanceof Error
            ? { name: error.name, message: error.message }
            : { message: String(error) };
        console.error("Supabase audio library request failed", detail);
        setMessage("Could not connect to Mehfil.");
        setIsError(true);
      } finally {
        if (isCurrent) setIsLoading(false);
      }
    }

    void loadTracks(supabase);
    return () => {
      isCurrent = false;
    };
  }, []);

  function changeCollection(value: string) {
    if (value !== "ghazals" && value !== "qawwali") return;
    audioRef.current?.pause();
    audioRef.current?.removeAttribute("src");
    audioRef.current?.load();
    setCollection(value);
    setSelectedTrackId("");
    setPlaybackError("");
    setCurrentTime(0);
    setDuration(0);
    setRecordRotation(0);
  }

  function getAudioUrl(track: AudioTrack) {
    const client = getSupabaseClient();
    return (
      client?.storage.from("mehfil-audio").getPublicUrl(track.storage_path).data
        .publicUrl ?? ""
    );
  }

  function startTrack(track: AudioTrack, playErrorMessage: string) {
    const audio = audioRef.current;
    const url = getAudioUrl(track);
    setSelectedTrackId(track.id);
    setPlaybackError("");
    setCurrentTime(0);
    setDuration(0);
    setRecordRotation(0);
    if (!audio || !url) return;
    audio.src = url;
    audio.load();
    void audio.play().catch(() => {
      setPlaybackError(playErrorMessage);
    });
  }

  function selectTrack(track: AudioTrack) {
    startTrack(track, "Press play to start this track.");
  }

  function playNextTrack() {
    const currentIndex = collectionTracks.findIndex(
      (track) => track.id === selectedTrackId,
    );
    if (currentIndex < 0 || collectionTracks.length === 0) {
      setIsPlaying(false);
      return;
    }

    const nextTrack =
      collectionTracks[(currentIndex + 1) % collectionTracks.length];
    startTrack(nextTrack, "Autoplay was blocked. Press play to continue.");
  }

  function togglePlayback() {
    const audio = audioRef.current;
    if (!audio || !selectedTrackId) return;
    if (audio.paused) {
      void audio.play().catch(() => {
        setPlaybackError("This track could not be played.");
      });
    } else {
      audio.pause();
    }
  }

  function getPointerAngle(event: ReactPointerEvent<HTMLButtonElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    return Math.atan2(
      event.clientY - (bounds.top + bounds.height / 2),
      event.clientX - (bounds.left + bounds.width / 2),
    );
  }

  function startRecordGesture(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!selectedTrack) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    recordGestureRef.current = {
      pointerId: event.pointerId,
      previousAngle: getPointerAngle(event),
      moved: false,
    };
  }

  function moveRecordGesture(event: ReactPointerEvent<HTMLButtonElement>) {
    const gesture = recordGestureRef.current;
    const audio = audioRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId || !audio) return;

    const angle = getPointerAngle(event);
    let delta = angle - gesture.previousAngle;
    if (delta > Math.PI) delta -= 2 * Math.PI;
    if (delta < -Math.PI) delta += 2 * Math.PI;
    gesture.previousAngle = angle;

    if (Math.abs(delta) < 0.012 || !Number.isFinite(audio.duration)) return;
    gesture.moved = true;
    const rotationDegrees = (delta * 180) / Math.PI;
    setRecordRotation((rotation) => rotation + rotationDegrees);
    audio.currentTime = Math.max(
      0,
      Math.min(audio.duration, audio.currentTime + (delta * audio.duration) / (2 * Math.PI * 10)),
    );
    setCurrentTime(audio.currentTime);
  }

  function endRecordGesture(event: ReactPointerEvent<HTMLButtonElement>) {
    const gesture = recordGestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    suppressClickRef.current = gesture.moved;
    recordGestureRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function handleRecordClick() {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    togglePlayback();
  }

  function seekWithKeyboard(event: ReactKeyboardEvent<HTMLButtonElement>) {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    audio.currentTime = Math.max(
      0,
      Math.min(audio.duration, audio.currentTime + (event.key === "ArrowRight" ? 5 : -5)),
    );
    setCurrentTime(audio.currentTime);
  }

  function formatTime(seconds: number) {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const minutes = Math.floor(seconds / 60);
    const remainder = Math.floor(seconds % 60)
      .toString()
      .padStart(2, "0");
    return `${minutes}:${remainder}`;
  }

  const collectionTracks = tracks.filter(
    (track) => track.collection === collection,
  );
  const selectedTrack = tracks.find((track) => track.id === selectedTrackId);

  return (
    <main className={`mehfil-page theme-${collection}`}>
      <div className="mehfil-shell">
        <Link
          to="/admin"
          className="owner-access-button"
          aria-label="Owner sign-in"
          title="Owner sign-in"
        >
          <LockKeyhole aria-hidden="true" />
        </Link>
        <header className="mehfil-header">
          <div className="brand-mark" aria-hidden="true">
            <Music2 />
          </div>
          <p className="header-kicker">A listening room</p>
          <h1 className="page-title">Mehfil</h1>
        </header>

        <section
          className="collection-section"
          aria-label="Choose a music collection"
        >
          <Tabs value={collection} onValueChange={changeCollection}>
            <TabsList className="collection-tabs">
              <TabsTrigger className="collection-tab" value="ghazals">
                <span className="tab-title">Ghazals</span>
              </TabsTrigger>
              <TabsTrigger className="collection-tab" value="qawwali">
                <span className="tab-title">Qawwali</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="collection-intro">
            <h2 className="collection-title">{collectionNames[collection]}</h2>
          </div>

          <p
            className={
              isError ? "playlist-message is-error" : "playlist-message"
            }
            role="status"
          >
            {message}
          </p>

          <div
            className={
              collectionTracks.length > 0
                ? "player-area has-tracks"
                : "player-area"
            }
            aria-live="polite"
          >
            {isLoading ? (
              <div className="empty-player">
                <p className="empty-title">Loading…</p>
              </div>
            ) : collectionTracks.length > 0 ? (
              <div className="active-player">
                <button
                  className="player-control-button"
                  type="button"
                  onClick={handleRecordClick}
                  onPointerDown={startRecordGesture}
                  onPointerMove={moveRecordGesture}
                  onPointerUp={endRecordGesture}
                  onPointerCancel={endRecordGesture}
                  onKeyDown={seekWithKeyboard}
                  disabled={!selectedTrack}
                  aria-label={`${isPlaying ? "Pause" : "Play"}. Rotate the record clockwise to seek forward or counterclockwise to seek backward. Use the arrow keys to seek in 5-second steps.`}
                  aria-keyshortcuts="ArrowLeft ArrowRight Space"
                >
                  <span className="turntable" aria-hidden="true">
                    <span
                      className={
                        isPlaying
                          ? "record-art control-record is-spinning"
                          : "record-art control-record"
                      }
                      style={{ transform: `rotate(${recordRotation}deg)` }}
                    >
                      <span className="record-label" />
                    </span>
                    <span
                      className={
                        isPlaying
                          ? "record-tonearm tonearm-lowered"
                          : "record-tonearm"
                      }
                    />
                  </span>
                </button>
                <p className="vinyl-control-label" aria-live="polite">
                  {selectedTrack
                    ? `${formatTime(currentTime)} / ${formatTime(duration)} · ${isPlaying ? "Playing" : "Tap to play"}: ${selectedTrack.title}`
                    : "Choose a track below"}
                </p>
                {selectedTrack && (
                  <p className="vinyl-seek-hint">
                    Rotate the record clockwise to seek forward or
                    counterclockwise to seek backward. Use the arrow keys to
                    seek in 5-second steps.
                  </p>
                )}
                <audio
                  ref={audioRef}
                  className="audio-player"
                  preload="metadata"
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onEnded={playNextTrack}
                  onTimeUpdate={(event) =>
                    setCurrentTime(event.currentTarget.currentTime)
                  }
                  onLoadedMetadata={(event) =>
                    setDuration(event.currentTarget.duration)
                  }
                  onError={() => {
                    if (selectedTrackId) {
                      setPlaybackError("This audio file could not be loaded.");
                    }
                  }}
                  aria-label={
                    selectedTrack
                      ? `Audio controls for ${selectedTrack.title}`
                      : "Audio controls"
                  }
                />
                {playbackError && (
                  <p className="player-error">{playbackError}</p>
                )}
                <ul
                  className="track-list"
                  aria-label={`${collectionNames[collection]} tracks`}
                >
                  {collectionTracks.map((track) => (
                    <li key={track.id}>
                      <button
                        type="button"
                        className={
                          selectedTrackId === track.id
                            ? "track-item is-selected"
                            : "track-item"
                        }
                        onClick={() => selectTrack(track)}
                      >
                        <span className="track-item-icon" aria-hidden="true">
                          {selectedTrackId === track.id && isPlaying ? (
                            <Pause />
                          ) : (
                            <Play />
                          )}
                        </span>
                        <span className="track-item-title">{track.title}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="empty-player">
                <div className="record-art" aria-hidden="true">
                  <span className="record-label" />
                </div>
                <p className="empty-title">
                  {isError
                    ? "Music is unavailable."
                    : `No ${collectionNames[collection]} tracks are available yet.`}
                </p>
              </div>
            )}
          </div>
        </section>
        <SiteFooter />
      </div>
    </main>
  );
}
