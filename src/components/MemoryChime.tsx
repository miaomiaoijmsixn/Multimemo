"use client";
import React, { useState, useEffect, useCallback } from "react";
import { Loader2, X, Sparkles } from "lucide-react";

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

// 梦核蓝色系实体装饰配置
const ENTITY_DECORATIONS: Record<string, { emoji: string; color: string; bgColor: string }> = {
    default: { emoji: "⭐", color: "#8FB3E6", bgColor: "rgba(143,179,230,0.15)" },
    food: { emoji: "🍓", color: "#8FB3E6", bgColor: "rgba(143,179,230,0.12)" },
    drink: { emoji: "🧋", color: "#5C93D8", bgColor: "rgba(92,147,216,0.12)" },
    travel: { emoji: "✈️", color: "#A9C8F2", bgColor: "rgba(169,200,242,0.12)" },
    music: { emoji: "🎵", color: "#6FA0DE", bgColor: "rgba(111,160,222,0.12)" },
    nature: { emoji: "🌿", color: "#A9C8F2", bgColor: "rgba(169,200,242,0.12)" },
    pet: { emoji: "🐱", color: "#7FAEE0", bgColor: "rgba(127,174,224,0.12)" },
    book: { emoji: "📖", color: "#4F86CC", bgColor: "rgba(79,134,204,0.12)" },
    art: { emoji: "🎨", color: "#B9D1F0", bgColor: "rgba(185,209,240,0.12)" },
    celebration: { emoji: "🎉", color: "#5C93D8", bgColor: "rgba(92,147,216,0.12)" },
    sunset: { emoji: "🌅", color: "#7FAEE0", bgColor: "rgba(127,174,224,0.12)" },
    flower: { emoji: "🌸", color: "#B9D1F0", bgColor: "rgba(185,209,240,0.12)" },
    coffee: { emoji: "☕", color: "#5C93D8", bgColor: "rgba(92,147,216,0.12)" },
    sky: { emoji: "☁️", color: "#A9C8F2", bgColor: "rgba(169,200,242,0.12)" },
    ocean: { emoji: "🌊", color: "#8FB3E6", bgColor: "rgba(143,179,230,0.12)" },
    city: { emoji: "🏙️", color: "#4F86CC", bgColor: "rgba(79,134,204,0.12)" },
    animal: { emoji: "🐰", color: "#7FAEE0", bgColor: "rgba(127,174,224,0.12)" },
    star: { emoji: "⭐", color: "#B9D1F0", bgColor: "rgba(185,209,240,0.12)" },
    heart: { emoji: "💕", color: "#8FB3E6", bgColor: "rgba(143,179,230,0.12)" },
};

function guessEntityType(entity: string): keyof typeof ENTITY_DECORATIONS {
    const lower = entity.toLowerCase();
    const keywords: [RegExp, keyof typeof ENTITY_DECORATIONS][] = [
        [/草莓|蛋糕|面包|冰淇淋|巧克力|糖果|寿司|火锅|烧烤|奶茶|可乐|咖啡|茶|酒|饭|菜|汤|面|肉|鱼|虾|蟹|蛋|奶|果|甜|辣|酸|咸/, "food"],
        [/奶茶|咖啡|茶|可乐|果汁|酒|饮料|水|奶/, "drink"],
        [/旅行|飞机|火车|车站|机场|公路|景点|游|旅|山|海|湖|河|岛|城|寺|庙|塔|桥|公园|广场|街|路|巷/, "travel"],
        [/音乐|歌|演唱|音乐会|钢琴|吉他|鼓|琴|乐队|唱|听|曲|调|旋律|节奏/, "music"],
        [/花|草|树|叶|森林|公园|自然|山|河|湖|海|天|云|风|雨|雪|阳光|绿|春|秋/, "nature"],
        [/猫|狗|宠物|鸟|鱼|兔子|仓鼠|动物/, "pet"],
        [/书|阅读|图书馆|文字|故事|诗|小说|文章/, "book"],
        [/画|艺术|展览|博物馆|画廊|摄影|拍照|设计|雕塑/, "art"],
        [/生日|派对|庆祝|节日|圣诞|新年|春节|婚礼|毕业|聚会|纪念/, "celebration"],
        [/落日|夕阳|黄昏|晚霞|日落|傍晚/, "sunset"],
        [/花|玫瑰|樱花|郁金香|向日葵|菊花|牡丹|桃花|梅花|兰花|荷花/, "flower"],
        [/咖啡|星巴克|拿铁|美式|摩卡|卡布奇诺/, "coffee"],
        [/天空|蓝天|白云|星空|星星|月亮|太阳|彩虹|云彩/, "sky"],
        [/海|沙滩|海浪|海洋|海边|贝壳|珊瑚/, "ocean"],
        [/城市|建筑|高楼|街道|夜景|灯光|霓虹|都市/, "city"],
        [/动物|动物园|狮子|老虎|大象|熊猫|猴子|企鹅|海豚|鲸鱼/, "animal"],
        [/星星|星空|银河|宇宙|星球|流星|夜空/, "star"],
        [/爱|喜欢|心动|浪漫|情侣|约会|表白|拥抱|亲吻/, "heart"],
    ];

    for (const [regex, type] of keywords) {
        if (regex.test(lower)) return type;
    }
    return "default";
}

