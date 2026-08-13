"use client";
import React, { useState, useEffect, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";

import {
    Play,
    Pause,
    Trash2,
    Loader2,
    ImageIcon,
    Clock,
    Volume2,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Download,
    X,
    Wind,
    Upload,
} from "lucide-react";

import Image from "next/image";
import { saveUploadUrls } from "@/lib/upload-store";
import PlogApp from "@/components/PlogApp";
import MemoryChime from "@/components/MemoryChime";

interface PlogItem {
    id: string;
    imageUrl: string;
    audioUrl: string | null;
    rawText: string | null;
    polishedText: string | null;
    style: string;
    fontStyle: string;
    emotion: string | null;
    createdAt: string;
}

interface DayGroup {
    date: string;
    label: string;
    plogs: PlogItem[];
}

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];

function formatDayLabel(dateStr: string): string {
    const d = new Date(dateStr);
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const day = d.getDate();
    const weekday = WEEKDAYS[d.getDay()];
    return `${year}年${month}月${day}日 周${weekday}`;
}

function formatDateShort(dateStr: string): string {
    const d = new Date(dateStr);
    const hours = d.getHours().toString().padStart(2, "0");
    const mins = d.getMinutes().toString().padStart(2, "0");
    return `${hours}:${mins}`;
}

function groupByDay(plogs: PlogItem[]): DayGroup[] {
    const groups: Map<string, PlogItem[]> = new Map();

    for (const plog of plogs) {
        const day = (plog.createdAt || "").slice(0, 10);

        if (!groups.has(day))
            groups.set(day, []);

        groups.get(day)!.push(plog);
    }

    const sorted = Array.from(groups.entries()).sort(([a], [b]) => b.localeCompare(a)).map(([date, plogs]) => ({
        date,
        label: formatDayLabel(date),

        plogs: plogs.sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
    }));

    return sorted;
}

function getAvailableMonths(plogs: PlogItem[]): {
    year: number;
    month: number;
    label: string;
}[] {
    const monthSet = new Set<string>();

    for (const plog of plogs) {
        const d = new Date(plog.createdAt);
        const key = `${d.getFullYear()}-${d.getMonth()}`;
        monthSet.add(key);
    }

    return Array.from(monthSet).map(key => {
        const [y, m] = key.split("-").map(Number);

        return {
            year: y,
            month: m,
            label: `${y}年${m + 1}月`
        };
    }).sort((a, b) => b.year - a.year || b.month - a.month);
}

