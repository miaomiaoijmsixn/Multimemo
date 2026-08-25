"use client";
import React, { useState, useEffect, useRef, useCallback, Suspense } from "react";

import {
    Play,
    Pause,
    Trash2,
    Loader2,
    ImageIcon,
    Clock,
    ChevronDown,
    Download,
    X,
    Wind,
    Upload,
    LayoutGrid,
} from "lucide-react";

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

interface MonthGroup {
    key: string;
    label: string;
    plogs: PlogItem[];
}

function formatDateDot(dateStr: string): string {
    const d = new Date(dateStr);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}.${m}.${day}`;
}

function groupByMonth(plogs: PlogItem[]): MonthGroup[] {
    const groups: Map<string, PlogItem[]> = new Map();

    for (const plog of plogs) {
        const d = new Date(plog.createdAt);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

        if (!groups.has(key))
            groups.set(key, []);

        groups.get(key)!.push(plog);
    }

    return Array.from(groups.entries()).sort(([a], [b]) => b.localeCompare(a)).map(([key, plogs]) => {
        const [y, m] = key.split("-").map(Number);

        return {
            key,
            label: `${y}年${m}月`,

            plogs: plogs.sort(
                (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            )
        };
    });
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

// 每张照片轻微错落的贴放角度，营造手贴上墙的手作感
const ROTATIONS = [-2, 1.5, -1, 2, -1.5, 1, -2.5, 0.5, -1.8, 1.2];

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
    const [activeTab, setActiveTab] = useState<"upload" | "chime" | "timeline">("upload");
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
            console.warn("Fetch plogs error:", err);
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

    // Re-fetch plogs when switching to timeline or chime tab
    useEffect(() => {
        if (activeTab === "timeline" || activeTab === "chime") {
            fetchPlogs();
        }
    }, [activeTab, fetchPlogs]);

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

            setPreviewPlog(prev => (prev?.id === id ? null : prev));
        } catch (err) {
            console.error("Delete error:", err);
        } finally {
            setDeletingId(null);
        }
    }, [playingId]);

    const scrollToMonth = useCallback((monthKey: string) => {
        setSelectedMonth(monthKey);
        setShowMonthPicker(false);
        const el = document.getElementById(`month-${monthKey}`);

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

    const monthGroups = groupByMonth(plogs);
    const availableMonths = getAvailableMonths(plogs);
    let cardIndex = 0;

    return (
        <div className="mm-stage">
        <div className="mm-phone">
        <div className="mm-scroll">
            {activeTab === "timeline" && (<>
            {/* Header */}
            <header
                className="sticky top-0 z-50 backdrop-blur-xl backdrop-saturate-150 bg-white/55 border-b border-white/60 px-4 py-3">
                <div className="max-w-2xl mx-auto flex items-center">
                    <div className="flex items-center gap-2">
                        <h1
                            className="text-lg font-semibold text-foreground tracking-tight"
                            style={{
                                fontFamily: "\"Noto Serif SC\", serif",
                                fontSize: "16px",
                                textAlign: "left",
                                fontWeight: "bold"
                            }}>回忆墙</h1>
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

            <main
                ref={timelineRef}
                className="flex-1 w-full py-5"
                style={{
                    background: `
                        radial-gradient(circle at 12% 6%, rgba(255,255,255,0.55) 0%, transparent 38%),
                        radial-gradient(circle at 88% 94%, rgba(170,188,212,0.4) 0%, transparent 42%),
                        linear-gradient(175deg, #eef1f6 0%, #e6ebf2 55%, #dfe5ed 100%)
                    `,
                }}>
                {/* Month filter */}
                {availableMonths.length > 0 && (
                  <div className="mb-5 px-4">
                    <button
                        onClick={() => setShowMonthPicker(!showMonthPicker)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/70 border border-white/90 text-xs text-[#4a5b73] shadow-sm hover:bg-white transition-morandi"
                        style={{
                            fontFamily: "\"Noto Serif SC\", serif"
                        }}>
                        <Clock className="w-3 h-3" />
                        {selectedMonth || "全部时间"}
                        <ChevronDown className="w-3 h-3" />
                    </button>
                    {showMonthPicker && <div
                        className="mt-2 p-2 rounded-xl bg-white border border-white/90 shadow-lg"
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
                        <p className="text-foreground font-medium mb-1">墙上还没有回忆</p>
                        <p className="text-sm text-muted-foreground">点击下方「记忆上传」，贴上第一张照片</p>
                    </div>
                </div> : <div className="px-4">
                    {monthGroups.map(group => (
                        <div key={group.key} id={`month-${group.key}`} className="mb-8 scroll-mt-20">
                            {/* Month label */}
                            <h2
                                className="mb-3 text-[15px]"
                                style={{
                                    fontFamily: "\"Noto Serif SC\", serif",
                                    color: "#4a5b73"
                                }}>{group.label}</h2>
                            {/* Wall grid */}
                            <div className="grid grid-cols-3 gap-4">
                                {group.plogs.map(plog => {
                                    const rotation = ROTATIONS[cardIndex++ % ROTATIONS.length];

                                    return (
                                        <PolaroidCard
                                            key={plog.id}
                                            plog={plog}
                                            isPlaying={playingId === plog.id}
                                            onPlay={togglePlay}
                                            onPreview={setPreviewPlog}
                                            rotation={rotation} />
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>}
            </main>
            <footer className="py-3 text-center">
                <p className="text-xs text-muted-foreground/50">Plog · 用声音记录每一帧</p>
            </footer>

            {/* Image Preview Lightbox */}
            {previewPlog && (
                <div
                    className="absolute inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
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
                    {/* Action buttons */}
                    <div className="absolute bottom-6 right-6 flex items-center gap-3">
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                handleDelete(previewPlog.id);
                            }}
                            disabled={deletingId === previewPlog.id}
                            className="w-12 h-12 rounded-full bg-white/15 backdrop-blur-sm flex items-center justify-center text-white hover:bg-destructive/60 transition-colors shadow-lg disabled:opacity-50"
                            title="删除">
                            {deletingId === previewPlog.id ? <Loader2 className="w-5 h-5 animate-spin" /> : <Trash2 className="w-5 h-5" />}
                        </button>
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                handleDownloadImage(previewPlog.imageUrl, `plog_${previewPlog.id}.png`);
                            }}
                            className="w-12 h-12 rounded-full bg-white/15 backdrop-blur-sm flex items-center justify-center text-white hover:bg-white/25 transition-colors shadow-lg"
                            title="下载图片">
                            <Download className="w-5 h-5" />
                        </button>
                    </div>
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
                {activeTab === "upload" && <Suspense><PlogApp embedded onSave={() => { fetchPlogs(); }} /></Suspense>}
                {activeTab === "chime" && <MemoryChime />}
                </div>
                <nav
                    className="flex-shrink-0 border-t border-white/60 relative z-30"
                    style={{
                        background: "rgba(255,255,255,0.55)",
                        backdropFilter: "blur(18px) saturate(160%)",
                        WebkitBackdropFilter: "blur(18px) saturate(160%)",
                    }}>
                    <div className="flex items-center justify-around h-16 max-w-2xl mx-auto">
                        <button onClick={() => setActiveTab("upload")} className={`flex flex-col items-center gap-1 px-4 py-2 rounded-xl transition-morandi ${activeTab === "upload" ? "text-[#33507a]" : "text-[#33507a]/40 hover:text-[#33507a]/70"}`}>
                            <Upload className="w-[18px] h-[18px]" />
                            <span className="text-[10px]">记忆上传</span>
                        </button>
                        <button onClick={() => setActiveTab("chime")} className={`flex flex-col items-center gap-1 px-4 py-2 rounded-xl transition-morandi ${activeTab === "chime" ? "text-[#33507a]" : "text-[#33507a]/40 hover:text-[#33507a]/70"}`}>
                            <Wind className="w-[18px] h-[18px]" />
                            <span className="text-[10px]">记忆风铃</span>
                        </button>
                        <button onClick={() => setActiveTab("timeline")} className={`flex flex-col items-center gap-1 px-4 py-2 rounded-xl transition-morandi ${activeTab === "timeline" ? "text-[#33507a]" : "text-[#33507a]/40 hover:text-[#33507a]/70"}`}>
                            <LayoutGrid className="w-[18px] h-[18px]" />
                            <span className="text-[10px]">回忆墙</span>
                        </button>
                    </div>
                </nav>
        </div>
        </div>
    );
}

interface PolaroidCardProps {
    plog: PlogItem;
    isPlaying: boolean;
    onPlay: (plog: PlogItem) => void;
    onPreview: (plog: PlogItem) => void;
    rotation: number;
}

const PIN_GRADIENT = "radial-gradient(circle at 32% 28%, #ffffff 0%, #8fb3e6 45%, #3f6aa8 100%)";

function PolaroidCard(
    {
        plog,
        isPlaying,
        onPlay,
        onPreview,
        rotation
    }: PolaroidCardProps
) {
    return (
        <div
            className="relative cursor-pointer transition-transform duration-200 hover:z-10 hover:scale-[1.04]"
            style={{ transform: `rotate(${rotation}deg)` }}
            onClick={() => onPreview(plog)}>
            <div
                className="relative bg-white pt-2 px-2 pb-7 rounded-[3px]"
                style={{
                    boxShadow: "0 10px 18px -6px rgba(50,70,100,0.35), 0 2px 4px rgba(50,70,100,0.15)"
                }}>
                {/* 图钉 */}
                <div
                    className="absolute left-1/2 -translate-x-1/2 -top-[7px] w-[13px] h-[13px] rounded-full z-20"
                    style={{
                        background: PIN_GRADIENT,
                        boxShadow: "0 2px 3px rgba(20,30,50,0.45)"
                    }} />
                {/* 照片 */}
                <div className="relative aspect-square overflow-hidden bg-muted/20">
                    <img
                        src={plog.imageUrl}
                        alt="回忆"
                        className="w-full h-full object-cover"
                        loading="lazy" />
                    {/* 音频迷你播放按钮 */}
                    {plog.audioUrl && <button
                        onClick={e => {
                            e.stopPropagation();
                            onPlay(plog);
                        }}
                        className={`absolute bottom-1 left-1 w-6 h-6 rounded-full flex items-center justify-center transition-transform ${isPlaying ? "scale-110" : ""}`}
                        style={{
                            background: isPlaying ? "#5c93d8" : "rgba(255,255,255,0.85)",
                            color: isPlaying ? "#fff" : "#3f6aa8",
                            boxShadow: "0 2px 5px rgba(0,0,0,0.25)"
                        }}>
                        {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 ml-[1px]" />}
                    </button>}
                    {/* 情绪贴纸 */}
                    {plog.emotion && <span
                        className="absolute -bottom-1.5 -right-1.5 px-1.5 py-0.5 rounded-full text-white whitespace-nowrap"
                        style={{
                            background: "linear-gradient(135deg, #8fb3e6, #5c93d8)",
                            boxShadow: "0 2px 4px rgba(50,70,100,0.3)",
                            fontFamily: "\"Noto Serif SC\", serif",
                            fontSize: "8px"
                        }}>
                        {plog.emotion}
                    </span>}
                </div>
                {/* 手写日期 */}
                <p
                    className="text-center mt-1.5 leading-none"
                    style={{
                        fontFamily: "'Ma Shan Zheng', cursive",
                        color: "#3f5a80",
                        fontSize: "13px"
                    }}>
                    {formatDateDot(plog.createdAt)}
                </p>
            </div>
        </div>
    );
}
