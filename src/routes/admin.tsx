import { useEffect, useRef, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import type { Session } from "@supabase/supabase-js";
import { LogOut, Music2, Trash2, Upload } from "lucide-react";

import { getSupabaseClient } from "../lib/supabase";
import { SiteFooter } from "../components/SiteFooter";

type Collection = "ghazals" | "qawwali";
type AudioTrack = {
  id: string;
  collection: Collection;
  title: string;
  storage_path: string;
};

const bucketName = "mehfil-audio";
const maximumFileSize = 50 * 1024 * 1024;
const allowedExtensions = new Set(["mp3", "m4a", "aac", "ogg", "wav", "flac"]);
const mimeByExtension: Record<string, string> = {
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  aac: "audio/aac",
  ogg: "audio/ogg",
  wav: "audio/wav",
  flac: "audio/flac",
};
const collectionNames: Record<Collection, string> = {
  ghazals: "Ghazals",
  qawwali: "Qawwali",
};

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Manage Music — Mehfil" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: Admin,
});

function Admin() {
  const client = getSupabaseClient();
  const [session, setSession] = useState<Session | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [message, setMessage] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [tracks, setTracks] = useState<AudioTrack[]>([]);
  const [collection, setCollection] = useState<Collection>("ghazals");
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!client) {
      setMessage("Mehfil is not configured yet.");
      setIsAuthLoading(false);
      return;
    }

    let isCurrent = true;
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (isCurrent) setSession(nextSession);
    });

    void client.auth.getSession().then(({ data, error }) => {
      if (!isCurrent) return;
      if (error) setMessage("Could not check owner sign-in.");
      setSession(data.session);
      setIsAuthLoading(false);
    });

    return () => {
      isCurrent = false;
      subscription.unsubscribe();
    };
  }, [client]);

  useEffect(() => {
    if (!client || !session) {
      setIsAdmin(false);
      return;
    }

    let isCurrent = true;
    setIsAuthLoading(true);
    void client
      .from("site_admins")
      .select("user_id")
      .eq("user_id", session.user.id)
      .maybeSingle()
      .then(async ({ data, error }) => {
        if (!isCurrent) return;
        if (error) {
          console.error("Could not verify Mehfil admin access", error);
          setMessage(
            "Could not verify owner access. Check your Supabase configuration.",
          );
          setIsAdmin(false);
        } else if (!data) {
          setMessage("This account is not authorized to manage music.");
          setIsAdmin(false);
          await client.auth.signOut();
        } else {
          setMessage("");
          setIsAdmin(true);
        }
        setIsAuthLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [client, session]);

  useEffect(() => {
    if (!client || !isAdmin) return;

    let isCurrent = true;
    void client
      .from("site_audio_tracks")
      .select("id, collection, title, storage_path")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (!isCurrent) return;
        if (error) {
          console.error("Could not load uploaded audio tracks", error);
          setMessage("Could not load the audio library.");
          return;
        }
        setTracks((data ?? []) as AudioTrack[]);
      });

    return () => {
      isCurrent = false;
    };
  }, [client, isAdmin]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client) return;
    setIsBusy(true);
    setMessage("");
    try {
      const { error } = await client.auth.signInWithPassword({
        email,
        password,
      });
      if (error) setMessage("Sign-in failed. Check your email and password.");
    } catch (error) {
      console.error("Owner sign-in request failed", error);
      setMessage("Sign-in failed. Check your connection and try again.");
    } finally {
      setIsBusy(false);
    }
  }

  function onFileChange(nextFile: File | null) {
    setFile(nextFile);
    if (!nextFile) {
      setMessage("No file selected. Choose a file to confirm your selection.");
      return;
    }
    setMessage(
      `Selected file: ${nextFile.name} (${(nextFile.size / (1024 * 1024)).toFixed(1)} MB)`,
    );
    setTitle((current) =>
      current.trim()
        ? current
        : nextFile.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "),
    );
  }

  async function uploadTrack(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || !isAdmin) return;
    const selectedFile = file ?? fileInputRef.current?.files?.item(0) ?? null;
    if (!selectedFile) {
      setMessage("No file selected. Choose an audio file and try again.");
      return;
    }

    const extension = selectedFile.name.split(".").pop()?.toLowerCase() ?? "";
    if (!allowedExtensions.has(extension)) {
      setMessage("Choose an MP3, M4A, AAC, OGG, WAV, or FLAC audio file.");
      return;
    }
    if (selectedFile.size > maximumFileSize) {
      setMessage("The audio file must be 50 MB or smaller.");
      return;
    }
    const cleanTitle = title.trim();
    if (!cleanTitle || cleanTitle.length > 200) {
      setMessage("The track title must be between 1 and 200 characters.");
      return;
    }

    setIsBusy(true);
    setMessage("Uploading audio…");
    const safeFileName = selectedFile.name.replace(/[^a-zA-Z0-9._-]+/g, "-");
    const storagePath = `${collection}/${crypto.randomUUID()}-${safeFileName}`;
    const storage = client.storage.from(bucketName);

    try {
      const { error: uploadError } = await storage.upload(
        storagePath,
        selectedFile,
        {
          cacheControl: "3600",
          upsert: false,
          contentType: mimeByExtension[extension],
        },
      );
      if (uploadError) throw uploadError;

      const { error: trackError } = await client
        .from("site_audio_tracks")
        .insert({ collection, title: cleanTitle, storage_path: storagePath });

      if (trackError) {
        const { error: cleanupError } = await storage.remove([storagePath]);
        if (cleanupError) {
          console.error("Could not remove audio after metadata insert failed", {
            uploadPath: storagePath,
            error: cleanupError,
          });
        }
        throw trackError;
      }

      const { data, error: refreshError } = await client
        .from("site_audio_tracks")
        .select("id, collection, title, storage_path")
        .order("created_at", { ascending: false });
      setTitle("");
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (refreshError) {
        console.error(
          "Track uploaded but library refresh failed",
          refreshError,
        );
        setMessage("Track uploaded. Reload the page to refresh the library.");
      } else {
        setTracks((data ?? []) as AudioTrack[]);
        setMessage(
          "Track uploaded. It is now available on the listening page.",
        );
      }
    } catch (error) {
      console.error("Audio upload failed", error);
      setMessage(
        error instanceof Error
          ? `Upload failed: ${error.message}`
          : "Upload failed. Check your Supabase Storage configuration and try again.",
      );
    } finally {
      setIsBusy(false);
    }
  }

  async function removeTrack(track: AudioTrack) {
    if (!client || !isAdmin) return;
    if (!window.confirm(`Remove "${track.title}" from the music library?`)) {
      return;
    }
    setIsBusy(true);
    setMessage("");

    try {
      const { error: storageError } = await client.storage
        .from(bucketName)
        .remove([track.storage_path]);
      if (storageError) {
        setMessage(`Could not remove ${track.title}: ${storageError.message}`);
        return;
      }

      const { error: rowError } = await client
        .from("site_audio_tracks")
        .delete()
        .eq("id", track.id);
      if (rowError) {
        console.error(
          "Audio removed but track record could not be deleted",
          rowError,
        );
        setMessage(
          `The audio file was removed, but its library entry could not be deleted: ${rowError.message}`,
        );
        return;
      }

      setTracks((current) => current.filter((item) => item.id !== track.id));
      setMessage(`${track.title} was removed.`);
    } catch (error) {
      console.error("Could not remove audio track", error);
      setMessage(
        "Could not remove the track. Check your connection and try again.",
      );
    } finally {
      setIsBusy(false);
    }
  }

  async function signOut() {
    if (!client) return;
    try {
      const { error } = await client.auth.signOut();
      if (error) setMessage("Sign-out failed. Please try again.");
    } catch (error) {
      console.error("Owner sign-out request failed", error);
      setMessage("Sign-out failed. Please try again.");
    }
  }

  return (
    <main className="mehfil-page theme-ghazals">
      <div className="mehfil-shell admin-shell">
        <header className="mehfil-header admin-header">
          <div className="brand-mark" aria-hidden="true">
            <Music2 />
          </div>
          <p className="header-kicker">Owner library</p>
          <h1 className="page-title admin-title">Manage music</h1>
          <p className="page-subtitle">
            Upload authorized audio without redeploying the website.
          </p>
        </header>

        <section className="admin-content" aria-live="polite">
          {message && (
            <p className="admin-message" role="status">
              {message}
            </p>
          )}
          {!client ? (
            <p className="admin-message" role="status">
              Mehfil is not configured yet.
            </p>
          ) : isAuthLoading ? (
            <p className="admin-message" role="status">
              Checking owner access…
            </p>
          ) : !isAdmin ? (
            <form className="admin-form login-form" onSubmit={signIn}>
              <label>
                Email
                <input
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.currentTarget.value)}
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.currentTarget.value)}
                />
              </label>
              <button className="admin-submit" type="submit" disabled={isBusy}>
                {isBusy ? "Signing in…" : "Sign in"}
              </button>
            </form>
          ) : (
            <>
              <div className="admin-actions">
                <span>Signed in: {session?.user.email}</span>
                <button
                  className="admin-signout"
                  type="button"
                  onClick={() => void signOut()}
                >
                  <LogOut aria-hidden="true" />
                  Sign out
                </button>
              </div>

              <form className="admin-form upload-form" onSubmit={uploadTrack}>
                <label>
                  Collection
                  <select
                    value={collection}
                    onChange={(event) =>
                      setCollection(event.currentTarget.value as Collection)
                    }
                  >
                    <option value="ghazals">Ghazals</option>
                    <option value="qawwali">Qawwali</option>
                  </select>
                </label>
                <label>
                  Track title
                  <input
                    type="text"
                    maxLength={200}
                    required
                    value={title}
                    onChange={(event) => setTitle(event.currentTarget.value)}
                  />
                </label>
                <label>
                  Audio file
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*,.mp3,.m4a,.aac,.ogg,.wav,.flac"
                    onChange={(event) =>
                      onFileChange(event.currentTarget.files?.[0] ?? null)
                    }
                  />
                  <span className="admin-help">
                    MP3, M4A, AAC, OGG, WAV, or FLAC; maximum 50 MB.
                  </span>
                </label>
                <button
                  className="admin-submit"
                  type="submit"
                  disabled={isBusy}
                >
                  <Upload aria-hidden="true" />
                  {isBusy ? "Working…" : "Upload track"}
                </button>
              </form>

              <div className="admin-library">
                <h2>Uploaded tracks</h2>
                {tracks.length === 0 ? (
                  <p>No audio has been uploaded yet.</p>
                ) : (
                  <ul className="track-list">
                    {tracks.map((track) => (
                      <li key={track.id} className="admin-track">
                        <span className="admin-track-info">
                          <strong>{track.title}</strong>
                          <span>{collectionNames[track.collection]}</span>
                        </span>
                        <button
                          className="admin-delete"
                          type="button"
                          disabled={isBusy}
                          aria-label={`Remove ${track.title}`}
                          onClick={() => void removeTrack(track)}
                        >
                          <Trash2 aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}

        </section>

        <footer className="page-footer">
          <Link to="/">Back to Mehfil</Link>
        </footer>
        <SiteFooter />
      </div>
    </main>
  );
}
