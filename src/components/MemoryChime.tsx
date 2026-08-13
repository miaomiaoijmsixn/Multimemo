"use client";
import React, { useState, useEffect, useCallback } from "react";
import { Loader2, X, Eye } from "lucide-react";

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

interface EntityGroup {
    entity: string;
    plogs: PlogItem[];
}

const ENTITY_DECORATIONS: Record<string, {
    emoji: string;
    color: string;
}> = {
    default: {
        emoji: "⭐",
        color: "#B9D1F0"
    },

    food: {
        emoji: "🍓",
        color: "#8FB3E6"
    },

    drink: {
        emoji: "🧋",
        color: "#7FAEE0"
    },

    travel: {
        emoji: "✈️",
        color: "#6FA0DE"
    },

    music: {
        emoji: "🎵",
        color: "#6FA0DE"
    },

    nature: {
        emoji: "🌿",
        color: "#A9C8F2"
    },

    pet: {
        emoji: "🐱",
        color: "#7FAEE0"
    },

    book: {
        emoji: "📖",
        color: "#4F86CC"
    },

    art: {
        emoji: "🎨",
        color: "#8FB3E6"
    },

    celebration: {
        emoji: "🎉",
        color: "#6FA0DE"
    },

    sunset: {
        emoji: "🌅",
        color: "#8FB3E6"
    },

    flower: {
        emoji: "🌸",
        color: "#A9C8F2"
    },

    coffee: {
        emoji: "☕️",
        color: "#5C93D8"
    },

    sky: {
        emoji: "☁️",
        color: "#B9D1F0"
    },

    ocean: {
        emoji: "🌊",
        color: "#5C93D8"
    },

    city: {
        emoji: "🏙️",
        color: "#6FA0DE"
    },

    animal: {
        emoji: "🐰",
        color: "#A9C8F2"
    },

    star: {
        emoji: "⭐",
        color: "#B9D1F0"
    },

    heart: {
        emoji: "💕",
        color: "#8FB3E6"
    }
};

// 精确实体名 → 装饰类型的直接映射（优先于正则猜测）
const EXACT_ENTITY_MAP: Record<string, keyof typeof ENTITY_DECORATIONS> = {
    "樱花": "flower",
    "草莓": "food",
    "海边": "ocean",
    "咖啡": "coffee",
    "落日": "sunset",
    "夕阳": "sunset",
    "猫": "pet",
    "狗": "pet",
};

function guessEntityType(entity: string): keyof typeof ENTITY_DECORATIONS {
    // 精确匹配优先
    if (EXACT_ENTITY_MAP[entity]) return EXACT_ENTITY_MAP[entity];

    const lower = entity.toLowerCase();

    // 具体类型正则排在通用类型前面
    const keywords: [RegExp, keyof typeof ENTITY_DECORATIONS][] = [
        [/樱花|玫瑰|郁金香|向日葵|菊花|牡丹|桃花|梅花|兰花|荷花|花/, "flower"],
        [/咖啡|星巴克|拿铁|美式|摩卡|卡布奇诺/, "coffee"],
        [/海边|沙滩|海浪|贝壳|珊瑚|海岛/, "ocean"],
        [/落日|夕阳|黄昏|晚霞|日落|傍晚/, "sunset"],
        [/音乐|歌|演唱|音乐会|钢琴|吉他|鼓|琴|乐队|唱|曲|旋律|节奏/, "music"],
        [/猫|狗|宠物|鸟|鱼|兔子|仓鼠|动物/, "pet"],
        [/书|阅读|图书馆|故事|诗|小说|文章/, "book"],
        [/画|艺术|展览|博物馆|画廊|摄影|拍照|设计|雕塑/, "art"],
        [/生日|派对|庆祝|节日|圣诞|新年|春节|婚礼|毕业|聚会|纪念/, "celebration"],
        [/天空|蓝天|白云|星空|星星|月亮|太阳|彩虹|云彩/, "sky"],
        [/城市|建筑|高楼|街道|夜景|灯光|霓虹|都市/, "city"],
        [/星星|星空|银河|宇宙|星球|流星|夜空/, "star"],
        [/爱|喜欢|心动|浪漫|情侣|约会|表白|拥抱|亲吻/, "heart"],
        [/奶茶|茶|可乐|果汁|酒|饮料/, "drink"],
        [/草莓|蛋糕|面包|冰淇淋|巧克力|糖果|寿司|火锅|烧烤|饭|菜|汤|面|肉|鱼|虾|蟹|蛋|奶|甜|辣/, "food"],
        [/旅行|飞机|火车|车站|机场|公路|景点|游|旅|山|湖|河|岛|城|寺|塔|桥|公园|广场|街/, "travel"],
        [/草|树|叶|森林|自然|风|雨|雪|阳光|绿|春|秋/, "nature"],
        [/海|海洋/, "ocean"],
    ];

    for (const [regex, type] of keywords) {
        if (regex.test(lower))
            return type;
    }

    return "default";
}

