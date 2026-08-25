"use client";
import React, { useState, useRef, useCallback, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

import {
    Mic,
    MicOff,
    Upload,
    RefreshCw,
    ImagePlus,
    Loader2,
    X,
    ChevronLeft,
    ChevronRight,
    Sparkles,
    GripVertical,
    Pencil,
    Camera,
    ImageIcon,
    SwitchCamera,
} from "lucide-react";

interface ImageItem {
    id: string;
    url: string;
    file: File;
    text: string;
    polishedText: string;
    audioBlob: Blob | null;
    textOffsetX: number;
    textOffsetY: number;
}

type TextStyle = "cute" | "funny" | "light" | "literary";
type FontStyle = "literary" | "cute" | "retro" | "minimal";

interface FontConfig {
    name: string;
    canvasFont: string;
    cssClass: string;
    textColor: string;
    shadowColor: string;
    shadowBlur: number;
}

const TEXT_STYLES: {
    key: TextStyle;
    name: string;
}[] = [{
    key: "light",
    name: "淡淡的"
}, {
    key: "cute",
    name: "萌萌哒"
}, {
    key: "funny",
    name: "搞笑女"
}, {
    key: "literary",
    name: "文艺b"
}];

const FONT_CONFIGS: Record<FontStyle, FontConfig> = {
    literary: {
        name: "文艺",
        canvasFont: "PingFangSaTuoTi",
        cssClass: "font-[var(--font-literary)]",
        textColor: "#F5F0E8",
        shadowColor: "rgba(40,30,20,0.55)",
        shadowBlur: 12
    },

    cute: {
        name: "可爱",
        canvasFont: "JinNianYeYaoJiaYouYa",
        cssClass: "font-[var(--font-cute)]",
        textColor: "#FFFFFF",
        shadowColor: "rgba(0,0,0,0.6)",
        shadowBlur: 16
    },

    retro: {
        name: "复古",
        canvasFont: "HuWenMingMingChaoTi",
        cssClass: "font-[var(--font-retro)]",
        textColor: "#F0EBE3",
        shadowColor: "rgba(50,40,35,0.55)",
        shadowBlur: 14
    },

    minimal: {
        name: "简约",
        canvasFont: "Noto Sans SC",
        cssClass: "font-[var(--font-modern)]",
        textColor: "#FFFFFF",
        shadowColor: "rgba(0,0,0,0.5)",
        shadowBlur: 10
    }
};

const FONT_SIZE = 120;
const LINE_HEIGHT = 1.55;
const TEXT_PADDING = 40;
const FONT_KEYS: FontStyle[] = ["literary", "cute", "retro", "minimal"];

const FONT_COLORS: {
    key: string;
    label: string;
    value: string;
    shadowColor: string;
}[] = [{
    key: "black",
    label: "黑色",
    value: "#000000",
    shadowColor: "rgba(255,255,255,0.5)"
}, {
    key: "white",
    label: "白色",
    value: "#FFFFFF",
    shadowColor: "rgba(0,0,0,0.6)"
}, {
    key: "kleinBlue",
    label: "克莱茵蓝",
    value: "#002FA7",
    shadowColor: "rgba(0,0,0,0.5)"
}, {
    key: "yellow",
    label: "黄色",
    value: "#F8C91C",
    shadowColor: "rgba(0,0,0,0.5)"
}];

function generateId(): string {
    return `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

async function convertToWav(audioBlob: Blob): Promise<Blob> {
    try {
        const arrayBuffer = await audioBlob.arrayBuffer();
        const audioContext = new AudioContext();
        let audioBuffer: AudioBuffer;

        try {
            audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
        } catch (decodeErr) {
            await audioContext.close();
            throw new Error("音频解码失败，请尝试重新录音");
        }

        const sampleRate = audioBuffer.sampleRate;
        const length = audioBuffer.length;
        const channelData = audioBuffer.getChannelData(0);
        const dataLength = length * 2;
        const wavBuffer = new ArrayBuffer(44 + dataLength);
        const view = new DataView(wavBuffer);

        const writeString = (offset: number, str: string) => {
            for (let i = 0; i < str.length; i++) {
                view.setUint8(offset + i, str.charCodeAt(i));
            }
        };

        writeString(0, "RIFF");
        view.setUint32(4, 36 + dataLength, true);
        writeString(8, "WAVE");
        writeString(12, "fmt ");
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true);
        view.setUint16(22, 1, true);
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate * 2, true);
        view.setUint16(32, 2, true);
        view.setUint16(34, 16, true);
        writeString(36, "data");
        view.setUint32(40, dataLength, true);
        let offset = 44;

        for (let i = 0; i < length; i++) {
            const sample = Math.max(-1, Math.min(1, channelData[i]));
            view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
            offset += 2;
        }

        await audioContext.close();

        return new Blob([wavBuffer], {
            type: "audio/wav"
        });
    } catch (err) {
        console.error("WAV conversion error:", err);
        throw new Error("音频格式转换失败，请重新录音");
    }
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
    const paragraphs = text.split("\n");
    const lines: string[] = [];

    for (const para of paragraphs) {
        if (para === "") {
            lines.push("");
            continue;
        }

        let currentLine = "";

        for (const char of para) {
            const testLine = currentLine + char;
            const metrics = ctx.measureText(testLine);

            if (metrics.width > maxWidth && currentLine !== "") {
                lines.push(currentLine);
                currentLine = char;
            } else {
                currentLine = testLine;
            }
        }

        if (currentLine)
            lines.push(currentLine);
    }

    return lines;
}

export default function PlogApp(
    {
        embedded = false,
        onSave,
    }: {
        embedded?: boolean;
        onSave?: () => void;
    }
) {
    const [images, setImages] = useState<ImageItem[]>([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [textStyle, setTextStyle] = useState<TextStyle>("light");
    const [fontStyle, setFontStyle] = useState<FontStyle>("literary");
    const [fontSize, setFontSize] = useState(FONT_SIZE);
    const [fontColor, setFontColor] = useState<string | null>(null);
    const [isRecording, setIsRecording] = useState(false);
    const [isTranscribing, setIsTranscribing] = useState(false);
    const [isPolishing, setIsPolishing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [showSaveToast, setShowSaveToast] = useState(false);
    const [rawText, setRawText] = useState("");
    const [streamingText, setStreamingText] = useState("");
    const [showUploadHint, setShowUploadHint] = useState(true);
    const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
    const [facingMode, setFacingMode] = useState<"user" | "environment">("environment");
    const videoRef = useRef<HTMLVideoElement>(null);
    const [errorMessage, setErrorMessage] = useState("");
    const [isEditing, setIsEditing] = useState(false);
    const [editText, setEditText] = useState("");
    const [isDragging, setIsDragging] = useState(false);
    const [fontsLoaded, setFontsLoaded] = useState(false);

    const dragStartRef = useRef({
        x: 0,
        y: 0,
        offsetX: 0,
        offsetY: 0
    });

    const fileInputRef = useRef<HTMLInputElement>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const previewImageRef = useRef<HTMLImageElement | null>(null);
    const currentImage = images[currentIndex] || null;


    useEffect(() => {
        const fontNames = FONT_KEYS.map(key => FONT_CONFIGS[key].canvasFont);

        Promise.all(
            fontNames.map(name => document.fonts.load(`48px "${name}"`).catch(() => {}))
        ).then(() => setFontsLoaded(true));
    }, []);


    useEffect(() => {
        if (currentImage) {
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.src = currentImage.url;

            img.onload = () => {
                previewImageRef.current = img;
                const fontConfig = FONT_CONFIGS[fontStyle];

                document.fonts.load(`${fontSize}px "${fontConfig.canvasFont}"`).then(() => {
                    renderCanvas();
                }).catch(() => {
                    renderCanvas();
                });
            };

            if (img.complete && img.naturalWidth > 0) {
                previewImageRef.current = img;
                const fontConfig = FONT_CONFIGS[fontStyle];

                document.fonts.load(`${fontSize}px "${fontConfig.canvasFont}"`).then(() => {
                    renderCanvas();
                }).catch(() => {
                    renderCanvas();
                });
            }
        }
    }, [
        currentImage?.url,
        currentImage?.polishedText,
        currentImage?.text,
        fontStyle,
        fontSize,
        fontColor,
        currentImage?.textOffsetX,
        currentImage?.textOffsetY
    ]);

    const renderCanvas = useCallback(() => {
        const canvas = canvasRef.current;
        const img = previewImageRef.current;

        if (!canvas || !img)
            return;

        const ctx = canvas.getContext("2d");

        if (!ctx)
            return;

        const maxDim = 1200;
        const scale = Math.min(maxDim / img.naturalWidth, maxDim / img.naturalHeight, 1);
        const w = Math.round(img.naturalWidth * scale);
        const h = Math.round(img.naturalHeight * scale);
        canvas.width = w;
        canvas.height = h;
        ctx.drawImage(img, 0, 0, w, h);
        const text = currentImage?.polishedText || currentImage?.text || "";

        if (!text.trim())
            return;

        const fontConfig = FONT_CONFIGS[fontStyle];
        const userFontSize = fontSize;
        const scaledFontSize = Math.round(userFontSize * scale);
        const lineHeightPx = scaledFontSize * LINE_HEIGHT;
        const padding = Math.round(TEXT_PADDING * scale);
        const maxWidth = w - padding * 2;
        ctx.font = `${scaledFontSize}px "${fontConfig.canvasFont}", sans-serif`;
        const lines = wrapText(ctx, text, maxWidth);
        const textBlockHeight = lines.length * lineHeightPx;
        const defaultY = (h - textBlockHeight) / 2;
        const offsetX = (currentImage?.textOffsetX || 0) * (w * 0.3);
        const offsetY = (currentImage?.textOffsetY || 0) * (h * 0.3);
        const textStartY = defaultY + offsetY;
        ctx.fillStyle = fontColor || fontConfig.textColor;
        ctx.font = `${scaledFontSize}px "${fontConfig.canvasFont}", sans-serif`;
        ctx.textBaseline = "top";
        ctx.shadowColor = fontColor ? FONT_COLORS.find(c => c.value === fontColor)?.shadowColor || "rgba(0,0,0,0.5)" : fontConfig.shadowColor;
        ctx.shadowBlur = fontConfig.shadowBlur * scale;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = Math.round(2 * scale);

        lines.forEach((line, i) => {
            const lineWidth = ctx.measureText(line).width;
            const centeredX = (w - lineWidth) / 2 + offsetX;
            const x = Math.max(0, Math.min(w - lineWidth, centeredX));
            const y = textStartY + i * lineHeightPx;
            ctx.fillText(line, x, y);
        });

        ctx.shadowColor = "transparent";
        ctx.shadowBlur = 0;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
    }, [currentImage, fontStyle, fontSize, fontColor]);

    const handlePointerDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
        const hasText = currentImage?.polishedText || currentImage?.text;

        if (!hasText)
            return;

        e.preventDefault();
        setIsDragging(true);
        const rect = canvasRef.current?.getBoundingClientRect();

        if (!rect)
            return;

        dragStartRef.current = {
            x: e.clientX,
            y: e.clientY,
            offsetX: currentImage.textOffsetX || 0,
            offsetY: currentImage.textOffsetY || 0
        };

        (e.target as HTMLElement).setPointerCapture(e.pointerId);
    }, [currentImage]);

    const handlePointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
        if (!isDragging || !currentImage)
            return;

        e.preventDefault();
        const rect = canvasRef.current?.getBoundingClientRect();

        if (!rect)
            return;

        const dx = (e.clientX - dragStartRef.current.x) / rect.width;
        const dy = (e.clientY - dragStartRef.current.y) / rect.height;
        const newOffsetX = Math.max(-1, Math.min(1, dragStartRef.current.offsetX + dx * 3));
        const newOffsetY = Math.max(-1, Math.min(1, dragStartRef.current.offsetY + dy * 3));
        const canvas = canvasRef.current;
        const img = previewImageRef.current;

        if (canvas && img && img.complete && img.naturalWidth > 0) {
            const ctx = canvas.getContext("2d");

            if (ctx) {
                const w = canvas.width;
                const h = canvas.height;
                ctx.clearRect(0, 0, w, h);
                ctx.drawImage(img, 0, 0, w, h);
                const displayText = currentImage.polishedText || currentImage.text || "";

                if (displayText) {
                    const config = FONT_CONFIGS[fontStyle];
                    const userFontSize = fontSize;
                    const maxDim = 1200;
                    const scale = Math.min(maxDim / img.naturalWidth, maxDim / img.naturalHeight, 1);
                    const scaledFontSize = Math.round(userFontSize * scale);
                    const lineHeightPx = scaledFontSize * LINE_HEIGHT;
                    const padding = Math.round(TEXT_PADDING * scale);
                    const maxWidth = w - padding * 2;
                    const color = fontColor || config.textColor;
                    ctx.font = `${scaledFontSize}px "${config.canvasFont}", sans-serif`;
                    ctx.textBaseline = "top";
                    const lines = wrapText(ctx, displayText, maxWidth);
                    const textBlockHeight = lines.length * lineHeightPx;
                    const defaultY = (h - textBlockHeight) / 2;
                    const offsetX = newOffsetX * (w * 0.3);
                    const offsetY = newOffsetY * (h * 0.3);
                    const textStartY = defaultY + offsetY;
                    ctx.fillStyle = color;
                    ctx.shadowColor = fontColor ? FONT_COLORS.find(c => c.value === fontColor)?.shadowColor || "rgba(0,0,0,0.5)" : config.shadowColor;
                    ctx.shadowBlur = config.shadowBlur * scale;
                    ctx.shadowOffsetX = 0;
                    ctx.shadowOffsetY = Math.round(2 * scale);

                    lines.forEach((line, i) => {
                        const lineWidth = ctx.measureText(line).width;
                        const centeredX = (w - lineWidth) / 2 + offsetX;
                        const x = Math.max(0, Math.min(w - lineWidth, centeredX));
                        const y = textStartY + i * lineHeightPx;
                        ctx.fillText(line, x, y);
                    });

                    ctx.shadowColor = "transparent";
                    ctx.shadowBlur = 0;
                    ctx.shadowOffsetX = 0;
                    ctx.shadowOffsetY = 0;
                }
            }
        }

        setImages(prev => {
            const updated = [...prev];

            if (updated[currentIndex]) {
                updated[currentIndex] = {
                    ...updated[currentIndex],
                    textOffsetX: newOffsetX,
                    textOffsetY: newOffsetY
                };
            }

            return updated;
        });
    }, [isDragging, currentImage, currentIndex, fontStyle, fontSize, fontColor]);

    const handlePointerUp = useCallback(() => {
        setIsDragging(false);
    }, []);

    const handleCanvasDoubleClick = useCallback(() => {
        const displayText = currentImage?.polishedText || currentImage?.text || "";

        if (!displayText.trim())
            return;

        setEditText(displayText);
        setIsEditing(true);
    }, [currentImage]);

    const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;

        if (!files)
            return;

        const newImages: ImageItem[] = [];

        Array.from(files).forEach(file => {
            if (file.type.startsWith("image/")) {
                newImages.push({
                    id: generateId(),
                    url: URL.createObjectURL(file),
                    file,
                    text: "",
                    polishedText: "",
                    audioBlob: null,
                    textOffsetX: 0,
                    textOffsetY: 0
                });
            }
        });

        if (newImages.length > 0) {
            setImages(prev => [...prev, ...newImages]);
            setCurrentIndex(prev => prev === 0 && images.length === 0 ? 0 : prev);
            setShowUploadHint(false);
            stopCamera();

            if (images.length === 0) {
                setCurrentIndex(0);
            }
        }

        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    }, [images.length]);

    const handleRemoveImage = useCallback((index: number) => {
        setImages(prev => {
            const item = prev[index];

            if (item)
                URL.revokeObjectURL(item.url);

            return prev.filter((_, i) => i !== index);
        });

        setCurrentIndex(prev => {
            if (images.length <= 1)
                return 0;

            return Math.min(prev, images.length - 2);
        });

        if (images.length <= 1) {
            setShowUploadHint(true);
        }
    }, [images.length]);

    const goToPrev = useCallback(() => {
        setCurrentIndex(prev => prev > 0 ? prev - 1 : images.length - 1);
    }, [images.length]);

    const goToNext = useCallback(() => {
        setCurrentIndex(prev => prev < images.length - 1 ? prev + 1 : 0);
    }, [images.length]);

    // ---- Camera capture functions ----
    const startCamera = useCallback(async () => {
        try {
            // Stop existing stream
            if (cameraStream) {
                cameraStream.getTracks().forEach(t => t.stop());
            }
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode, width: { ideal: 1280 }, height: { ideal: 1920 } },
                audio: false
            });
            setCameraStream(stream);
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
            }
        } catch {
            setErrorMessage("无法访问摄像头");
        }
    }, [cameraStream, facingMode]);

    const stopCamera = useCallback(() => {
        if (cameraStream) {
            cameraStream.getTracks().forEach(t => t.stop());
            setCameraStream(null);
        }
    }, [cameraStream]);


    const toggleFacingMode = useCallback(() => {
        setFacingMode(prev => prev === "user" ? "environment" : "user");
    }, []);

    // Auto-start camera when showUploadHint is true
    useEffect(() => {
        if (showUploadHint && !cameraStream) {
            startCamera();
        }
        return () => {
            // Cleanup camera on unmount
            if (cameraStream) {
                cameraStream.getTracks().forEach(t => t.stop());
            }
        };
    }, [showUploadHint, cameraStream, startCamera]);

    // Re-start camera when facing mode changes
    useEffect(() => {
        if (showUploadHint) {
            startCamera();
        }
    }, [facingMode]);

    const startRecording = useCallback(async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: true
            });

            const mediaRecorder = new MediaRecorder(stream, {
                mimeType: MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "audio/webm"
            });

            audioChunksRef.current = [];

            mediaRecorder.ondataavailable = e => {
                if (e.data.size > 0) {
                    audioChunksRef.current.push(e.data);
                }
            };

            mediaRecorder.onstop = async () => {
                stream.getTracks().forEach(track => track.stop());

                const audioBlob = new Blob(audioChunksRef.current, {
                    type: "audio/webm"
                });

                setImages(prev => {
                    const updated = [...prev];

                    if (updated[currentIndex]) {
                        updated[currentIndex] = {
                            ...updated[currentIndex],
                            audioBlob
                        };
                    }

                    return updated;
                });

                await transcribeAudio(audioBlob);
            };

            mediaRecorderRef.current = mediaRecorder;
            mediaRecorder.start();
            setIsRecording(true);
        } catch (err) {
            console.error("Failed to start recording:", err);
            setErrorMessage("无法访问麦克风，请检查权限设置");
        }
    }, [currentIndex]);

    const stopRecording = useCallback(() => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
        }
    }, [isRecording]);

    const capturePhoto = useCallback(() => {
        if (!videoRef.current) return;
        const video = videoRef.current;
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(video, 0, 0);
        canvas.toBlob((blob) => {
            if (!blob) return;
            const url = URL.createObjectURL(blob);
            const img = new Image();
            img.onload = () => {
                setImages(prev => {
                    const newItem = { url, img, audioBlob: null, audioUrl: null } as unknown as ImageItem;
                    setCurrentIndex(prev.length);
                    setShowUploadHint(false);
                    return [...prev, newItem];
                });
            };
            img.src = url;
            stopCamera();
            // Auto-start recording after photo captured
            setTimeout(() => startRecording(), 300);
        }, "image/jpeg", 0.92);
    }, [stopCamera, startRecording]);
    const polishText = useCallback(async (text: string, style: TextStyle) => {
        setIsPolishing(true);
        setStreamingText("");

        try {
            const res = await fetch("/api/polish", {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    text,
                    style
                })
            });

            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || "润色失败");
            }

            const reader = res.body?.getReader();

            if (!reader)
                throw new Error("无法读取响应流");

            const decoder = new TextDecoder();
            let accumulated = "";

            while (true) {
                const {
                    done,
                    value
                } = await reader.read();

                if (done)
                    break;

                const chunk = decoder.decode(value, {
                    stream: true
                });

                const lines = chunk.split("\n");

                for (const line of lines) {
                    if (line.startsWith("data: ")) {
                        const data = line.slice(6);

                        if (data === "[DONE]")
                            continue;

                        try {
                            const parsed = JSON.parse(data);

                            if (parsed.error)
                                throw new Error(parsed.error);

                            if (parsed.text) {
                                accumulated += parsed.text;
                                setStreamingText(accumulated);
                            }
                        } catch {}
                    }
                }
            }

            const finalText = accumulated.trim();

            setImages(prev => {
                const updated = [...prev];

                if (updated[currentIndex]) {
                    updated[currentIndex] = {
                        ...updated[currentIndex],
                        polishedText: finalText
                    };
                }

                return updated;
            });
        } catch (err) {
            console.error("Polish error:", err);
            setErrorMessage(err instanceof Error ? err.message : "润色失败，请重试");
        } finally {
            setIsPolishing(false);
        }
    }, [currentIndex]);

    const transcribeAudio = useCallback(async (blob: Blob) => {
        setIsTranscribing(true);
        setRawText("");

        try {
            const wavBlob = await convertToWav(blob);
            const base64 = await blobToBase64(wavBlob);

            const res = await fetch("/api/transcribe", {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    audioBase64: base64
                })
            });

            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || "语音识别失败");
            }

            const data = await res.json();
            const transcribed = data.text || "";
            setRawText(transcribed);

            setImages(prev => {
                const updated = [...prev];

                if (updated[currentIndex]) {
                    updated[currentIndex] = {
                        ...updated[currentIndex],
                        text: transcribed
                    };
                }

                return updated;
            });

            if (transcribed.trim()) {
                setTextStyle("light");
                await polishText(transcribed, "light");
            }
        } catch (err) {
            const errMsg = err instanceof Error ? err.message : String(err);
            // 静音/无有效语音是正常场景，给出友好提示而非报错
            if (errMsg.includes("silence") || errMsg.includes("no valid speech") || errMsg.includes("20000003")) {
                setRawText("");
                setErrorMessage("未检测到语音，请重新录音并说话");
            } else if (errMsg.includes("402") || errMsg.includes("额度")) {
                // 上游语音识别服务额度不足，是服务方限制而非代码缺陷
                console.warn("Transcription quota error:", err);
                setErrorMessage("语音识别服务额度已用完，请稍后再试");
            } else {
                console.error("Transcription error:", err);
                setErrorMessage(errMsg || "语音识别失败，请重试");
            }
        } finally {
            setIsTranscribing(false);
        }
    }, [currentIndex, polishText]);

    const handleTextStyleChange = useCallback((style: TextStyle) => {
        setTextStyle(style);
        const rawSource = currentImage?.text?.trim();

        if (rawSource) {
            polishText(rawSource, style);
        }
    }, [currentImage?.text, polishText]);

    const handleStartEdit = useCallback(() => {
        const text = currentImage?.polishedText || currentImage?.text || "";

        if (!text)
            return;

        setEditText(text);
        setIsEditing(true);
    }, [currentImage?.polishedText, currentImage?.text]);

    const handleFinishEdit = useCallback(() => {
        setIsEditing(false);
        const trimmed = editText.trim();
        const currentPolished = currentImage?.polishedText || "";

        if (trimmed && trimmed !== currentPolished) {
            setImages(prev => {
                const updated = [...prev];

                if (updated[currentIndex]) {
                    updated[currentIndex] = {
                        ...updated[currentIndex],
                        polishedText: trimmed
                    };
                }

                return updated;
            });
        }
    }, [editText, currentImage?.polishedText, currentIndex]);

    const handleSave = useCallback(async () => {
        const canvas = canvasRef.current;

        if (!canvas || !currentImage)
            return;

        setIsSaving(true);

        try {
            const fontConfig = FONT_CONFIGS[fontStyle];
            await document.fonts.load(`${fontSize}px "${fontConfig.canvasFont}"`);
            renderCanvas();
            const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png", 1.0));

            if (!blob)
                throw new Error("生成图片失败");

            const blobUrl = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = blobUrl;
            link.download = `plog_${Date.now()}.png`;
            link.click();
            URL.revokeObjectURL(blobUrl);
            const imageBase64 = await blobToBase64(blob);
            let audioBase64: string | null = null;

            if (currentImage.audioBlob) {
                const wavBlob = await convertToWav(currentImage.audioBlob);
                audioBase64 = await blobToBase64(wavBlob);
            }

            let emotion = "";

            if (currentImage.polishedText) {
                try {
                    const emotionRes = await fetch("/api/emotion", {
                        method: "POST",

                        headers: {
                            "Content-Type": "application/json"
                        },

                        body: JSON.stringify({
                            text: currentImage.polishedText
                        })
                    });

                    if (emotionRes.ok) {
                        const emotionData = await emotionRes.json();
                        emotion = emotionData.emotion || "";
                    }
                } catch {}
            }

            const res = await fetch("/api/save-plog", {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    imageBase64,
                    audioBase64,
                    rawText: currentImage.text,
                    polishedText: currentImage.polishedText,
                    style: textStyle,
                    fontStyle,
                    emotion
                })
            });

            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || "云端保存失败");
            }

            setShowSaveToast(true);
            setTimeout(() => setShowSaveToast(false), 1000);
            onSave?.();
        } catch (err) {
            console.error("Save error:", err);
            setErrorMessage("保存失败，请重试");
        }

        setIsSaving(false);
    }, [currentImage, renderCanvas, textStyle, fontStyle, fontSize]);

    const displayText = isPolishing ? streamingText : currentImage?.polishedText || currentImage?.text || "";

    return (
        <div
            className={embedded ? "flex flex-col min-h-full bg-transparent" : "min-h-screen flex flex-col"}
            style={embedded ? undefined : {
                background: "url('/dream-bg.svg') center / cover fixed"
            }}>
            {}
            <header
                className="sticky top-0 z-50 backdrop-blur-xl backdrop-saturate-150 bg-white/55 border-b border-white/60 px-4 py-3">
                <div className="max-w-2xl mx-auto flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        {embedded ? <h1
                            className="font-bold text-[#33507a]"
                            style={{
                                fontFamily: "\"Noto Serif SC\", serif",
                                fontSize: "19px",
                                letterSpacing: "0.5px"
                            }}>Multimemo</h1> : <>
                            <Link
                                href="/"
                                className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center hover:bg-primary/20 transition-morandi"
                                title="我的回忆">
                                <ChevronLeft className="w-4 h-4 text-foreground" />
                            </Link>
                            <h1
                                className="text-lg font-semibold text-foreground tracking-tight"
                                style={{
                                    fontFamily: "\"Noto Serif SC\", serif",
                                    fontSize: "16px"
                                }}>制作 Plog</h1>
                        </>}
                    </div>
                    <div className="flex items-center gap-2">
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={handleFileChange} />
                        {!embedded && <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => fileInputRef.current?.click()}
                            className="text-muted-foreground hover:text-foreground gap-1.5">
                            <ImagePlus className="w-4 h-4" />
                            <span
                                className="text-xs"
                                style={{
                                    fontFamily: "\"Noto Serif SC\", serif"
                                }}>添加</span>
                        </Button>}
                    </div>
                </div>
            </header>
            {}
            <main
                className="flex-1 flex flex-col max-w-2xl mx-auto w-full px-4 pt-4 pb-6 gap-4">
                {}
                {showUploadHint && <div
                    className="flex-1 flex flex-col items-center justify-center relative bg-black/90 rounded-2xl overflow-hidden min-h-[60vh]">
                    {/* Camera video feed */}
                    <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full h-full object-cover absolute inset-0"
                        style={{ transform: facingMode === "user" ? "scaleX(-1)" : "none" }}
                    />
                    {/* Capture / Recording button - center bottom */}
                    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-4">
                        <button
                            onClick={toggleFacingMode}
                            className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center active:scale-95 transition-transform"
                            title="切换摄像头">
                            <RefreshCw className="w-5 h-5 text-white" />
                        </button>
                        {isRecording ? (
                            <button
                                onClick={stopRecording}
                                className="w-16 h-16 rounded-full border-4 border-red-400 bg-red-500/60 flex items-center justify-center active:scale-90 transition-transform animate-pulse"
                                title="停止录音">
                                <MicOff className="w-6 h-6 text-white" />
                            </button>
                        ) : (
                            <button
                                onClick={capturePhoto}
                                className="w-16 h-16 rounded-full border-4 border-white bg-white/20 flex items-center justify-center active:scale-90 transition-transform"
                                title="拍摄">
                                <div className="w-12 h-12 rounded-full bg-white/80" />
                            </button>
                        )}
                        <div className="w-10 h-10" /> {/* spacer for symmetry */}
                    </div>
                    {/* Album button - bottom right */}
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        className="absolute bottom-6 right-4 flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/20 backdrop-blur-sm active:scale-95 transition-transform"
                        title="从相册选择">
                        <ImageIcon className="w-4 h-4 text-white" />
                        <span className="text-xs text-white">相册</span>
                    </button>
                </div>}
                {}
                <>
                    {}
                    {currentImage && <div
                        className="relative w-full aspect-[3/4] rounded-2xl overflow-hidden shadow-lg bg-muted/30">
                        <canvas
                            ref={canvasRef}
                            className={`w-full h-full object-contain ${currentImage?.polishedText || currentImage?.text ? "cursor-grab" : ""} ${isDragging ? "cursor-grabbing" : ""}`}
                            style={{
                                touchAction: currentImage?.polishedText || currentImage?.text ? "none" : "auto"
                            }}
                            onPointerDown={handlePointerDown}
                            onPointerMove={handlePointerMove}
                            onPointerUp={handlePointerUp}
                            onPointerCancel={handlePointerUp}
                            onDoubleClick={handleCanvasDoubleClick} />
                        {}
                        {(currentImage?.polishedText || currentImage?.text) && !isDragging && !isPolishing && <div
                            className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-1 px-2.5 py-1 rounded-full bg-card/80 backdrop-blur-sm text-xs text-muted-foreground"
                            style={{
                                fontFamily: "\"Noto Serif SC\", serif"
                            }}>
                            <GripVertical className="w-3 h-3" />拖拽移动 · 双击编辑
                                                                                                                                                            </div>}
                        {}
                        {images.length > 1 && <>
                            <button
                                onClick={goToPrev}
                                className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-card/80 backdrop-blur-sm flex items-center justify-center shadow-sm hover:bg-card transition-morandi">
                                <ChevronLeft className="w-4 h-4 text-foreground" />
                            </button>
                            <button
                                onClick={goToNext}
                                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-card/80 backdrop-blur-sm flex items-center justify-center shadow-sm hover:bg-card transition-morandi">
                                <ChevronRight className="w-4 h-4 text-foreground" />
                            </button>
                        </>}
                        <div
                            className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-card/80 backdrop-blur-sm text-xs text-muted-foreground"
                            style={{
                                fontFamily: "\"Noto Serif SC\", serif"
                            }}>
                            {currentIndex + 1}/ {images.length}
                        </div>
                        <button
                            onClick={() => handleRemoveImage(currentIndex)}
                            className="absolute top-3 left-3 w-7 h-7 rounded-full bg-card/80 backdrop-blur-sm flex items-center justify-center shadow-sm hover:bg-destructive/20 transition-morandi">
                            <X className="w-3.5 h-3.5 text-foreground" />
                        </button>
                    {}
                    {currentImage && (
                        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5">
                            <button
                                onClick={isRecording ? stopRecording : startRecording}
                                disabled={isTranscribing || isPolishing}
                                className={`
                    w-14 h-14 rounded-full flex items-center justify-center backdrop-blur-md border border-white/70
                    transition-morandi disabled:opacity-50 disabled:cursor-not-allowed
                    ${isRecording ? "animate-pulse-record text-[#d05a72]" : "text-[#33507a] hover:bg-white/70"}
                  `}
                                style={{
                                    background: "rgba(255,255,255,0.55)",
                                    boxShadow: "0 8px 20px rgba(90,130,180,0.25), inset 0 1px 3px rgba(255,255,255,0.85)"
                                }}>
                                {isRecording ? <MicOff className="w-5 h-5" /> : isTranscribing ? <Loader2 className="w-5 h-5 animate-spin" /> : <Mic className="w-5 h-5" />}
                            </button>
                            {isRecording && <p className="text-xs text-white/90 drop-shadow">点击停止录音</p>}
                        </div>
                    )}
                    </div>}
                    {}
                    {images.length > 1 && <div className="flex gap-2 overflow-x-auto custom-scrollbar pb-1 px-0.5">
                        {images.map((img, idx) => <button
                            key={img.id}
                            onClick={() => setCurrentIndex(idx)}
                            className={`
                      flex-shrink-0 w-14 h-14 rounded-xl overflow-hidden border-2 transition-morandi
                      ${idx === currentIndex ? "border-primary shadow-sm" : "border-transparent opacity-70 hover:opacity-100"}
                    `}>
                            <img
                                src={img.url}
                                alt={`缩略图 ${idx + 1}`}
                                className="w-full h-full object-cover" />
                        </button>)}
                        <button
                            onClick={() => fileInputRef.current?.click()}
                            className="flex-shrink-0 w-14 h-14 rounded-xl border-2 border-dashed border-muted-foreground/30 flex items-center justify-center hover:border-primary/50 transition-morandi">
                            <ImagePlus className="w-5 h-5 text-muted-foreground/50" />
                        </button>
                    </div>}
                    {}
                    {(isTranscribing || isPolishing) && <div
                        className="flex items-center gap-2 px-3 py-2 rounded-xl bg-accent/20 text-accent-foreground text-sm">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{isTranscribing ? "正在识别语音..." : "正在润色文字..."}</span>
                        {isPolishing && streamingText && <span className="text-muted-foreground text-xs ml-1">(实时生成中)</span>}
                    </div>}
                    {}
                    {errorMessage && <div
                        className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-destructive/15 border border-destructive/30">
                        <p className="text-sm text-foreground">{errorMessage}</p>
                        <button
                            onClick={() => setErrorMessage("")}
                            className="flex-shrink-0 text-muted-foreground hover:text-foreground">
                            <X className="w-4 h-4" />
                        </button>
                    </div>}
                    {currentImage?.audioBlob && <div
                        className="space-y-3 px-4 py-3 rounded-xl bg-card border border-border/50">
                        <p
                            className="text-xs text-muted-foreground font-semibold tracking-wide"
                            style={{
                                fontFamily: "\"Noto Serif SC\", serif"
                            }}>字体设计</p>
                        {}
                        <div className="grid grid-cols-4 gap-2">
                            {FONT_KEYS.map(key => {
                                const config = FONT_CONFIGS[key];
                                const isActive = fontStyle === key;

                                return (
                                    <button
                                        key={key}
                                        onClick={() => setFontStyle(key)}
                                        className={`
                        flex items-center justify-center py-3 px-2 rounded-xl border-2 transition-morandi
                        ${isActive ? "border-primary bg-primary/10 shadow-sm" : "border-transparent bg-muted/30 hover:bg-muted/50"}
                      `}>
                                        <span
                                            className={`text-sm ${isActive ? "text-foreground font-medium" : "text-muted-foreground"} ${config.cssClass}`}
                                            style={{
                                                fontFamily: `"${config.canvasFont}", sans-serif`
                                            }}>
                                            {config.name}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                        {}
                        <div className="flex items-center gap-3">
                            <span
                                className="text-xs text-muted-foreground whitespace-nowrap"
                                style={{
                                    fontFamily: "\"Noto Serif SC\", serif",
                                    fontWeight: "bold"
                                }}>字号</span>
                            <input
                                type="range"
                                min={0}
                                max={200}
                                step={2}
                                value={fontSize}
                                onChange={e => setFontSize(Number(e.target.value))}
                                className="flex-1 h-1.5 appearance-none bg-muted rounded-full outline-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary [&::-webkit-slider-thumb]:cursor-pointer" />
                            <span className="text-xs text-muted-foreground w-8 text-right">{fontSize}</span>
                        </div>
                        {}
                        <div className="flex items-center gap-3">
                            <span
                                className="text-xs text-muted-foreground whitespace-nowrap"
                                style={{
                                    fontFamily: "\"Noto Serif SC\", serif",
                                    fontWeight: "bold"
                                }}>颜色</span>
                            <div
                                className="flex items-center gap-2"
                                style={{
                                    borderColor: "#0A0A0A"
                                }}>
                                {FONT_COLORS.map(c => {
                                    const isActive = fontColor === c.value;

                                    return (
                                        <button
                                            key={c.key}
                                            onClick={() => setFontColor(isActive ? null : c.value)}
                                            title={c.label}
                                            className={`w-7 h-7 rounded-full border-2 transition-morandi ${isActive ? "border-primary scale-110 shadow-md" : "border-transparent hover:scale-105"}`}
                                            style={{
                                                backgroundColor: c.value,
                                                boxShadow: "rgba(0, 0, 0, 0.15) 0px 0px 30px 0px"
                                            }}>
                                            {isActive && <svg
                                                className="w-full h-full p-1"
                                                viewBox="0 0 20 20"
                                                fill={c.value === "#FFFFFF" ? "#000" : c.value === "#F8C91C" ? "#000" : "#FFF"}>
                                                <path
                                                    fillRule="evenodd"
                                                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                                    clipRule="evenodd" />
                                            </svg>}
                                        </button>
                                    );
                                })}
                                {}
                                {fontColor && <button
                                    onClick={() => setFontColor(null)}
                                    className="text-xs text-muted-foreground hover:text-foreground transition-morandi ml-1">重置
                                                                                                                                                </button>}
                            </div>
                        </div>
                    </div>}
                    {displayText && !isTranscribing && <div
                        className="space-y-3 px-4 py-3 rounded-xl bg-card border border-border/50">
                        {}
                        <p
                            className="text-xs text-muted-foreground font-semibold tracking-wide"
                            style={{
                                fontFamily: "\"Noto Serif SC\", serif"
                            }}>文案编辑</p>
                        {}
                        <div className="flex items-start gap-2">
                            <Sparkles className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                            {isEditing ? <textarea
                                value={editText}
                                onChange={e => setEditText(e.target.value)}
                                onBlur={handleFinishEdit}
                                onKeyDown={e => {
                                    if (e.key === "Escape")
                                        handleFinishEdit();
                                }}
                                autoFocus
                                rows={4}
                                className={`flex-1 text-sm text-foreground leading-relaxed bg-transparent border-none outline-none resize-none ${FONT_CONFIGS[fontStyle].cssClass}`}
                                style={{
                                    fontFamily: `"${FONT_CONFIGS[fontStyle].canvasFont}", sans-serif`
                                }} /> : <p
                                className={`text-sm text-foreground leading-relaxed whitespace-pre-wrap flex-1 ${FONT_CONFIGS[fontStyle].cssClass}`}
                                style={{
                                    fontFamily: `"${FONT_CONFIGS[fontStyle].canvasFont}", sans-serif`
                                }}>
                                {displayText}
                                {isPolishing && <span className="inline-block w-0.5 h-4 bg-primary ml-0.5 animate-pulse" />}
                            </p>}
                            {!isEditing && !isPolishing && <button
                                onClick={handleStartEdit}
                                className="flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-morandi"
                                title="编辑文案">
                                <Pencil className="w-3.5 h-3.5" />
                            </button>}
                        </div>
                        {}
                        {rawText && !isPolishing && currentImage?.polishedText !== currentImage?.text && <details>
                            <summary
                                className="text-xs text-muted-foreground cursor-pointer hover:text-foreground"
                                style={{
                                    fontFamily: "\"Noto Serif SC\", serif"
                                }}>查看原始文字
                                                                                                                                                                                    </summary>
                            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{rawText}</p>
                        </details>}
                        {}
                        <div>
                            <p
                                className="text-xs text-muted-foreground font-medium mb-1.5"
                                style={{
                                    fontFamily: "\"Noto Serif SC\", serif",
                                    fontWeight: "bold"
                                }}>文本风格</p>
                            <div className="grid grid-cols-4 gap-1.5">
                                {TEXT_STYLES.map(s => {
                                    const isActive = textStyle === s.key;

                                    return (
                                        <button
                                            key={s.key}
                                            onClick={() => handleTextStyleChange(s.key)}
                                            disabled={isPolishing || isTranscribing}
                                            className={`
                            flex items-center justify-center py-2 px-1 rounded-lg border-2 transition-morandi text-xs
                            disabled:opacity-50 disabled:cursor-not-allowed
                            ${isActive ? "border-primary bg-primary/10 text-foreground font-medium" : "border-transparent bg-muted/30 text-muted-foreground hover:bg-muted/50 hover:text-foreground"}
                          `}
                                            style={{
                                                fontFamily: "\"Noto Serif SC\", serif"
                                            }}>
                                            {s.name}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>}
                    {}
                    {currentImage?.audioBlob && <Button
                        onClick={handleSave}
                        disabled={isSaving || !(currentImage?.polishedText || currentImage?.text)}
                        className="w-full py-6 rounded-full border-0 text-white font-medium text-sm gap-2 disabled:opacity-80"
                        style={{
                            fontFamily: "\"Noto Serif SC\", serif",
                            background: "linear-gradient(120deg, #7faee0, #5c93d8)",
                            boxShadow: "0 8px 22px rgba(92,147,216,0.5)"
                        }}>
                        {isSaving ? <>
                            <Loader2 className="w-4 h-4 animate-spin" />保存中...
                                                                                                                                                            </> : <>
                            <span className="text-base leading-none">✦</span>珍藏记忆
                                                                                                                                                            </>}
                    </Button>}
                    {!displayText && !isTranscribing && !isPolishing && <div className="text-center py-2">
                        <p
                            className="text-sm text-muted-foreground"
                            style={{
                                fontWeight: "bold"
                            }}>点击麦克风图标，为这张照片录制一段话</p>
                        <p
                            className="text-xs text-muted-foreground/60 mt-1"
                            style={{
                                fontWeight: "bold"
                            }}>AI 将识别语音并排版在图片上</p>
                    </div>}
                </>
            </main>
            {!embedded && <footer className="py-3 text-center">
                <p className="text-xs text-muted-foreground/50">Plog · 用声音记录每一帧</p>
            </footer>}
            {}
            {showSaveToast && <div
                className="absolute inset-0 z-[999] flex items-center justify-center pointer-events-none">
                <div
                    className="px-6 py-3 rounded-2xl bg-foreground/80 backdrop-blur-sm text-background text-sm font-medium shadow-lg animate-[toastFadeInOut_1s_ease-in-out_forwards]">{"已同步到\"我的回忆\"啦✨"}</div>
            </div>}
        </div>
    );
}