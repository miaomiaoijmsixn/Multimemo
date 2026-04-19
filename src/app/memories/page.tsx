"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Play,
  Pause,
  Trash2,
  Loader2,
  ImageIcon,
  Clock,
  ChevronLeft,
  Volume2,
} from "lucide-react";

/* ──────────────── Types ──────────────── */

interface PlogItem {
  id: string;
  imageUrl: string;
  audioUrl: string | null;
  rawText: string | null;
  polishedText: string | null;
  style: string;
  createdAt: string;
}

const STYLE_LABELS: Record<string, { name: string; emoji: string }> = {
  playful: { name: "童趣手写", emoji: "🎨" },
  literary: { name: "文艺清新", emoji: "🌿" },
  modern: { name: "简约现代", emoji: "◻️" },
  vintage: { name: "复古胶片", emoji: "📷" },
};

/* ──────────────── Component ──────────────── */

export default function MemoriesPage() {
  const [plogs, setPlogs] = useState<PlogItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  /* ──── Fetch Plogs ──── */
  const fetchPlogs = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/plogs");
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "获取失败");
      }
      const data = await res.json();
      setPlogs(data.plogs || []);
    } catch (err) {
      console.error("Fetch plogs error:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPlogs();
  }, [fetchPlogs]);

  /* ──── Audio Play/Pause ──── */
  const togglePlay = useCallback(
    (plog: PlogItem) => {
      if (!plog.audioUrl) return;

      if (playingId === plog.id) {
        // Stop current
        audioRef.current?.pause();
        audioRef.current = null;
        setPlayingId(null);
        return;
      }

      // Stop previous
      audioRef.current?.pause();

      const audio = new Audio(plog.audioUrl);
      audio.onended = () => {
        setPlayingId(null);
        audioRef.current = null;
      };
      audio.onerror = () => {
        setPlayingId(null);
        audioRef.current = null;
      };
      audio.play().catch(() => {
        setPlayingId(null);
      });
      audioRef.current = audio;
      setPlayingId(plog.id);
    },
    [playingId]
  );

  /* ──── Delete ──── */
  const handleDelete = useCallback(
    async (id: string) => {
      setDeletingId(id);
      try {
        const res = await fetch("/api/plogs", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id }),
        });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || "删除失败");
        }
        setPlogs((prev) => prev.filter((p) => p.id !== id));
        // Stop audio if deleting currently playing
        if (playingId === id) {
          audioRef.current?.pause();
          audioRef.current = null;
          setPlayingId(null);
        }
      } catch (err) {
        console.error("Delete error:", err);
      } finally {
        setDeletingId(null);
      }
    },
    [playingId]
  );

  /* ──── Format date ──── */
  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      const month = d.getMonth() + 1;
      const day = d.getDate();
      const hours = d.getHours().toString().padStart(2, "0");
      const mins = d.getMinutes().toString().padStart(2, "0");
      return `${month}月${day}日 ${hours}:${mins}`;
    } catch {
      return "";
    }
  };

  /* ──── Render ──── */
  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card/80 backdrop-blur-md border-b border-border/50 px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center hover:bg-primary/20 transition-morandi"
            >
              <ChevronLeft className="w-4 h-4 text-foreground" />
            </Link>
            <h1 className="text-lg font-semibold text-foreground tracking-tight">
              我的记忆
            </h1>
            <span className="text-xs text-muted-foreground ml-1">
              {plogs.length} 条
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-4">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
            <p className="text-sm text-muted-foreground">加载中...</p>
          </div>
        ) : plogs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4">
            <div className="w-20 h-20 rounded-3xl bg-muted/50 flex items-center justify-center">
              <ImageIcon className="w-8 h-8 text-muted-foreground/40" />
            </div>
            <div className="text-center">
              <p className="text-foreground font-medium mb-1">
                还没有记忆
              </p>
              <p className="text-sm text-muted-foreground">
                去首页制作你的第一个 Plog 吧
              </p>
            </div>
            <Link href="/">
              <Button
                variant="outline"
                className="rounded-xl mt-2 gap-1.5"
              >
                去制作
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {plogs.map((plog) => {
              const styleInfo = STYLE_LABELS[plog.style] || STYLE_LABELS.playful;
              const isPlaying = playingId === plog.id;
              const isDeleting = deletingId === plog.id;

              return (
                <div
                  key={plog.id}
                  className="group rounded-2xl bg-card border border-border/40 overflow-hidden shadow-sm hover:shadow-md transition-morandi"
                >
                  {/* Image */}
                  <div className="relative aspect-[4/3] overflow-hidden bg-muted/20">
                    <img
                      src={plog.imageUrl}
                      alt="Plog"
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                    {/* Audio play overlay */}
                    {plog.audioUrl && (
                      <button
                        onClick={() => togglePlay(plog)}
                        className={`
                          absolute bottom-3 right-3 w-12 h-12 rounded-full
                          flex items-center justify-center shadow-lg
                          transition-morandi
                          ${
                            isPlaying
                              ? "bg-primary text-primary-foreground scale-110"
                              : "bg-card/90 backdrop-blur-sm text-foreground hover:bg-card"
                          }
                        `}
                      >
                        {isPlaying ? (
                          <Pause className="w-5 h-5" />
                        ) : (
                          <Play className="w-5 h-5 ml-0.5" />
                        )}
                      </button>
                    )}
                    {/* Playing indicator */}
                    {isPlaying && (
                      <div className="absolute bottom-3 left-3 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary/90 text-primary-foreground text-xs">
                        <Volume2 className="w-3 h-3" />
                        <span>播放中</span>
                        <span className="flex gap-0.5">
                          <span className="w-0.5 h-3 bg-primary-foreground rounded-full animate-pulse" />
                          <span className="w-0.5 h-3 bg-primary-foreground rounded-full animate-pulse [animation-delay:0.15s]" />
                          <span className="w-0.5 h-3 bg-primary-foreground rounded-full animate-pulse [animation-delay:0.3s]" />
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Info bar */}
                  <div className="px-4 py-3 flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      {/* Style badge + date */}
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-xs text-foreground">
                          <span>{styleInfo.emoji}</span>
                          <span>{styleInfo.name}</span>
                        </span>
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatDate(plog.createdAt)}
                        </span>
                      </div>
                      {/* Polished text */}
                      {plog.polishedText && (
                        <p className="text-sm text-foreground/80 line-clamp-2 leading-relaxed">
                          {plog.polishedText}
                        </p>
                      )}
                    </div>
                    {/* Delete button */}
                    <button
                      onClick={() => handleDelete(plog.id)}
                      disabled={isDeleting}
                      className="flex-shrink-0 ml-3 w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground/40 hover:text-destructive hover:bg-destructive/10 transition-morandi disabled:opacity-50"
                    >
                      {isDeleting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="py-3 text-center">
        <p className="text-xs text-muted-foreground/50">
          Plog · 用声音记录每一帧
        </p>
      </footer>
    </div>
  );
}
