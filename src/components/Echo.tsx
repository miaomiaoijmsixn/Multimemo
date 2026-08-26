"use client";
import React, { useState, useEffect, useCallback, useRef } from "react";
import {
    Loader2,
    X,
    Sparkles,
    Feather,
    Film,
    UtensilsCrossed,
    MapPin,
    Ticket,
    ThumbsUp,
    ThumbsDown,
    Bookmark,
} from "lucide-react";

type EchoType = "insight" | "story" | "media" | "food" | "spot" | "event";

interface EchoCard {
    id: string;
    type: EchoType;
    title: string;
    body: string;
    sourcePlogId: string;
    sourceDate: string | null;
    sourceEntity: string | null;
    sourceImageUrl: string;
    liked: boolean;
    disliked: boolean;
    favorited: boolean;
}

type InteractAction = "like" | "dislike" | "favorite";

const TYPE_ORDER: EchoType[] = ["insight", "story", "media", "food", "spot", "event"];

const TYPE_META: Record<EchoType, {
    label: string;
    icon: typeof Sparkles;
    accent: string;
    tint: string;
}> = {
    insight: { label: "状态洞察", icon: Sparkles, accent: "#5c93d8", tint: "rgba(92,147,216,0.16)" },
    story: { label: "典故与故事", icon: Feather, accent: "#8a6bb0", tint: "rgba(138,107,176,0.16)" },
    media: { label: "灵感推荐", icon: Film, accent: "#4f9e8a", tint: "rgba(79,158,138,0.16)" },
    food: { label: "吃喝玩乐", icon: UtensilsCrossed, accent: "#d98a5c", tint: "rgba(217,138,92,0.16)" },
    spot: { label: "景点推荐", icon: MapPin, accent: "#5cae7a", tint: "rgba(92,174,122,0.16)" },
    event: { label: "近期活动", icon: Ticket, accent: "#c76b96", tint: "rgba(199,107,150,0.16)" },
};

// 卡片相对滚动容器缩短的高度（上下各留出一半），露出前后卡片的顶部/底部作为可滑动线索
const PEEK = 56;

function formatSourceDate(dateStr: string | null): string {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    return `${d.getMonth() + 1}月${d.getDate()}日`;
}

