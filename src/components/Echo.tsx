"use client";
import React, { useState, useEffect, useCallback } from "react";
import { Loader2, X, Sparkles, Feather, Film } from "lucide-react";

interface EchoCard {
    id: string;
    type: "insight" | "story" | "media";
    title: string;
    body: string;
    sourcePlogId: string;
    sourceDate: string;
    sourceEntity: string | null;
    sourceImageUrl: string;
    sourceText: string;
}

const TYPE_META: Record<EchoCard["type"], {
    label: string;
    icon: typeof Sparkles;
    accent: string;
    tint: string;
}> = {
    insight: {
        label: "状态洞察",
        icon: Sparkles,
        accent: "#5c93d8",
        tint: "rgba(92,147,216,0.16)"
    },
    story: {
        label: "典故与故事",
        icon: Feather,
        accent: "#8a6bb0",
        tint: "rgba(138,107,176,0.16)"
    },
    media: {
        label: "灵感推荐",
        icon: Film,
        accent: "#4f9e8a",
        tint: "rgba(79,158,138,0.16)"
    }
};

function formatSourceDate(dateStr: string): string {
    const d = new Date(dateStr);
    return `${d.getMonth() + 1}月${d.getDate()}日`;
}

export default function Echo() {
    const [cards, setCards] = useState<EchoCard[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);

    const fetchCards = useCallback(async () => {
        setIsLoading(true);

        try {
            const res = await fetch("/api/echo");

            if (!res.ok)
                throw new Error("获取失败");

            const data = await res.json();
            setCards(data.cards || []);
        } catch (err) {
            console.warn("Fetch echo cards error:", err);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchCards();
    }, [fetchCards]);

    useEffect(() => {
        const handleFocus = () => { fetchCards(); };
        window.addEventListener("focus", handleFocus);
        return () => { window.removeEventListener("focus", handleFocus); };
    }, [fetchCards]);

    return (
        <div className="relative flex-1 flex flex-col min-h-0">
            {/* Header */}
            <div
                className="sticky top-0 z-20 px-5 pt-4 pb-3 border-b border-white/60"
                style={{
                    background: "rgba(255,255,255,0.5)",
                    backdropFilter: "blur(18px) saturate(160%)",
                    WebkitBackdropFilter: "blur(18px) saturate(160%)",
                }}>
                <h1 className="text-lg font-bold text-[#33507a]" style={{ fontSize: "19px" }}>回响</h1>
            </div>

            {isLoading ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-3">
                    <Loader2 className="w-8 h-8 text-primary animate-spin" />
                    <p className="text-sm text-[#33507a]/60">正在聆听回响...</p>
                </div>
            ) : cards.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-4 px-8">
                    <div
                        className="w-24 h-24 rounded-full flex items-center justify-center border border-white/70"
                        style={{ background: "linear-gradient(150deg,#cfe3fb,#a9c8f2)" }}>
                        <Sparkles className="w-10 h-10 text-white/80" />
                    </div>
                    <p className="text-[#33507a] font-medium">还没有回响</p>
                    <p className="text-sm text-[#33507a]/55 text-center">
                        多记录几条带文字的记忆，AI 会从里面读出一些值得回味的东西
                    </p>
                </div>
            ) : (
                <div className="flex-1 min-h-0 overflow-y-auto snap-y snap-mandatory mm-scroll">
                    {cards.map((card) => (
                        <EchoCardView
                            key={card.id}
                            card={card}
                            onPreview={() => setPreviewUrl(card.sourceImageUrl)} />
                    ))}
                </div>
            )}

            {/* 溯源图片预览 */}
            {previewUrl && (
                <div
                    className="absolute inset-0 z-[70] bg-[#0f1a30]/85 backdrop-blur-sm flex items-center justify-center p-6"
                    onClick={() => setPreviewUrl(null)}>
                    <button
                        onClick={() => setPreviewUrl(null)}
                        className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                    <img
                        src={previewUrl}
                        alt="溯源记忆"
                        className="max-w-full max-h-[75vh] object-contain rounded-2xl shadow-2xl"
                        onClick={(e) => e.stopPropagation()} />
                </div>
            )}
        </div>
    );
}

interface EchoCardViewProps {
    card: EchoCard;
    onPreview: () => void;
}

function EchoCardView({ card, onPreview }: EchoCardViewProps) {
    const meta = TYPE_META[card.type];
    const Icon = meta.icon;

    return (
        <section className="snap-start h-full w-full flex-shrink-0 flex flex-col px-5 py-6">
            <div
                className="relative w-full flex-1 flex flex-col rounded-[28px] p-6 overflow-hidden border border-white/60"
                style={{
                    background: `linear-gradient(165deg, rgba(255,255,255,0.62) 0%, ${meta.tint} 100%)`,
                    backdropFilter: "blur(20px) saturate(160%)",
                    WebkitBackdropFilter: "blur(20px) saturate(160%)",
                    boxShadow: "0 14px 34px rgba(60,90,140,0.18)"
                }}>
                {/* 类型标签 */}
                <div
                    className="inline-flex items-center gap-1.5 self-start px-3 py-1.5 rounded-full mb-5"
                    style={{ background: meta.tint, color: meta.accent }}>
                    <Icon className="w-3.5 h-3.5" />
                    <span
                        className="text-xs font-medium"
                        style={{ fontFamily: "\"Noto Serif SC\", serif" }}>
                        {meta.label}
                    </span>
                </div>

                {/* 标题 */}
                <h2
                    className="text-xl font-bold mb-3 leading-snug"
                    style={{
                        fontFamily: "\"Noto Serif SC\", serif",
                        color: "#33507a"
                    }}>
                    {card.title}
                </h2>

                {/* 正文 */}
                <p
                    className="text-[15px] leading-relaxed flex-1 overflow-y-auto"
                    style={{
                        fontFamily: "\"Noto Serif SC\", serif",
                        color: "rgba(51,80,122,0.85)"
                    }}>
                    {card.body}
                </p>

                {/* 溯源标签 */}
                <button
                    onClick={onPreview}
                    className="mt-5 self-start flex items-center gap-2 pl-1 pr-3 py-1 rounded-full border border-white/70 bg-white/50 hover:bg-white/70 transition-colors max-w-full">
                    <img
                        src={card.sourceImageUrl}
                        alt="溯源"
                        className="w-6 h-6 rounded-full object-cover flex-shrink-0" />
                    <span className="text-[11px] text-[#33507a]/70 truncate">
                        源自 {formatSourceDate(card.sourceDate)}{card.sourceEntity ? ` · ${card.sourceEntity}` : ""} 的记忆
                    </span>
                </button>
            </div>
        </section>
    );
}
