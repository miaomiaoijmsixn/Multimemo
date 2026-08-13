"use client";
import React, { useState, useEffect, useRef, useCallback } from "react";
import {
    Play,
    Pause,
    Trash2,
    Loader2,
    ImageIcon,
    Clock,
    Volume2,
    ChevronDown,
    ChevronRight,
    Download,
    X,
    Wind,
    Upload,
    Sparkles,
    Mic,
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
        if (!groups.has(day)) groups.set(day, []);
        groups.get(day)!.push(plog);
    }
    const sorted = Array.from(groups.entries())
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([date, plogs]) => ({
            date,
            label: formatDayLabel(date),
            plogs: plogs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
        }));
    return sorted;
}

function getAvailableMonths(plogs: PlogItem[]): { year: number; month: number; label: string }[] {
    const monthSet = new Set<string>();
    for (const plog of plogs) {
        const d = new Date(plog.createdAt);
        const key = `${d.getFullYear()}-${d.getMonth()}`;
        monthSet.add(key);
    }
    return Array.from(monthSet)
        .map((key) => {
            const [y, m] = key.split("-").map(Number);
            return { year: y, month: m, label: `${y}年${m + 1}月` };
        })
        .sort((a, b) => b.year - a.year || b.month - a.month);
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

    useEffect(() => { fetchPlogs(); }, [fetchPlogs]);

    useEffect(() => {
        const handleFocus = () => { fetchPlogs(); };
        window.addEventListener("focus", handleFocus);
        return () => { window.removeEventListener("focus", handleFocus); };
    }, [fetchPlogs]);

    const togglePlay = useCallback((plog: PlogItem) => {
        if (!plog.audioUrl) return;
        if (playingId === plog.id) {
            audioRef.current?.pause();
            audioRef.current = null;
            setPlayingId(null);
            return;
        }
        audioRef.current?.pause();
        const audio = new Audio(plog.audioUrl);
        audio.onended = () => { setPlayingId(null); audioRef.current = null; };
        audio.onerror = () => { setPlayingId(null); audioRef.current = null; };
        audio.play().catch(() => { setPlayingId(null); });
        audioRef.current = audio;
        setPlayingId(plog.id);
    }, [playingId]);

    const handleDelete = useCallback(async (id: string) => {
        setDeletingId(id);
        try {
            const res = await fetch(`/api/plogs?id=${encodeURIComponent(id)}`, { method: "DELETE" });
            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.error || "删除失败");
            }
            setPlogs((prev) => prev.filter((p) => p.id !== id));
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

    const handleUploadClick = useCallback(() => {
        fileInputRef.current?.click();
    }, []);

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
            try { await saveUploadUrls(imageDataUrls); } catch { /* fallback */ }
            setActiveTab("upload");
            setUploadKey((prev) => prev + 1);
        }
        if (fileInputRef.current) fileInputRef.current.value = "";
    }, []);

    const scrollToMonth = useCallback((monthKey: string) => {
        setSelectedMonth(monthKey);
        setShowMonthPicker(false);
        const el = document.getElementById(`day-${monthKey}`);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, []);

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
            window.open(imageUrl, "_blank");
        }
    }, []);

    const dayGroups = groupByDay(plogs);
    const availableMonths = getAvailableMonths(plogs);
    const activeColor = "#33507A";
    const inactiveColor = "rgba(51,80,122,0.4)";

    return (
        <div className="flex flex-col" style={{ minHeight: "100dvh", fontFamily: "'Noto Serif SC', 'SimSun', serif" }}>
            {/* ===== Glass Header ===== */}
            <header
                className="flex-shrink-0 px-4 pt-12 pb-3 relative z-10"
                style={{
                    background: "rgba(255,255,255,0.55)",
                    backdropFilter: "blur(18px) saturate(160%)",
                    WebkitBackdropFilter: "blur(18px) saturate(160%)",
                    borderBottom: "1px solid rgba(255,255,255,0.6)",
                }}>
                {activeTab === "timeline" && (
                    <div className="flex items-baseline gap-1.5 max-w-2xl mx-auto">
                        <span className="font-bold text-[19px] text-[#33507A] tracking-wide" style={{ fontFamily: "'Noto Serif SC', serif" }}>
                            我的回忆
                        </span>
                        <span className="text-[11px]" style={{ color: "rgba(51,80,122,0.55)" }}>{plogs.length}条</span>
                    </div>
                )}
                {activeTab === "upload" && (
                    <div className="font-bold text-[19px] text-[#33507A] max-w-2xl mx-auto" style={{ fontFamily: "'Noto Serif SC', serif" }}>
                        上传记忆
                    </div>
                )}
                {activeTab === "chime" && (
                    <div className="font-bold text-[19px] text-[#33507A] max-w-2xl mx-auto" style={{ fontFamily: "'Noto Serif SC', serif" }}>
                        记忆风铃
                    </div>
                )}
            </header>

            {/* ===== Scrollable Content ===== */}
            <div className="flex-1 overflow-y-auto mm-scroll relative">

                {/* --- TIMELINE TAB --- */}
                {activeTab === "timeline" && (
                    <div className="max-w-2xl mx-auto w-full px-4 pt-4 pb-8">
                        {/* Upload entry card */}
                        <div
                            onClick={handleUploadClick}
                            className="cursor-pointer flex items-center gap-3.5 p-3.5 rounded-[22px] mb-3.5"
                            style={{
                                background: "rgba(255,255,255,0.5)",
                                border: "1px solid rgba(255,255,255,0.75)",
                                backdropFilter: "blur(16px)",
                                WebkitBackdropFilter: "blur(16px)",
                                boxShadow: "0 6px 18px rgba(90,130,180,0.12)",
                            }}>
                            <div
                                className="w-[52px] h-[52px] flex-shrink-0 rounded-[16px] flex items-center justify-center text-[26px]"
                                style={{ background: "linear-gradient(150deg, #cfe3fb, #a9c8f2)" }}>
                                📔
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="font-semibold text-[15px] text-[#33507A]" style={{ fontFamily: "'Noto Serif SC', serif" }}>
                                    上传记忆
                                </div>
                                <div className="text-[11px] mt-0.5" style={{ color: "rgba(51,80,122,0.55)" }}>
                                    选择照片，录音配文，制作你的图片日记
                                </div>
                            </div>
                            <ChevronRight className="w-4 h-4 flex-shrink-0" style={{ color: "#6f93c4" }} />
                        </div>
                        <input ref={fileInputRef} type="file" accept="image/*" multiple className="hidden" onChange={handleFileSelected} />

                        {/* Month chip */}
                        {availableMonths.length > 0 && (
                            <div className="mb-4">
                                <button
                                    onClick={() => setShowMonthPicker(!showMonthPicker)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px]"
                                    style={{
                                        background: "rgba(255,255,255,0.5)",
                                        border: "1px solid rgba(255,255,255,0.7)",
                                        color: "#4a72ab",
                                    }}>
                                    <Clock className="w-[13px] h-[13px]" style={{ color: "#5c7fb0" }} />
                                    {selectedMonth || "全部时间"}
                                    <ChevronDown className="w-[11px] h-[11px]" style={{ color: "#5c7fb0" }} />
                                </button>
                                {showMonthPicker && (
                                    <div
                                        className="mt-2 p-2 rounded-xl grid grid-cols-4 gap-1.5"
                                        style={{
                                            background: "rgba(255,255,255,0.85)",
                                            border: "1px solid rgba(255,255,255,0.7)",
                                            backdropFilter: "blur(16px)",
                                            maxWidth: "320px",
                                        }}>
                                        <button
                                            onClick={() => { setSelectedMonth(""); setShowMonthPicker(false); }}
                                            className={`px-2 py-1.5 rounded-lg text-[11px] transition-colors ${!selectedMonth ? "font-medium" : ""}`}
                                            style={{ background: !selectedMonth ? "rgba(143,179,230,0.3)" : "transparent", color: !selectedMonth ? "#33507A" : "rgba(51,80,122,0.5)" }}>
                                            全部
                                        </button>
                                        {availableMonths.map((m) => (
                                            <button
                                                key={`${m.year}-${m.month}`}
                                                onClick={() => scrollToMonth(`${m.year}-${String(m.month + 1).padStart(2, "0")}`)}
                                                className={`px-2 py-1.5 rounded-lg text-[11px] transition-colors ${selectedMonth === `${m.year}-${String(m.month + 1).padStart(2, "0")}` ? "font-medium" : ""}`}
                                                style={{ background: selectedMonth === `${m.year}-${String(m.month + 1).padStart(2, "0")}` ? "rgba(143,179,230,0.3)" : "transparent", color: selectedMonth === `${m.year}-${String(m.month + 1).padStart(2, "0")}` ? "#33507A" : "rgba(51,80,122,0.5)" }}>
                                                {m.label}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Timeline */}
                        {isLoading ? (
                            <div className="flex flex-col items-center justify-center py-20 gap-3">
                                <Loader2 className="w-8 h-8 animate-spin" style={{ color: "#5C93D8" }} />
                                <p className="text-sm" style={{ color: "rgba(51,80,122,0.5)" }}>加载中...</p>
                            </div>
                        ) : plogs.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-20 gap-4">
                                <div className="w-20 h-20 rounded-3xl flex items-center justify-center" style={{ background: "rgba(143,179,230,0.15)" }}>
                                    <ImageIcon className="w-8 h-8" style={{ color: "rgba(51,80,122,0.25)" }} />
                                </div>
                                <div className="text-center">
                                    <p className="font-medium mb-1" style={{ color: "#33507A" }}>还没有记忆</p>
                                    <p className="text-sm" style={{ color: "rgba(51,80,122,0.5)" }}>点击上方日记本，制作你的第一个 Plog</p>
                                </div>
                            </div>
                        ) : (
                            <div className="relative pl-5">
                                {/* Timeline line */}
                                <div
                                    className="absolute left-[7px] top-1 bottom-0"
                                    style={{ width: "1.5px", background: "linear-gradient(to bottom, rgba(90,130,180,0.35), rgba(90,130,180,0.08))" }} />
                                {dayGroups.map((group) => {
                                    const monthKey = group.date.slice(0, 7);
                                    return (
                                        <div key={group.date} id={`day-${monthKey}`} className="mb-[22px] scroll-mt-24">
                                            {/* Day dot + label */}
                                            <div className="flex items-center gap-2 mb-2.5 -ml-5">
                                                <div
                                                    className="w-[15px] h-[15px] rounded-full flex-shrink-0"
                                                    style={{
                                                        background: "linear-gradient(150deg, #8fb3e6, #5c93d8)",
                                                        boxShadow: "0 0 0 3px rgba(255,255,255,0.6)",
                                                    }} />
                                                <span className="text-[12.5px] font-medium" style={{ color: "#33507A" }}>{group.label}</span>
                                            </div>
                                            {/* Cards */}
                                            <div className="flex flex-col gap-3">
                                                {group.plogs.map((plog) => (
                                                    <PlogCard
                                                        key={plog.id}
                                                        plog={plog}
                                                        isPlaying={playingId === plog.id}
                                                        isDeleting={deletingId === plog.id}
                                                        onPlay={togglePlay}
                                                        onDelete={handleDelete}
                                                        onPreview={setPreviewPlog}
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}

                {/* --- UPLOAD TAB --- */}
                {activeTab === "upload" && <PlogApp key={uploadKey} />}

                {/* --- CHIME TAB --- */}
                {activeTab === "chime" && <MemoryChime />}

                {/* Image Preview Lightbox */}
                {previewPlog && (
                    <div
                        className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
                        onClick={() => setPreviewPlog(null)}>
                        <button
                            onClick={() => setPreviewPlog(null)}
                            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 backdrop-blur-sm flex items-center justify-center text-white hover:bg-white/20 transition-colors z-10">
                            <X className="w-5 h-5" />
                        </button>
                        <img
                            src={previewPlog.imageUrl}
                            alt="Preview"
                            className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl"
                            onClick={(e) => e.stopPropagation()} />
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                handleDownloadImage(previewPlog.imageUrl, `plog_${previewPlog.id}.png`);
                            }}
                            className="absolute bottom-6 right-6 w-12 h-12 rounded-full bg-white/15 backdrop-blur-sm flex items-center justify-center text-white hover:bg-white/25 transition-colors shadow-lg"
                            title="下载图片">
                            <Download className="w-5 h-5" />
                        </button>
                        {previewPlog.emotion && (
                            <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm text-sm text-white font-medium shadow-sm">
                                {previewPlog.emotion}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* ===== Glass Bottom Tab Bar ===== */}
            <nav
                className="flex-shrink-0 flex items-center justify-around h-[74px] pb-4"
                style={{
                    background: "rgba(255,255,255,0.55)",
                    backdropFilter: "blur(18px) saturate(160%)",
                    WebkitBackdropFilter: "blur(18px) saturate(160%)",
                    borderTop: "1px solid rgba(255,255,255,0.6)",
                }}>
                <button
                    onClick={() => { setActiveTab("upload"); setUploadKey((prev) => prev + 1); }}
                    className="flex flex-col items-center gap-0.5 cursor-pointer"
                    style={{ color: activeTab === "upload" ? activeColor : inactiveColor }}>
                    <Upload className="w-[18px] h-[18px]" />
                    <span className="text-[10px]">记忆上传</span>
                </button>
                <button
                    onClick={() => setActiveTab("chime")}
                    className="flex flex-col items-center gap-0.5 cursor-pointer"
                    style={{ color: activeTab === "chime" ? activeColor : inactiveColor }}>
                    <Wind className="w-[18px] h-[18px]" />
                    <span className="text-[10px]">记忆风铃</span>
                </button>
                <button
                    onClick={() => setActiveTab("timeline")}
                    className="flex flex-col items-center gap-0.5 cursor-pointer"
                    style={{ color: activeTab === "timeline" ? activeColor : inactiveColor }}>
                    <Clock className="w-[18px] h-[18px]" />
                    <span className="text-[10px]">时光轴</span>
                </button>
            </nav>
        </div>
    );
}

/* ===== PlogCard Component ===== */
interface PlogCardProps {
    plog: PlogItem;
    isPlaying: boolean;
    isDeleting: boolean;
    onPlay: (plog: PlogItem) => void;
    onDelete: (id: string) => void;
    onPreview: (plog: PlogItem) => void;
}

function PlogCard({ plog, isPlaying, isDeleting, onPlay, onDelete, onPreview }: PlogCardProps) {
    return (
        <div
            className="rounded-[20px] overflow-hidden"
            style={{
                background: "rgba(255,255,255,0.45)",
                border: "1px solid rgba(255,255,255,0.7)",
                boxShadow: "0 8px 20px rgba(90,130,180,0.14)",
            }}>
            {/* Image */}
            <div
                className="relative overflow-hidden bg-muted/20 cursor-pointer"
                style={{ height: "170px" }}
                onClick={() => onPreview(plog)}>
                <img
                    src={plog.imageUrl}
                    alt="Plog"
                    className="w-full h-full object-cover"
                    loading="lazy" />
                {isPlaying && (
                    <div className="absolute top-2 left-2 flex items-center gap-1 px-2 py-1 rounded-full bg-primary/90 text-primary-foreground text-xs">
                        <Volume2 className="w-3 h-3" />
                        <span className="flex gap-0.5">
                            <span className="w-0.5 h-2.5 bg-primary-foreground rounded-full animate-pulse" />
                            <span className="w-0.5 h-2.5 bg-primary-foreground rounded-full animate-pulse [animation-delay:0.15s]" />
                            <span className="w-0.5 h-2.5 bg-primary-foreground rounded-full animate-pulse [animation-delay:0.3s]" />
                        </span>
                    </div>
                )}
            </div>
            {/* Info */}
            <div
                className="p-2.5"
                style={{
                    background: "linear-gradient(to bottom, rgba(255,255,255,0.35), rgba(255,255,255,0.7))",
                }}>
                <div className="flex items-center gap-1.5">
                    {plog.emotion && (
                        <span
                            className="text-[10px] px-2 py-0.5 rounded-full font-medium whitespace-nowrap flex-shrink-0"
                            style={{ background: "rgba(143,179,230,0.3)", color: "#2f5f9e" }}>
                            {plog.emotion}
                        </span>
                    )}
                    <span className="text-[10px] flex items-center gap-0.5" style={{ color: "rgba(51,80,122,0.45)" }}>
                        {formatDateShort(plog.createdAt)}
                    </span>
                    <div className="flex-1" />
                    {plog.audioUrl && (
                        <button
                            onClick={(e) => { e.stopPropagation(); onPlay(plog); }}
                            className="w-6 h-6 rounded-full flex items-center justify-center"
                            style={{ background: "rgba(143,179,230,0.25)", color: "#8a6bb0" }}>
                            {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 ml-px" />}
                        </button>
                    )}
                    <button
                        onClick={(e) => { e.stopPropagation(); onDelete(plog.id); }}
                        disabled={isDeleting}
                        className="w-6 h-6 rounded-full flex items-center justify-center opacity-30 hover:opacity-100 hover:text-red-400 transition-opacity disabled:opacity-20">
                        {isDeleting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                    </button>
                </div>
                {plog.polishedText && (
                    <p
                        className="text-[12.5px] leading-relaxed mt-1.5"
                        style={{ color: "rgba(51,80,122,0.8)", fontFamily: "'Noto Serif SC', serif" }}>
                        {plog.polishedText}
                    </p>
                )}
            </div>
        </div>
    );
}