export default function Echo() {
    const [view, setView] = useState<"feed" | "collection">("feed");
    const [cards, setCards] = useState<EchoCard[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);

    const [collectionCards, setCollectionCards] = useState<EchoCard[] | null>(null);
    const [collectionLoading, setCollectionLoading] = useState(false);
    const [activeType, setActiveType] = useState<EchoType>("insight");
    const [detailCard, setDetailCard] = useState<EchoCard | null>(null);
    const autoSelectedRef = useRef(false);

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

    const fetchFavorites = useCallback(async () => {
        setCollectionLoading(true);

        try {
            const res = await fetch("/api/echo/favorites");

            if (!res.ok)
                throw new Error("获取失败");

            const data = await res.json();
            const favs: EchoCard[] = data.cards || [];
            setCollectionCards(favs);

            if (!autoSelectedRef.current) {
                autoSelectedRef.current = true;
                const firstNonEmpty = TYPE_ORDER.find((t) => favs.some((c) => c.type === t));
                if (firstNonEmpty) setActiveType(firstNonEmpty);
            }
        } catch (err) {
            console.warn("Fetch echo favorites error:", err);
        } finally {
            setCollectionLoading(false);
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

    useEffect(() => {
        if (view === "collection") {
            fetchFavorites();
        }
    }, [view, fetchFavorites]);

    const handleInteract = useCallback((id: string, action: InteractAction) => {
        const apply = (list: EchoCard[]) => list.map((c) => {
            if (c.id !== id) return c;
            if (action === "like") return { ...c, liked: !c.liked, disliked: false };
            if (action === "dislike") return { ...c, disliked: !c.disliked, liked: false };
            return { ...c, favorited: !c.favorited };
        });

        setCards((prev) => apply(prev));
        setCollectionCards((prev) => {
            if (!prev) return prev;
            const applied = apply(prev);
            return action === "favorite" ? applied.filter((c) => c.favorited) : applied;
        });

        fetch("/api/echo/interact", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id, action }),
        }).catch((err) => console.warn("Echo interact error:", err));
    }, []);

    return (
        <div className="relative flex-1 flex flex-col min-h-0">
            {/* Header */}
            <div
                className="sticky top-0 z-20 px-5 pt-4 pb-3 border-b border-white/60 flex items-center justify-between"
                style={{
                    background: "rgba(255,255,255,0.5)",
                    backdropFilter: "blur(18px) saturate(160%)",
                    WebkitBackdropFilter: "blur(18px) saturate(160%)",
                }}>
                <div className="flex items-center gap-1 p-1 rounded-full bg-white/50">
                    <button
                        onClick={() => setView("feed")}
                        className={`px-3 py-1.5 rounded-full text-sm transition-colors ${view === "feed" ? "bg-[#5c93d8] text-white" : "text-[#33507a]/60"}`}
                        style={{ fontFamily: "\"Noto Serif SC\", serif" }}>
                        回响
                    </button>
                    <button
                        onClick={() => setView("collection")}
                        className={`px-3 py-1.5 rounded-full text-sm transition-colors ${view === "collection" ? "bg-[#5c93d8] text-white" : "text-[#33507a]/60"}`}
                        style={{ fontFamily: "\"Noto Serif SC\", serif" }}>
                        收藏集
                    </button>
                </div>
            </div>

            {view === "feed" ? (
                isLoading ? (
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
                    <div
                        className="flex-1 min-h-0 overflow-y-auto snap-y snap-mandatory mm-scroll"
                        style={{ scrollPaddingTop: `${PEEK}px`, scrollPaddingBottom: `${PEEK}px` }}>
                        {cards.map((card) => (
                            <EchoCardView
                                key={card.id}
                                card={card}
                                onPreview={() => setPreviewUrl(card.sourceImageUrl)}
                                onInteract={(action) => handleInteract(card.id, action)} />
                        ))}
                    </div>
                )
            ) : (
                <CollectionView
                    cards={collectionCards}
                    isLoading={collectionLoading}
                    activeType={activeType}
                    onSelectType={setActiveType}
                    onSelectCard={setDetailCard} />
            )}

            {/* 卡片详情（收藏集里点开某张卡） */}
            {detailCard && (
                <div
                    className="absolute inset-0 z-[75] bg-[#0f1a30]/55 backdrop-blur-sm flex items-center justify-center p-5"
                    onClick={() => setDetailCard(null)}>
                    <div onClick={(e) => e.stopPropagation()} className="w-full max-h-full">
                        <EchoCardView
                            card={detailCard}
                            standalone
                            onPreview={() => setPreviewUrl(detailCard.sourceImageUrl)}
                            onInteract={(action) => {
                                handleInteract(detailCard.id, action);
                                setDetailCard((prev) => {
                                    if (!prev) return prev;
                                    if (action === "like") return { ...prev, liked: !prev.liked, disliked: false };
                                    if (action === "dislike") return { ...prev, disliked: !prev.disliked, liked: false };
                                    return { ...prev, favorited: !prev.favorited };
                                });
                            }}
                            onClose={() => setDetailCard(null)} />
                    </div>
                </div>
            )}

            {/* 溯源图片预览 */}
            {previewUrl && (
                <div
                    className="absolute inset-0 z-[80] bg-[#0f1a30]/85 backdrop-blur-sm flex items-center justify-center p-6"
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
    onInteract: (action: InteractAction) => void;
    standalone?: boolean;
    onClose?: () => void;
}

function EchoCardView({ card, onPreview, onInteract, standalone, onClose }: EchoCardViewProps) {
    const meta = TYPE_META[card.type] || TYPE_META.insight;
    const Icon = meta.icon;

    return (
        <section
            className={standalone ? "w-full flex flex-col" : "snap-start w-full flex-shrink-0 flex flex-col px-5 py-6"}
            style={standalone ? undefined : { height: `calc(100% - ${PEEK * 2}px)` }}>
            <div
                className="relative w-full flex-1 flex flex-col rounded-[28px] p-6 overflow-hidden border border-white/60"
                style={{
                    background: `linear-gradient(165deg, rgba(255,255,255,0.62) 0%, ${meta.tint} 100%)`,
                    backdropFilter: "blur(20px) saturate(160%)",
                    WebkitBackdropFilter: "blur(20px) saturate(160%)",
                    boxShadow: "0 14px 34px rgba(60,90,140,0.18)",
                    maxHeight: standalone ? "80vh" : undefined,
                }}>
                {onClose && (
                    <button
                        onClick={onClose}
                        className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/50 flex items-center justify-center text-[#33507a] hover:bg-white/70 transition-colors z-10">
                        <X className="w-4 h-4" />
                    </button>
                )}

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
                    className="text-xl font-bold mb-3 leading-snug pr-8"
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

                {/* 溯源标签 + 点赞 / 点踩 / 收藏：同一行对齐 */}
                <div className="mt-4 flex items-center gap-2 flex-shrink-0">
                    <button
                        onClick={onPreview}
                        className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-full border border-white/70 bg-white/50 hover:bg-white/70 transition-colors flex-1 min-w-0">
                        <img
                            src={card.sourceImageUrl}
                            alt="溯源"
                            className="w-6 h-6 rounded-full object-cover flex-shrink-0" />
                        <span className="text-[11px] text-[#33507a]/70 truncate">
                            源自 {formatSourceDate(card.sourceDate)}{card.sourceEntity ? ` · ${card.sourceEntity}` : ""} 的记忆
                        </span>
                    </button>
                    <div className="flex items-center gap-2 flex-shrink-0">
                        <ActionButton
                            active={card.liked}
                            accent="#5c93d8"
                            onClick={() => onInteract("like")}>
                            <ThumbsUp className="w-4 h-4" fill={card.liked ? "currentColor" : "none"} />
                        </ActionButton>
                        <ActionButton
                            active={card.disliked}
                            accent="#8a8f9c"
                            onClick={() => onInteract("dislike")}>
                            <ThumbsDown className="w-4 h-4" fill={card.disliked ? "currentColor" : "none"} />
                        </ActionButton>
                        <ActionButton
                            active={card.favorited}
                            accent="#d9a35c"
                            onClick={() => onInteract("favorite")}>
                            <Bookmark className="w-4 h-4" fill={card.favorited ? "currentColor" : "none"} />
                        </ActionButton>
                    </div>
                </div>
            </div>
        </section>
    );
}

function ActionButton(
    { active, accent, onClick, children }: {
        active: boolean;
        accent: string;
        onClick: () => void;
        children: React.ReactNode;
    }
) {
    return (
        <button
            onClick={(e) => { e.stopPropagation(); onClick(); }}
            className="w-9 h-9 rounded-full flex items-center justify-center transition-colors flex-shrink-0"
            style={{
                background: active ? accent : "rgba(255,255,255,0.55)",
                color: active ? "#fff" : "rgba(51,80,122,0.55)",
                boxShadow: active ? `0 4px 10px ${accent}66` : "none",
            }}>
            {children}
        </button>
    );
}

interface CollectionViewProps {
    cards: EchoCard[] | null;
    isLoading: boolean;
    activeType: EchoType;
    onSelectType: (t: EchoType) => void;
    onSelectCard: (c: EchoCard) => void;
}

function CollectionView({ cards, isLoading, activeType, onSelectType, onSelectCard }: CollectionViewProps) {
    const list = cards || [];
    const filtered = list.filter((c) => c.type === activeType);
    const meta = TYPE_META[activeType];

    return (
        <div className="flex-1 min-h-0 flex flex-col">
            {/* 类型标签：全部半透明玻璃，激活状态用色相和边框透露而非填色 */}
            <div className="flex gap-2 overflow-x-auto px-5 py-3 flex-shrink-0" style={{ scrollbarWidth: "none" }}>
                {TYPE_ORDER.map((t) => {
                    const m = TYPE_META[t];
                    const Icon = m.icon;
                    const count = list.filter((c) => c.type === t).length;
                    const isActive = t === activeType;

                    return (
                        <button
                            key={t}
                            onClick={() => onSelectType(t)}
                            className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full border transition-colors"
                            style={{
                                background: isActive ? "rgba(255,255,255,0.7)" : "rgba(255,255,255,0.35)",
                                borderColor: isActive ? m.accent : "rgba(255,255,255,0.6)",
                                color: isActive ? m.accent : "rgba(51,80,122,0.7)",
                                backdropFilter: "blur(14px) saturate(160%)",
                                WebkitBackdropFilter: "blur(14px) saturate(160%)",
                                boxShadow: isActive ? `0 4px 12px ${m.accent}33` : "none",
                            }}>
                            <Icon className="w-3.5 h-3.5" />
                            <span className="text-xs whitespace-nowrap" style={{ fontFamily: "\"Noto Serif SC\", serif" }}>
                                {m.label}
                            </span>
                            {count > 0 && (
                                <span
                                    className="text-[10px] px-1.5 rounded-full"
                                    style={{ background: m.tint, color: m.accent }}>
                                    {count}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>

            {/* 集卡网格 */}
            <div className="flex-1 overflow-y-auto px-5 pb-6 mm-scroll">
                {isLoading ? (
                    <div className="flex flex-col items-center justify-center py-16 gap-3">
                        <Loader2 className="w-6 h-6 text-primary animate-spin" />
                        <p className="text-sm text-[#33507a]/60">正在整理收藏集...</p>
                    </div>
                ) : (
                    <>
                        {filtered.length === 0 && (
                            <p className="text-center text-xs text-[#33507a]/50 mb-4 mt-1">
                                还没有收藏「{meta.label}」，去回响里点亮喜欢的卡片吧
                            </p>
                        )}
                        <div className="grid grid-cols-3 gap-4">
                            {filtered.map((c) => (
                                <StampTile key={c.id} card={c} onClick={() => onSelectCard(c)} />
                            ))}
                            {Array.from({ length: Math.max(0, (filtered.length === 0 ? 2 : 1)) }).map((_, i) => (
                                <EmptyStampSlot key={`empty-${i}`} />
                            ))}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}

function StampTile({ card, onClick }: { card: EchoCard; onClick: () => void }) {
    const meta = TYPE_META[card.type] || TYPE_META.insight;
    const Icon = meta.icon;

    return (
        <button
            onClick={onClick}
            className="flex flex-col items-center gap-1.5 group">
            <div
                className="w-full aspect-square rounded-2xl flex items-center justify-center transition-transform group-hover:scale-105 border border-white/60 overflow-hidden relative"
                style={{
                    background: `linear-gradient(155deg, rgba(255,255,255,0.55) 0%, ${meta.tint} 100%)`,
                    backdropFilter: "blur(18px) saturate(160%)",
                    WebkitBackdropFilter: "blur(18px) saturate(160%)",
                    boxShadow: "0 8px 20px rgba(60,90,140,0.15)",
                }}>
                {/* 内层高光，营造弥散玻璃感 */}
                <div
                    className="absolute inset-0 rounded-2xl pointer-events-none"
                    style={{
                        background: `radial-gradient(circle at 30% 20%, rgba(255,255,255,0.55) 0%, transparent 55%), radial-gradient(circle at 80% 90%, ${meta.accent}33 0%, transparent 60%)`,
                    }} />
                <Icon className="w-7 h-7 relative z-10" style={{ color: meta.accent }} strokeWidth={1.8} />
            </div>
            <span
                className="text-[11px] text-center leading-tight truncate w-full px-0.5"
                style={{ fontFamily: "\"Noto Serif SC\", serif", color: "#33507a" }}>
                {card.title}
            </span>
        </button>
    );
}

function EmptyStampSlot() {
    return (
        <div className="flex flex-col items-center gap-1.5">
            <div
                className="w-full aspect-square rounded-2xl flex items-center justify-center border border-dashed border-white/60"
                style={{
                    background: "rgba(255,255,255,0.22)",
                    backdropFilter: "blur(14px) saturate(140%)",
                    WebkitBackdropFilter: "blur(14px) saturate(140%)",
                }}>
                <div
                    className="w-[45%] h-[45%] rounded-full"
                    style={{
                        background: "rgba(255,255,255,0.4)",
                        border: "1px dashed rgba(51,80,122,0.15)",
                    }} />
            </div>
            <span className="text-[11px] text-[#33507a]/35">未收藏</span>
        </div>
    );
}