const THREAD_LENGTHS = [62, 42, 88, 58, 108, 70, 96];

export default function MemoryChime() {
    const [groups, setGroups] = useState<EntityGroup[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedGroup, setSelectedGroup] = useState<EntityGroup | null>(null);
    const [previewImage, setPreviewImage] = useState<string | null>(null);


    const fetchGroups = useCallback(async () => {
        setIsLoading(true);

        try {
            const res = await fetch("/api/plogs");

            if (!res.ok)
                throw new Error("获取失败");

            const data = await res.json();
            const plogs: PlogItem[] = data.plogs || [];
            const entityMap = new Map<string, PlogItem[]>();

            for (const plog of plogs) {
                const entity = plog.entity || "未分类";

                if (!entityMap.has(entity))
                    entityMap.set(entity, []);

                entityMap.get(entity)!.push(plog);
            }

            const sorted = Array.from(entityMap.entries()).map(([entity, plogs]) => ({
                entity,
                plogs
            })).sort((a, b) => b.plogs.length - a.plogs.length);

            setGroups(sorted);
        } catch (err) {
            console.warn("Fetch chime groups error:", err);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchGroups();
    }, [fetchGroups]);

    useEffect(() => {
        const handleFocus = () => {
            fetchGroups();
        };

        window.addEventListener("focus", handleFocus);

        return () => {
            window.removeEventListener("focus", handleFocus);
        };
    }, [fetchGroups]);

    const hasGroups = groups.length > 0;

    const placeholderCharms = [0, 1, 2, 3, 4, 5].map(i => ({
        key: `ph-${i}`,
        emoji: "",
        entity: "",
        count: 0,
        color: "#a9c8f2",
        thread: THREAD_LENGTHS[i % THREAD_LENGTHS.length],
        group: null as EntityGroup | null
    }));

    const charms = hasGroups ? groups.map((group, i) => {
        const decoration = ENTITY_DECORATIONS[guessEntityType(group.entity)] || ENTITY_DECORATIONS.default;

        return {
            key: group.entity,
            emoji: decoration.emoji,
            entity: group.entity,
            count: group.plogs.length,
            color: decoration.color,
            thread: THREAD_LENGTHS[i % THREAD_LENGTHS.length],
            group
        };
    }) : placeholderCharms;

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center flex-1 gap-3">
                <Loader2 className="w-8 h-8 text-primary animate-spin" />
                <p className="text-sm text-foreground/60">正在收集记忆碎片...</p>
            </div>
        );
    }

    return (
        <div className="relative flex-1 flex flex-col min-h-0">
            {}
            <div
                className="sticky top-0 z-20 px-5 pt-4 pb-3 border-b border-white/60"
                style={{
                    background: "rgba(255,255,255,0.5)",
                    backdropFilter: "blur(18px) saturate(160%)",
                    WebkitBackdropFilter: "blur(18px) saturate(160%)"
                }}>
                <h1
                    className="text-lg font-bold text-[#33507a]"
                    style={{
                        fontSize: "19px"
                    }}>记忆风铃</h1>
            </div>
            {}
            <div className="relative flex-1 pb-10">
                {}
                <div className="pointer-events-none absolute inset-0 z-0">
                    <span
                        className="absolute top-5 left-8 w-1 h-1 rounded-full bg-white animate-sparkle"
                        style={{
                            boxShadow: "0 0 6px 2px rgba(255,255,255,0.8)"
                        }} />
                    <span
                        className="absolute top-16 right-10 w-[3px] h-[3px] rounded-full bg-white animate-sparkle"
                        style={{
                            boxShadow: "0 0 6px 2px rgba(255,255,255,0.8)",
                            animationDelay: "0.4s"
                        }} />
                    <span
                        className="absolute top-32 left-16 w-[3px] h-[3px] rounded-full bg-white animate-sparkle"
                        style={{
                            boxShadow: "0 0 5px 2px rgba(255,255,255,0.7)",
                            animationDelay: "0.9s"
                        }} />
                    <span
                        className="absolute top-4 right-24 w-[3px] h-[3px] rounded-full bg-white animate-sparkle"
                        style={{
                            boxShadow: "0 0 5px 2px rgba(255,255,255,0.7)",
                            animationDelay: "1.2s"
                        }} />
                    <span
                        className="absolute top-44 right-1/3 w-1 h-1 rounded-full bg-white animate-sparkle"
                        style={{
                            boxShadow: "0 0 6px 2px rgba(255,255,255,0.75)",
                            animationDelay: "1.6s"
                        }} />
                </div>
                {}
                <div className="relative z-10 flex flex-col items-center pt-6">
                    <div
                        className="w-[1.5px] h-5"
                        style={{
                            background: "rgba(70,110,160,0.4)"
                        }} />
                    <div
                        className="animate-chime-float relative overflow-hidden border border-white/60"
                        style={{
                            width: "196px",
                            height: "98px",
                            borderRadius: "98px 98px 8px 8px",
                            background: "linear-gradient(160deg,#cfe3fb 0%,#a9c8f2 55%,#8fb3e6 100%)",
                            boxShadow: "0 14px 34px rgba(90,130,190,0.35), inset 0 2px 12px rgba(255,255,255,0.6)"
                        }}>
                        <div
                            style={{
                                position: "absolute",
                                top: "10px",
                                left: "24px",
                                width: "64px",
                                height: "26px",
                                background: "rgba(255,255,255,0.5)",
                                borderRadius: "50%",
                                filter: "blur(3px)"
                            }} />
                    </div>
                </div>
                {}
                <div
                    className="animate-chime-float relative z-10 flex justify-center items-start gap-3 flex-wrap px-3 pt-2 pb-3">
                    {charms.map(c => <button
                        key={c.key}
                        onClick={() => c.group && setSelectedGroup(c.group)}
                        disabled={!c.group}
                        className="flex flex-col items-center flex-shrink-0 transition-transform duration-300 hover:-translate-y-0.5 active:scale-95 disabled:cursor-default disabled:hover:translate-y-0">
                        {}
                        <div
                            className="w-[1.5px]"
                            style={{
                                height: `${c.thread}px`,
                                background: "linear-gradient(to bottom,rgba(70,110,160,0.4),rgba(70,110,160,0.12))"
                            }} />
                        {}
                        <div
                            className="w-[50px] h-[50px] rounded-full flex items-center justify-center text-[22px] border-[1.5px] border-white/85"
                            style={{
                                background: `${c.color}${c.emoji ? "30" : "22"}`,
                                boxShadow: "0 6px 16px rgba(70,110,160,0.2), inset 0 1px 4px rgba(255,255,255,0.7)"
                            }}>
                            {c.emoji}
                        </div>
                        {}
                        {c.entity && <div
                            className="mt-1.5 text-[10px] font-medium text-white max-w-[52px] truncate"
                            style={{
                                textShadow: "0 1px 4px rgba(20,45,90,0.4)"
                            }}>
                            {c.entity}
                        </div>}
                        {}
                        {c.count > 0 && <div
                            className="text-[8.5px] text-white/80"
                            style={{
                                textShadow: "0 1px 3px rgba(20,45,90,0.35)"
                            }}>
                            {c.count}个
                                                        </div>}
                    </button>)}
                </div>
                <p
                    className="relative z-10 text-center text-[11px] mt-5 text-white/85"
                    style={{
                        textShadow: "0 1px 4px rgba(20,45,90,0.35)"
                    }}>
                    {hasGroups ? "轻触吊坠，唤醒同一段记忆" : "上传照片后，记忆会挂上风铃"}
                </p>
            </div>
            {}
            {selectedGroup && <div
                className="absolute inset-x-0 top-0 bottom-0 z-40 flex items-end justify-center">
                <div
                    className="absolute inset-0 bg-[#1a2740]/25 backdrop-blur-sm"
                    onClick={() => setSelectedGroup(null)} />
                <div
                    className="relative w-full max-h-full rounded-t-3xl p-5 overflow-y-auto animate-slide-up border border-white/70"
                    style={{
                        background: "rgba(245,249,255,0.94)",
                        backdropFilter: "blur(24px) saturate(160%)",
                        WebkitBackdropFilter: "blur(24px) saturate(160%)"
                    }}>
                    <button
                        onClick={() => setSelectedGroup(null)}
                        className="absolute top-3 right-3 w-8 h-8 rounded-full bg-[#33507a]/8 flex items-center justify-center text-[#33507a] hover:bg-[#33507a]/15 transition-colors">
                        <X className="w-4 h-4" />
                    </button>
                    <div className="flex items-center gap-2 mb-4">
                        <span className="text-2xl">
                            {ENTITY_DECORATIONS[guessEntityType(selectedGroup.entity)]?.emoji || "⭐"}
                        </span>
                        <h3 className="text-lg font-semibold text-[#33507a]">{selectedGroup.entity}</h3>
                        <span className="text-xs text-[#33507a]/55 ml-1">
                            {selectedGroup.plogs.length}个记忆
                                                        </span>
                    </div>
                    <div className="flex flex-col gap-3">
                        {selectedGroup.plogs.map(plog => <div
                            key={plog.id}
                            className="rounded-2xl px-4 py-3 shadow-[0_4px_14px_rgba(90,130,180,0.12)]"
                            style={{
                                background: "rgba(255,255,255,0.55)"
                            }}>
                            <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                                {plog.emotion && <span
                                    className="text-[10px] px-2 py-0.5 rounded-full text-[#2f5f9e] shrink-0"
                                    style={{
                                        background: "rgba(143,179,230,0.28)"
                                    }}>
                                    {plog.emotion}
                                </span>}
                                <span className="text-[10px] text-[#33507a]/50 shrink-0">
                                    {new Date(plog.createdAt).toLocaleDateString("zh-CN", { year: "numeric", month: "long", day: "numeric" })}
                                    {plog.entity && <span className="ml-1"> · {plog.entity}</span>}
                                </span>
                            </div>
                            {plog.imageUrl && <button
                                onClick={(e) => { e.stopPropagation(); setPreviewImage(plog.imageUrl); }}
                                className="shrink-0 w-6 h-6 rounded-full bg-[#33507a]/8 flex items-center justify-center text-[#33507a]/50 hover:bg-[#33507a]/15 hover:text-[#33507a]/80 transition-colors">
                                <Eye className="w-3 h-3" />
                            </button>}
                            </div>
                            {plog.audioUrl ? <audio
                                controls
                                preload="none"
                                src={plog.audioUrl}
                                className="w-full mt-2 h-8"
                                style={{
                                    filter: "sepia(0.2) saturate(0.7) hue-rotate(180deg)"
                                }} /> : <p className="text-xs text-[#33507a]/40 mt-2 italic">无录音</p>}
                        </div>)}
                    </div>
                </div>
            </div>}
            {previewImage && <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
                onClick={() => setPreviewImage(null)}>
                <button
                    onClick={() => setPreviewImage(null)}
                    className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/20 flex items-center justify-center text-white hover:bg-white/30 transition-colors">
                    <X className="w-5 h-5" />
                </button>
                <img
                    src={previewImage}
                    alt="记忆图片"
                    className="max-w-[90vw] max-h-[80vh] rounded-2xl object-contain shadow-2xl"
                    onClick={(e) => e.stopPropagation()} />
            </div>}
        </div>
    );
}