export default function MemoryChime() {
    const [groups, setGroups] = useState<EntityGroup[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedGroup, setSelectedGroup] = useState<EntityGroup | null>(null);
    const [previewPlog, setPreviewPlog] = useState<PlogItem | null>(null);

    const fetchGroups = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await fetch("/api/plogs");
            if (!res.ok) throw new Error("获取失败");
            const data = await res.json();
            const plogs: PlogItem[] = data.plogs || [];

            const entityMap = new Map<string, PlogItem[]>();
            for (const plog of plogs) {
                const entity = plog.entity || "未分类";
                if (!entityMap.has(entity)) entityMap.set(entity, []);
                entityMap.get(entity)!.push(plog);
            }

            const sorted = Array.from(entityMap.entries())
                .map(([entity, plogs]) => ({ entity, plogs }))
                .sort((a, b) => b.plogs.length - a.plogs.length);

            setGroups(sorted);
        } catch (err) {
            console.error("Fetch chime groups error:", err);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchGroups();
    }, [fetchGroups]);

    useEffect(() => {
        const handleFocus = () => { fetchGroups(); };
        window.addEventListener("focus", handleFocus);
        return () => { window.removeEventListener("focus", handleFocus); };
    }, [fetchGroups]);

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
                <Loader2 className="w-8 h-8 text-primary animate-spin" />
                <p className="text-sm text-muted-foreground">正在收集记忆碎片...</p>
            </div>
        );
    }

    if (groups.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-20 gap-4">
                <div className="w-24 h-24 rounded-full bg-accent/20 flex items-center justify-center">
                    <Sparkles className="w-10 h-10 text-muted-foreground/30" />
                </div>
                <p className="text-foreground font-medium">还没有记忆风铃</p>
                <p className="text-sm text-muted-foreground text-center px-8">
                    上传照片和录音，AI会自动提取记忆实体<br />相同实体的记忆会挂在同一串风铃上
                </p>
            </div>
        );
    }

    return (
        <div className="relative min-h-[calc(100vh-100px)]">
            {/* 顶部云朵装饰 */}
            <div className="flex justify-center gap-4 pt-4 pb-2 opacity-40">
                <div className="w-12 h-6 rounded-full bg-accent/40" />
                <div className="w-16 h-8 rounded-full bg-accent/30" />
                <div className="w-12 h-6 rounded-full bg-accent/40" />
            </div>

            {/* 风铃装饰展示区 */}
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-4 p-4">
                {groups.map((group) => {
                    const decoration = ENTITY_DECORATIONS[guessEntityType(group.entity)] || ENTITY_DECORATIONS.default;
                    return (
                        <button
                            key={group.entity}
                            onClick={() => setSelectedGroup(group)}
                            className="flex flex-col items-center gap-2 p-3 rounded-2xl transition-all duration-300 hover:scale-110 active:scale-95"
                            style={{ backgroundColor: decoration.bgColor }}
                        >
                            {/* 悬挂丝线 */}
                            <div className="w-0.5 h-7 rounded-full opacity-30" style={{ backgroundColor: decoration.color }} />
                            {/* 装饰物件 */}
                            <div
                                className="w-16 h-16 rounded-full flex items-center justify-center text-2xl shadow-sm transition-shadow duration-300 hover:shadow-md"
                                style={{
                                    backgroundColor: `${decoration.color}20`,
                                    border: `2px solid ${decoration.color}40`,
                                    boxShadow: `0 4px 14px ${decoration.color}30`,
                                }}
                            >
                                {decoration.emoji}
                            </div>
                            {/* 实体名称 */}
                            <span className="text-xs text-foreground/70 font-medium truncate max-w-[80px] text-center">
                                {group.entity}
                            </span>
                            {/* 记忆数量 */}
                            <span className="text-[10px] text-muted-foreground/60">
                                {group.plogs.length}个记忆
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* 浮窗 - 显示关联记忆 */}
            {selectedGroup && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
                    {/* 半透明遮罩 */}
                    <div
                        className="absolute inset-0 bg-black/20 backdrop-blur-sm"
                        onClick={() => setSelectedGroup(null)}
                    />
                    {/* 浮窗内容 */}
                    <div
                        className="relative w-full sm:max-w-lg max-h-[70vh] rounded-t-2xl sm:rounded-2xl p-5 overflow-y-auto animate-slide-up"
                        style={{
                            backgroundColor: "rgba(245,249,255,0.94)",
                            backdropFilter: "blur(24px) saturate(160%)",
                            WebkitBackdropFilter: "blur(24px) saturate(160%)",
                        }}
                    >
                        {/* 关闭按钮 */}
                        <button
                            onClick={() => setSelectedGroup(null)}
                            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-accent/20 flex items-center justify-center hover:bg-accent/40 transition-colors"
                        >
                            <X className="w-4 h-4 text-foreground/60" />
                        </button>

                        {/* 标题 */}
                        <div className="flex items-center gap-2 mb-4">
                            <span className="text-2xl">
                                {ENTITY_DECORATIONS[guessEntityType(selectedGroup.entity)]?.emoji || "⭐"}
                            </span>
                            <h3 className="text-lg font-semibold text-foreground">{selectedGroup.entity}</h3>
                            <span className="text-xs text-muted-foreground ml-1">
                                {selectedGroup.plogs.length}个记忆
                            </span>
                        </div>

                        {/* 记忆卡片列表 */}
                        <div className="grid grid-cols-2 gap-3">
                            {selectedGroup.plogs.map((plog) => (
                                <div
                                    key={plog.id}
                                    className="rounded-2xl overflow-hidden cursor-pointer shadow-sm hover:shadow-md transition-shadow bg-white/60"
                                    style={{ boxShadow: "0 4px 14px rgba(90,130,180,0.15)" }}
                                    onClick={() => setPreviewPlog(plog)}
                                >
                                    <div className="aspect-square bg-muted/20 overflow-hidden">
                                        <img
                                            src={plog.imageUrl}
                                            alt="记忆"
                                            className="w-full h-full object-cover"
                                            loading="lazy"
                                        />
                                    </div>
                                    <div className="p-2">
                                        {plog.emotion && (
                                            <span
                                                className="text-[10px] px-1.5 py-0.5 rounded-full font-medium"
                                                style={{
                                                    background: "rgba(143,179,230,0.28)",
                                                    color: "#2F5F9E",
                                                }}
                                            >
                                                {plog.emotion}
                                            </span>
                                        )}
                                        {plog.polishedText && (
                                            <p className="text-xs text-foreground/70 mt-1 line-clamp-2">
                                                {plog.polishedText}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* 图片预览 */}
            {previewPlog && (
                <div
                    className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
                    onClick={() => setPreviewPlog(null)}
                >
                    <button
                        onClick={() => setPreviewPlog(null)}
                        className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition-colors z-10"
                    >
                        <X className="w-5 h-5" />
                    </button>
                    <img
                        src={previewPlog.imageUrl}
                        alt="记忆"
                        className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    />
                    {previewPlog.emotion && (
                        <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm text-sm text-white">
                            {previewPlog.emotion}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}