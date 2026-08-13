"use client";
import React, { useState, useEffect, useCallback } from "react";
import { X } from "lucide-react";

interface PlogItem {
    id: string;
    imageUrl: string;
    audioUrl: string | null;
    rawText: string | null;
    polishedText: string | null;
    style: string;
    fontStyle: string;
    emotion: string | null;
    entity: string | null;
    createdAt: string;
}

interface ChimeGroup {
    entity: string;
    emoji: string;
    color: string;
    count: number;
    thread: number;
    plogs: PlogItem[];
}

/* Entity to emoji & color mapping */
const ENTITY_META: Record<string, { emoji: string; color: string }> = {
    food: { emoji: "🍓", color: "#8FB3E6" },
    music: { emoji: "🎵", color: "#6FA0DE" },
    coffee: { emoji: "☕", color: "#5C93D8" },
    nature: { emoji: "🌿", color: "#A9C8F2" },
    pet: { emoji: "🐱", color: "#7FAEE0" },
    book: { emoji: "📖", color: "#4F86CC" },
    star: { emoji: "⭐", color: "#B9D1F0" },
    default: { emoji: "💫", color: "#8FB3E6" },
};

const EMOJI_LIST = ["🍓", "🎵", "☕", "🌿", "🐱", "📖", "⭐", "💫", "🌸", "🎨", "🍰", "🌙", "🎀", "🫧", "🧸"];

function getEntityMeta(key: string): { emoji: string; color: string } {
    return ENTITY_META[key] || ENTITY_META["default"];
}

function hashEmoji(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    return EMOJI_LIST[Math.abs(hash) % EMOJI_LIST.length];
}