export default function HomePage() {
    const [plogs, setPlogs] = useState<PlogItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [playingId, setPlayingId] = useState<string | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [selectedMonth, setSelectedMonth] = useState<string>("");
    const [showMonthPicker, setShowMonthPicker] = useState(false);
    const [previewPlog, setPreviewPlog] = useState<PlogItem | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const timelineRef = useRef<HTMLDivElement>(null);
    const [activeTab, setActiveTab] = useState<"upload" | "chime" | "timeline">("timeline");
    const [uploadKey, setUploadKey] = useState(0);
    const fileInputRef = useRef<HTMLInputElement>(null);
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

    // Re-fetch plogs when page gains focus (e.g. user returns from create page after saving)
    useEffect(() => {
        const handleFocus = () => { fetchPlogs(); };
        window.addEventListener("focus", handleFocus);
        return () => { window.removeEventListener("focus", handleFocus); };
    }, [fetchPlogs]);

    const togglePlay = useCallback((plog: PlogItem) => {
        if (!plog.audioUrl)
            return;

        if (playingId === plog.id) {
            audioRef.current?.pause();
            audioRef.current = null;
            setPlayingId(null);
            return;
        }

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
    }, [playingId]);

    const handleDelete = useCallback(async (id: string) => {
        setDeletingId(id);

        try {
            const res = await fetch(`/api/plogs?id=${encodeURIComponent(id)}`, {
                method: "DELETE"
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.error || "删除失败");
            }

            setPlogs(prev => prev.filter(p => p.id !== id));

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
    }, [playingId]);

    /* Click upload entry → open file picker directly */
    const handleUploadClick = useCallback(() => {
        fileInputRef.current?.click();
    }, []);

    /* After files are selected → save to IndexedDB → navigate to create page */
    const handleFileSelected = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;

        const imageDataUrls: string[] = [];
        for (const file of Array.from(files)) {
            if (file.type.startsWith("image/")) {
                const dataUrl = await new Promise<string>((resolve) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result as string);
                    reader.readAsDataURL(file);
                });
                imageDataUrls.push(dataUrl);
            }
        }

        if (imageDataUrls.length > 0) {
            try {
                await saveUploadUrls(imageDataUrls);
            } catch {
                // IndexedDB failed, fallback: navigate and let user pick again
            }
            setActiveTab("upload");
            setUploadKey(prev => prev + 1);
        }

        if (fileInputRef.current) fileInputRef.current.value = "";
    }, []);

    const scrollToMonth = useCallback((monthKey: string) => {
        setSelectedMonth(monthKey);
        setShowMonthPicker(false);
        const el = document.getElementById(`day-${monthKey}`);

        if (el) {
            el.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        }
    }, []);

    /* Download image via fetch+blob to avoid cross-origin issues */
    const handleDownloadImage = useCallback(async (imageUrl: string, filename: string) => {
        try {
            const response = await fetch(imageUrl);
            const blob = await response.blob();
            const blobUrl = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = blobUrl;
            link.download = filename;
            link.click();
            URL.revokeObjectURL(blobUrl);
        } catch {
            // Fallback: open in new tab
            window.open(imageUrl, "_blank");
        }
    }, []);

    const dayGroups = groupByDay(plogs);
    const availableMonths = getAvailableMonths(plogs);

    return (
        <div className="min-h-screen bg-background flex flex-col">
            {activeTab === "timeline" && (<>
            {/* Header */}
            <header
                className="sticky top-0 z-50 bg-card/80 backdrop-blur-md border-b border-border/50 px-4 py-3">
                <div className="max-w-2xl mx-auto flex items-center">
                    <div className="flex items-center gap-2">
                        <h1
                            className="text-lg font-semibold text-foreground tracking-tight"
                            style={{
                                fontFamily: "\"Noto Serif SC\", serif",
                                fontSize: "16px",
                                textAlign: "left",
                                fontWeight: "bold"
                            }}>我的回忆</h1>
                        <span
                            className="text-xs text-muted-foreground ml-1"
                            style={{
                                fontSize: "10px",
                                textAlign: "left"
                            }}>
                            {plogs.length}条</span>
                    </div>
                </div>
            </header>

            <main ref={timelineRef} className="flex-1 max-w-2xl mx-auto w-full px-4 py-4">
                {/* Upload entry */}
                <div
                    className="mb-3 cursor-pointer group"
                    onClick={handleUploadClick}>
                    <div
                        className="flex items-center gap-4 p-4 rounded-2xl bg-card border border-border/40 shadow-sm hover:shadow-md transition-morandi"
                        style={{
                            boxShadow: "none"
                        }}>
                        {/* 2.5D Diary Icon */}
                        <div className="w-16 h-16 flex-shrink-0 relative">
                            <Image
                                src="/diary-icon.png"
                                alt="上传记忆"
                                width={64}
                                height={64}
                                className="w-full h-full object-contain drop-shadow-md"
                                priority />
                        </div>
                        <div className="flex-1 min-w-0">
                            <p
                                className="text-foreground font-medium text-sm"
                                style={{
                                    fontFamily: "\"Noto Serif SC\", serif",
                                    fontWeight: "bold",
                                    fontSize: "18px"
                                }}>上传记忆</p>
                            <p
                                className="text-xs text-muted-foreground mt-0.5"
                                style={{
                                    fontFamily: "\"Noto Serif SC\", serif",
                                    fontSize: "11px"
                                }}>选择照片，录音配文，制作你的图片日记</p>
                        </div>
                        <div
                            className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                            <ChevronRight className="w-4 h-4 text-foreground" />
                        </div>
                    </div>
                </div>
                {/* Hidden file input */}
                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleFileSelected} />

                {/* Month filter - below upload entry, left aligned */}
                {availableMonths.length > 0 && (
                  <div className="mb-4">
                    <button
                        onClick={() => setShowMonthPicker(!showMonthPicker)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-primary/10 text-xs text-foreground hover:bg-primary/20 transition-morandi"
                        style={{
                            fontFamily: "\"Noto Serif SC\", serif"
                        }}>
                        <Clock className="w-3 h-3" />
                        {selectedMonth || "全部时间"}
                        <ChevronDown className="w-3 h-3" />
                    </button>
                    {showMonthPicker && <div
                        className="mt-2 p-2 rounded-xl bg-card border border-border/50 shadow-lg"
                        style={{ maxWidth: "320px" }}>
                        <div className="grid grid-cols-4 gap-1.5">
                            <button
                                onClick={() => {
                                    setSelectedMonth("");
                                    setShowMonthPicker(false);
                                }}
                                className={`px-2 py-1.5 rounded-lg text-xs transition-morandi ${!selectedMonth ? "bg-primary/20 text-foreground font-medium" : "text-muted-foreground hover:bg-muted/50"}`}>全部
                            </button>
                            {availableMonths.map(m => <button
                                key={`${m.year}-${m.month}`}
                                onClick={() => scrollToMonth(`${m.year}-${String(m.month + 1).padStart(2, "0")}`)}
                                className={`px-2 py-1.5 rounded-lg text-xs transition-morandi ${selectedMonth === `${m.year}-${String(m.month + 1).padStart(2, "0")}` ? "bg-primary/20 text-foreground font-medium" : "text-muted-foreground hover:bg-muted/50"}`}>
                                {m.label}
                            </button>)}
                        </div>
                    </div>}
                  </div>
                )}

                {isLoading ? <div className="flex flex-col items-center justify-center py-20 gap-3">
                    <Loader2 className="w-8 h-8 text-primary animate-spin" />
                    <p className="text-sm text-muted-foreground">加载中...</p>
                </div> : plogs.length === 0 ? <div className="flex flex-col items-center justify-center py-20 gap-4">
                    <div
                        className="w-20 h-20 rounded-3xl bg-muted/50 flex items-center justify-center">
                        <ImageIcon className="w-8 h-8 text-muted-foreground/40" />
                    </div>
                    <div className="text-center">
                        <p className="text-foreground font-medium mb-1">还没有记忆</p>
                        <p className="text-sm text-muted-foreground">点击上方日记本，制作你的第一个 Plog</p>
                    </div>
                </div> : <div className="relative pl-6">
                    {/* Timeline line */}
                    <div className="absolute left-3 top-0 bottom-0 w-0.5 bg-border/50" />
                    {dayGroups.map(group => {
                        const monthKey = group.date.slice(0, 7);

                        return (
                            <div key={group.date} id={`day-${monthKey}`} className="mb-6 scroll-mt-20">
                                {/* Day label */}
                                <div className="flex items-center gap-2 mb-3 -ml-6">
                                    <div
                                        className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 z-10">
                                        <div className="w-2 h-2 rounded-full bg-primary" />
                                    </div>
                                    <span
                                        className="text-sm font-medium text-foreground"
                                        style={{
                                            fontFamily: "\"Noto Serif SC\", serif",
                                            fontWeight: "normal"
                                        }}>{group.label}</span>
                                </div>
                                {/* Cards */}
                                <div className="ml-0">
                                    {group.plogs.length === 1 ? <PlogCard
                                        plog={group.plogs[0]}
                                        isPlaying={playingId === group.plogs[0].id}
                                        isDeleting={deletingId === group.plogs[0].id}
                                        onPlay={togglePlay}
                                        onDelete={handleDelete}
                                        onPreview={setPreviewPlog}
                                        showTime={true} /> : <div className="flex gap-3 overflow-x-auto custom-scrollbar pb-2 -mx-1 px-1">
                                        {group.plogs.map(plog => <div key={plog.id} className="flex-shrink-0 w-56">
                                            <PlogCard
                                                plog={plog}
                                                isPlaying={playingId === plog.id}
                                                isDeleting={deletingId === plog.id}
                                                onPlay={togglePlay}
                                                onDelete={handleDelete}
                                                onPreview={setPreviewPlog}
                                                showTime={true} />
                                        </div>)}
                                    </div>}
                                </div>
                            </div>
                        );
                    })}
                </div>}
            </main>
            <footer className="py-3 text-center">
                <p className="text-xs text-muted-foreground/50">Plog · 用声音记录每一帧</p>
            </footer>

            {/* Image Preview Lightbox */}
            {previewPlog && (
                <div
                    className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
                    onClick={() => setPreviewPlog(null)}>
                    {/* Close button */}
                    <button
                        onClick={() => setPreviewPlog(null)}
                        className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 backdrop-blur-sm flex items-center justify-center text-white hover:bg-white/20 transition-colors z-10">
                        <X className="w-5 h-5" />
                    </button>
                    {/* Image */}
                    <img
                        src={previewPlog.imageUrl}
                        alt="Preview"
                        className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    />
                    {/* Download button */}
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            handleDownloadImage(previewPlog.imageUrl, `plog_${previewPlog.id}.png`);
                        }}
                        className="absolute bottom-6 right-6 w-12 h-12 rounded-full bg-white/15 backdrop-blur-sm flex items-center justify-center text-white hover:bg-white/25 transition-colors shadow-lg"
                        title="下载图片">
                        <Download className="w-5 h-5" />
                    </button>
                    {/* Emotion tag in preview */}
                    {previewPlog.emotion && (
                        <div
                            className="absolute top-4 left-4 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm text-sm text-white font-medium shadow-sm"
                            style={{ fontFamily: "\"Noto Serif SC\", serif" }}>
                            {previewPlog.emotion}
                        </div>
                    )}
                </div>
            )}
                </>)}
                {activeTab === "upload" && <PlogApp key={uploadKey} />}
                {activeTab === "chime" && <MemoryChime />}
                <nav className="flex-shrink-0 border-t border-border bg-card/60 backdrop-blur-sm">
                    <div className="flex items-center justify-around h-16">
                        <button onClick={() => setActiveTab("upload")} className={`flex flex-col items-center gap-1 px-4 py-2 rounded-lg transition-morandi ${activeTab === "upload" ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}>
                            <Upload className="w-5 h-5" />
                            <span className="text-xs">记忆上传</span>
                        </button>
                        <button onClick={() => setActiveTab("chime")} className={`flex flex-col items-center gap-1 px-4 py-2 rounded-lg transition-morandi ${activeTab === "chime" ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}>
                            <Wind className="w-5 h-5" />
                            <span className="text-xs">记忆风铃</span>
                        </button>
                        <button onClick={() => setActiveTab("timeline")} className={`flex flex-col items-center gap-1 px-4 py-2 rounded-lg transition-morandi ${activeTab === "timeline" ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}>
                            <Clock className="w-5 h-5" />
                            <span className="text-xs">时光轴</span>
                        </button>
                    </div>
                </nav>
        </div>
    );
}

interface PlogCardProps {
    plog: PlogItem;
    isPlaying: boolean;
    isDeleting: boolean;
    onPlay: (plog: PlogItem) => void;
    onDelete: (id: string) => void;
    onPreview: (plog: PlogItem) => void;
    showTime: boolean;
}

function PlogCard(
    {
        plog,
        isPlaying,
        isDeleting,
        onPlay,
        onDelete,
        onPreview,
        showTime
    }: PlogCardProps
) {
    return (
        <div
            className="rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition-morandi group">
            {/* Image area - fully visible, no overlay */}
            <div
                className="relative aspect-[4/3] overflow-hidden bg-muted/20 cursor-pointer"
                onClick={() => onPreview(plog)}>
                <img
                    src={plog.imageUrl}
                    alt="Plog"
                    className="w-full h-full object-cover"
                    loading="lazy" />
                {/* Playing indicator */}
                {isPlaying && <div
                    className="absolute top-2 left-2 flex items-center gap-1 px-2 py-1 rounded-full bg-primary/90 text-primary-foreground text-xs">
                    <Volume2 className="w-3 h-3" />
                    <span className="flex gap-0.5">
                        <span className="w-0.5 h-2.5 bg-primary-foreground rounded-full animate-pulse" />
                        <span
                            className="w-0.5 h-2.5 bg-primary-foreground rounded-full animate-pulse [animation-delay:0.15s]" />
                        <span
                            className="w-0.5 h-2.5 bg-primary-foreground rounded-full animate-pulse [animation-delay:0.3s]" />
                    </span>
                </div>}
            </div>
            {/* Frosted glass info area below the image */}
            <div
                className="p-3"
                style={{
                    background: "linear-gradient(to bottom, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.85) 100%)",
                    backdropFilter: "blur(16px)",
                    WebkitBackdropFilter: "blur(16px)",
                }}
            >
                {/* Emotion tag + time row */}
                <div className="flex items-center gap-1.5">
                    {plog.emotion && <span
                        className="px-1.5 py-0.5 rounded-full bg-black/10 text-[10px] text-foreground/80 font-medium"
                        style={{
                            fontFamily: "\"Noto Serif SC\", serif"
                        }}>
                        {plog.emotion}
                    </span>}
                    {showTime && <span
                        className="text-[10px] text-foreground/50 flex items-center gap-0.5"
                        style={{
                            fontFamily: "\"Noto Serif SC\", serif"
                        }}>
                        <Clock className="w-2 h-2" />
                        {formatDateShort(plog.createdAt)}
                    </span>}
                    <div className="flex-1" />
                    {/* Audio play button */}
                    {plog.audioUrl && <button
                        onClick={e => {
                            e.stopPropagation();
                            onPlay(plog);
                        }}
                        className={`w-7 h-7 rounded-full flex items-center justify-center transition-morandi ${isPlaying ? "bg-primary text-primary-foreground scale-110 shadow-md" : "bg-black/10 text-foreground/70 hover:bg-black/20"}`}>
                        {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 ml-[1px]" />}
                    </button>}
                    {/* Delete button */}
                    <button
                        onClick={e => {
                            e.stopPropagation();
                            onDelete(plog.id);
                        }}
                        disabled={isDeleting}
                        className="w-7 h-7 rounded-full flex items-center justify-center text-foreground/30 hover:text-destructive hover:bg-destructive/10 transition-morandi disabled:opacity-50">
                        {isDeleting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                    </button>
                </div>
                {/* Polished text preview */}
                {plog.polishedText && <p
                    className="text-xs text-foreground/75 line-clamp-2 leading-relaxed mt-1"
                    style={{
                        fontFamily: "\"Noto Sans SC\", sans-serif"
                    }}>
                    {plog.polishedText}
                </p>}
            </div>
        </div>
    );
}