export default function MemoryChime() {
    const [groups, setGroups] = useState<ChimeGroup[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedGroup, setSelectedGroup] = useState<ChimeGroup | null>(null);

    const fetchPlogs = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await fetch("/api/plogs");
            const data = await res.json();
            const plogs: PlogItem[] = data.plogs || [];

            // Group by entity
            const groupMap = new Map<string, PlogItem[]>();
            for (const plog of plogs) {
                const entity = plog.entity || "默认";
                if (!groupMap.has(entity)) groupMap.set(entity, []);
                groupMap.get(entity)!.push(plog);
            }

            const result: ChimeGroup[] = [];
            let idx = 0;
            for (const [entity, plogs] of groupMap) {
                const entityKey = entity.toLowerCase().replace(/\s+/g, "_");
                const meta = getEntityMeta(entityKey);
                const emoji = meta.emoji === "💫" ? hashEmoji(entity) : meta.emoji;
                const threadHeights = [62, 42, 88, 58, 108, 70, 96, 52, 78, 44];
                result.push({
                    entity,
                    emoji,
                    color: meta.color,
                    count: plogs.length,
                    thread: threadHeights[idx % threadHeights.length],
                    plogs,
                });
                idx++;
            }
            setGroups(result);
        } catch (err) {
            console.error("Fetch chime plogs error:", err);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => { fetchPlogs(); }, [fetchPlogs]);

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-32">
                <div className="animate-spin w-6 h-6 rounded-full border-2 border-[#8FB3E6] border-t-transparent" />
            </div>
        );
    }

    if (groups.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-32 gap-4 px-4">
                <div className="text-5xl opacity-50">🎐</div>
                <p className="text-sm font-medium" style={{ color: "rgba(255,255,255,0.85)", textShadow: "0 1px 4px rgba(20,45,90,0.35)" }}>
                    还没有记忆风铃
                </p>
                <p className="text-xs" style={{ color: "rgba(255,255,255,0.65)", textShadow: "0 1px 3px rgba(20,45,90,0.3)" }}>
                    上传记忆后，会自动生成风铃吊坠
                </p>
            </div>
        );
    }

    return (
        <div className="relative pb-10" style={{ minHeight: "100%" }}>
            {/* Ambient sparkles */}
            <div
                className="absolute top-5 left-[30px] w-1 h-1 rounded-full"
                style={{
                    background: "#fff",
                    boxShadow: "0 0 6px 2px rgba(255,255,255,0.8)",
                    animation: "sparkleTwinkle 2.4s ease-in-out infinite",
                }} />
            <div
                className="absolute top-[70px] right-10 w-[3px] h-[3px] rounded-full"
                style={{
                    background: "#fff",
                    boxShadow: "0 0 6px 2px rgba(255,255,255,0.8)",
                    animation: "sparkleTwinkle 3.1s ease-in-out infinite 0.4s",
                }} />
            <div
                className="absolute top-[140px] left-[60px] w-[3px] h-[3px] rounded-full"
                style={{
                    background: "#fff",
                    boxShadow: "0 0 5px 2px rgba(255,255,255,0.7)",
                    animation: "sparkleTwinkle 2.8s ease-in-out infinite 0.9s",
                }} />
            <div
                className="absolute top-4 right-[90px] w-[3px] h-[3px] rounded-full"
                style={{
                    background: "#fff",
                    boxShadow: "0 0 5px 2px rgba(255,255,255,0.7)",
                    animation: "sparkleTwinkle 3.6s ease-in-out infinite 1.2s",
                }} />

            {/* Hanging line + canopy */}
            <div className="flex flex-col items-center pt-[22px]">
                <div className="w-[1.5px] h-5" style={{ background: "rgba(70,110,160,0.4)" }} />
                {/* Cloud canopy */}
                <div
                    className="relative overflow-hidden"
                    style={{
                        animation: "chimeFloat 5s ease-in-out infinite",
                        width: "196px",
                        height: "98px",
                        borderRadius: "98px 98px 8px 8px",
                        background: "linear-gradient(160deg, #cfe3fb 0%, #a9c8f2 55%, #8fb3e6 100%)",
                        boxShadow: "0 14px 34px rgba(90,130,190,0.35), inset 0 2px 12px rgba(255,255,255,0.6)",
                        border: "1px solid rgba(255,255,255,0.6)",
                    }}>
                    <div
                        className="absolute top-2.5 left-6"
                        style={{
                            width: "64px",
                            height: "26px",
                            background: "rgba(255,255,255,0.5)",
                            borderRadius: "50%",
                            filter: "blur(3px)",
                        }} />
                </div>
            </div>

            {/* Charms */}
            <div
                className="flex justify-center items-start gap-3 px-2.5 pt-2 flex-wrap"
                style={{ animation: "chimeFloat 5s ease-in-out infinite" }}>
                {groups.map((group) => (
                    <div
                        key={group.entity}
                        onClick={() => setSelectedGroup(group)}
                        className="cursor-pointer flex flex-col items-center flex-shrink-0"
                        style={{ maxWidth: "72px" }}>
                        {/* Thread */}
                        <div
                            style={{
                                width: "1.5px",
                                height: `${group.thread}px`,
                                background: "linear-gradient(to bottom, rgba(70,110,160,0.4), rgba(70,110,160,0.12))",
                            }} />
                        {/* Bubble */}
                        <div
                            className="w-[50px] h-[50px] rounded-full flex items-center justify-center text-[22px]"
                            style={{
                                background: `${group.color}30`,
                                border: "1.5px solid rgba(255,255,255,0.85)",
                                boxShadow: "0 6px 16px rgba(70,110,160,0.2), inset 0 1px 4px rgba(255,255,255,0.7)",
                            }}>
                            {group.emoji}
                        </div>
                        {/* Entity name */}
                        <div
                            className="mt-1.5 text-[10px] font-medium text-center whitespace-nowrap overflow-hidden text-ellipsis"
                            style={{
                                color: "#fff",
                                textShadow: "0 1px 4px rgba(20,45,90,0.4)",
                                maxWidth: "52px",
                            }}>
                            {group.entity}
                        </div>
                        {/* Count */}
                        <div
                            className="text-[8.5px]"
                            style={{
                                color: "rgba(255,255,255,0.8)",
                                textShadow: "0 1px 3px rgba(20,45,90,0.35)",
                            }}>
                            {group.count}个
                        </div>
                    </div>
                ))}
            </div>

            <p
                className="text-center text-[11px] mt-5"
                style={{ color: "rgba(255,255,255,0.85)", textShadow: "0 1px 4px rgba(20,45,90,0.35)" }}>
                轻触吊坠，唤醒同一段记忆
            </p>

            {/* ===== Sheet overlay ===== */}
            {selectedGroup && (
                <div
                    className="fixed inset-0 z-50 flex items-end justify-center"
                    onClick={() => setSelectedGroup(null)}>
                    {/* Backdrop */}
                    <div className="absolute inset-0 bg-black/20" />
                    {/* Sheet */}
                    <div
                        className="relative w-full max-w-2xl max-h-[80vh] overflow-y-auto rounded-t-[28px] mm-scroll"
                        style={{
                            background: "rgba(245,249,255,0.94)",
                            backdropFilter: "blur(24px) saturate(160%)",
                            WebkitBackdropFilter: "blur(24px) saturate(160%)",
                            animation: "sheetUp 0.3s ease-out",
                        }}
                        onClick={(e) => e.stopPropagation()}>
                        {/* Header */}
                        <div className="flex items-center justify-between px-5 pt-5 pb-3">
                            <div>
                                <div className="text-lg font-semibold text-[#33507A]" style={{ fontFamily: "'Noto Serif SC', serif" }}>
                                    {selectedGroup.emoji} {selectedGroup.entity}
                                </div>
                                <div className="text-xs" style={{ color: "rgba(51,80,122,0.5)" }}>
                                    {selectedGroup.count} 个记忆
                                </div>
                            </div>
                            <button
                                onClick={() => setSelectedGroup(null)}
                                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/5 transition-colors">
                                <X className="w-4 h-4" style={{ color: "#33507A" }} />
                            </button>
                        </div>
                        {/* Memories grid */}
                        <div className="px-5 pb-7">
                            <div className="grid grid-cols-2 gap-2.5">
                                {selectedGroup.plogs.map((plog) => (
                                    <div
                                        key={plog.id}
                                        className="rounded-[16px] overflow-hidden"
                                        style={{
                                            background: "rgba(255,255,255,0.6)",
                                            boxShadow: "0 4px 14px rgba(90,130,180,0.15)",
                                        }}>
                                        <img
                                            src={plog.imageUrl}
                                            alt={plog.emotion || "记忆"}
                                            className="w-full h-[120px] object-cover"
                                            loading="lazy" />
                                        <div className="p-2">
                                            {plog.emotion && (
                                                <span
                                                    className="text-[9.5px] px-1.5 py-0.5 rounded-full whitespace-nowrap"
                                                    style={{
                                                        background: "rgba(143,179,230,0.28)",
                                                        color: "#2f5f9e",
                                                    }}>
                                                    {plog.emotion}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}