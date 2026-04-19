"use client";

import React, { useState, useRef, useCallback, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Mic,
  MicOff,
  Upload,
  Download,
  ImagePlus,
  Loader2,
  X,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Check,
} from "lucide-react";

/* ──────────────── Types ──────────────── */

interface ImageItem {
  id: string;
  url: string;
  file: File;
  text: string;
  polishedText: string;
  audioBlob: Blob | null;
}

type PlogStyle = "playful" | "literary" | "modern" | "vintage";

interface StyleConfig {
  name: string;
  emoji: string;
  fontClass: string;
  canvasFont: string;
  textColor: string;
  bgGradient: string;
  textSize: number;
  lineHeight: number;
  padding: number;
  borderRadius: number;
  position: "bottom" | "center" | "top";
}

/* ──────────────── Style Definitions ──────────────── */

const STYLE_CONFIGS: Record<PlogStyle, StyleConfig> = {
  playful: {
    name: "童趣手写",
    emoji: "🎨",
    fontClass: "font-[var(--font-playful)]",
    canvasFont: "ZCOOL KuaiLe",
    textColor: "#FFFFFF",
    bgGradient: "linear-gradient(135deg, rgba(168,150,128,0.85), rgba(181,196,177,0.85))",
    textSize: 22,
    lineHeight: 1.6,
    padding: 20,
    borderRadius: 16,
    position: "bottom",
  },
  literary: {
    name: "文艺清新",
    emoji: "🌿",
    fontClass: "font-[var(--font-literary)]",
    canvasFont: "Noto Serif SC",
    textColor: "#5A5049",
    bgGradient: "linear-gradient(180deg, rgba(240,235,227,0.92), rgba(221,213,202,0.88))",
    textSize: 18,
    lineHeight: 1.8,
    padding: 24,
    borderRadius: 4,
    position: "bottom",
  },
  modern: {
    name: "简约现代",
    emoji: "◻️",
    fontClass: "font-[var(--font-modern)]",
    canvasFont: "Noto Sans SC",
    textColor: "#FAF7F2",
    bgGradient: "linear-gradient(180deg, rgba(90,80,73,0.88), rgba(90,80,73,0.75))",
    textSize: 16,
    lineHeight: 1.7,
    padding: 18,
    borderRadius: 0,
    position: "bottom",
  },
  vintage: {
    name: "复古胶片",
    emoji: "📷",
    fontClass: "font-[var(--font-vintage)]",
    canvasFont: "ZCOOL XiaoWei",
    textColor: "#F0EBE3",
    bgGradient: "linear-gradient(135deg, rgba(74,67,64,0.82), rgba(90,80,73,0.78))",
    textSize: 20,
    lineHeight: 1.7,
    padding: 22,
    borderRadius: 8,
    position: "bottom",
  },
};

const STYLES: PlogStyle[] = ["playful", "literary", "modern", "vintage"];

/* ──────────────── Helpers ──────────────── */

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

/* Convert audio blob to WAV format (ASR requires WAV/MP3/OGG/M4A) */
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

    // Use mono channel for ASR compatibility
    const sampleRate = audioBuffer.sampleRate;
    const length = audioBuffer.length;
    const channelData = audioBuffer.getChannelData(0); // mono

    // Create WAV buffer
    const dataLength = length * 2; // 16-bit PCM
    const wavBuffer = new ArrayBuffer(44 + dataLength);
    const view = new DataView(wavBuffer);

    // WAV header
    const writeString = (offset: number, str: string) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeString(0, "RIFF");
    view.setUint32(4, 36 + dataLength, true);
    writeString(8, "WAVE");
    writeString(12, "fmt ");
    view.setUint32(16, 16, true); // chunk size
    view.setUint16(20, 1, true); // PCM format
    view.setUint16(22, 1, true); // mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true); // byte rate (sampleRate * numChannels * bitsPerSample/8)
    view.setUint16(32, 2, true); // block align (numChannels * bitsPerSample/8)
    view.setUint16(34, 16, true); // bits per sample
    writeString(36, "data");
    view.setUint32(40, dataLength, true);

    // Write PCM samples
    let offset = 44;
    for (let i = 0; i < length; i++) {
      const sample = Math.max(-1, Math.min(1, channelData[i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }

    await audioContext.close();
    return new Blob([wavBuffer], { type: "audio/wav" });
  } catch (err) {
    console.error("WAV conversion error:", err);
    throw new Error("音频格式转换失败，请重新录音");
  }
}

/* Wrap text for canvas rendering */
function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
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
    if (currentLine) lines.push(currentLine);
  }
  return lines;
}

/* ──────────────── Main Component ──────────────── */

export default function PlogApp() {
  const [images, setImages] = useState<ImageItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedStyle, setSelectedStyle] = useState<PlogStyle>("playful");
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isPolishing, setIsPolishing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [rawText, setRawText] = useState("");
  const [polishedText, setPolishedText] = useState("");
  const [streamingText, setStreamingText] = useState("");
  const [showUploadHint, setShowUploadHint] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewImageRef = useRef<HTMLImageElement | null>(null);

  const currentImage = images[currentIndex] || null;

  /* ──── Load image for canvas ──── */
  useEffect(() => {
    if (currentImage) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = currentImage.url;
      img.onload = () => {
        previewImageRef.current = img;
        // Wait for fonts to be loaded before rendering
        document.fonts.ready.then(() => {
          renderCanvas();
        });
      };
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentImage?.url, currentImage?.polishedText, selectedStyle]);

  /* ──── Canvas rendering ──── */
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const img = previewImageRef.current;
    if (!canvas || !img) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Set canvas to image dimensions
    const maxDim = 1200;
    const scale = Math.min(maxDim / img.naturalWidth, maxDim / img.naturalHeight, 1);
    const w = Math.round(img.naturalWidth * scale);
    const h = Math.round(img.naturalHeight * scale);
    canvas.width = w;
    canvas.height = h;

    // Draw image
    ctx.drawImage(img, 0, 0, w, h);

    // Draw text overlay
    const text = currentImage?.polishedText || "";
    if (!text.trim()) return;

    const styleConfig = STYLE_CONFIGS[selectedStyle];
    const fontSize = Math.round(styleConfig.textSize * scale);
    const lineHeightPx = fontSize * styleConfig.lineHeight;
    const padding = Math.round(styleConfig.padding * scale);
    const maxWidth = w - padding * 2;

    ctx.font = `${fontSize}px "${styleConfig.canvasFont}", sans-serif`;
    const lines = wrapText(ctx, text, maxWidth);
    const textBlockHeight = lines.length * lineHeightPx + padding * 2;

    // Background position
    let bgY: number;
    if (styleConfig.position === "bottom") {
      bgY = h - textBlockHeight - padding;
    } else if (styleConfig.position === "top") {
      bgY = padding;
    } else {
      bgY = (h - textBlockHeight) / 2;
    }

    // Draw rounded rect background
    const bgX = padding / 2;
    const bgW = w - padding;
    const bgH = textBlockHeight;
    const r = styleConfig.borderRadius * scale;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(bgX + r, bgY);
    ctx.lineTo(bgX + bgW - r, bgY);
    ctx.quadraticCurveTo(bgX + bgW, bgY, bgX + bgW, bgY + r);
    ctx.lineTo(bgX + bgW, bgY + bgH - r);
    ctx.quadraticCurveTo(bgX + bgW, bgY + bgH, bgX + bgW - r, bgY + bgH);
    ctx.lineTo(bgX + r, bgY + bgH);
    ctx.quadraticCurveTo(bgX, bgY + bgH, bgX, bgY + bgH - r);
    ctx.lineTo(bgX, bgY + r);
    ctx.quadraticCurveTo(bgX, bgY, bgX + r, bgY);
    ctx.closePath();

    // Style-specific gradient
    const gradient = ctx.createLinearGradient(bgX, bgY, bgX + bgW, bgY + bgH);
    if (selectedStyle === "literary") {
      gradient.addColorStop(0, "rgba(240,235,227,0.92)");
      gradient.addColorStop(1, "rgba(221,213,202,0.88)");
    } else if (selectedStyle === "modern") {
      gradient.addColorStop(0, "rgba(90,80,73,0.88)");
      gradient.addColorStop(1, "rgba(90,80,73,0.75)");
    } else if (selectedStyle === "vintage") {
      gradient.addColorStop(0, "rgba(74,67,64,0.82)");
      gradient.addColorStop(1, "rgba(90,80,73,0.78)");
    } else {
      gradient.addColorStop(0, "rgba(168,150,128,0.85)");
      gradient.addColorStop(1, "rgba(181,196,177,0.85)");
    }

    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.restore();

    // Draw text
    ctx.fillStyle = styleConfig.textColor;
    ctx.font = `${fontSize}px "${styleConfig.canvasFont}", sans-serif`;
    ctx.textBaseline = "top";

    lines.forEach((line, i) => {
      const x = padding;
      const y = bgY + padding + i * lineHeightPx;
      ctx.fillText(line, x, y);
    });
  }, [currentImage, selectedStyle]);

  /* ──── Image Upload ──── */
  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (!files) return;

      const newImages: ImageItem[] = [];
      Array.from(files).forEach((file) => {
        if (file.type.startsWith("image/")) {
          newImages.push({
            id: generateId(),
            url: URL.createObjectURL(file),
            file,
            text: "",
            polishedText: "",
            audioBlob: null,
          });
        }
      });

      if (newImages.length > 0) {
        setImages((prev) => {
          const updated = [...prev, ...newImages];
          return updated;
        });
        setCurrentIndex((prev) => (prev === 0 && images.length === 0 ? 0 : prev));
        setShowUploadHint(false);
        // Auto-select first new image if no image was selected
        if (images.length === 0) {
          setCurrentIndex(0);
        }
      }

      // Reset input
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    },
    [images.length]
  );

  /* ──── Remove Image ──── */
  const handleRemoveImage = useCallback(
    (index: number) => {
      setImages((prev) => {
        const item = prev[index];
        if (item) URL.revokeObjectURL(item.url);
        const updated = prev.filter((_, i) => i !== index);
        return updated;
      });
      setCurrentIndex((prev) => {
        if (images.length <= 1) return 0;
        return Math.min(prev, images.length - 2);
      });
      if (images.length <= 1) {
        setShowUploadHint(true);
      }
    },
    [images.length]
  );

  /* ──── Navigate Images ──── */
  const goToPrev = useCallback(() => {
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : images.length - 1));
  }, [images.length]);

  const goToNext = useCallback(() => {
    setCurrentIndex((prev) => (prev < images.length - 1 ? prev + 1 : 0));
  }, [images.length]);

  /* ──── Recording ──── */
  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : "audio/webm",
      });
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = async () => {
        // Stop all tracks
        stream.getTracks().forEach((track) => track.stop());

        const audioBlob = new Blob(audioChunksRef.current, {
          type: "audio/webm",
        });

        // Save to current image
        setImages((prev) => {
          const updated = [...prev];
          if (updated[currentIndex]) {
            updated[currentIndex] = {
              ...updated[currentIndex],
              audioBlob,
            };
          }
          return updated;
        });

        // Transcribe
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

  /* ──── Transcribe Audio ──── */
  const transcribeAudio = useCallback(
    async (blob: Blob) => {
      setIsTranscribing(true);
      setRawText("");
      setPolishedText("");
      setStreamingText("");

      try {
        // Convert to WAV format (ASR requires WAV/MP3/OGG/M4A)
        const wavBlob = await convertToWav(blob);
        const base64 = await blobToBase64(wavBlob);

        const res = await fetch("/api/transcribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ audioBase64: base64 }),
        });

        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || "语音识别失败");
        }

        const data = await res.json();
        const transcribed = data.text || "";
        setRawText(transcribed);

        // Update image with raw text
        setImages((prev) => {
          const updated = [...prev];
          if (updated[currentIndex]) {
            updated[currentIndex] = {
              ...updated[currentIndex],
              text: transcribed,
            };
          }
          return updated;
        });

        // Auto-polish after transcription
        if (transcribed.trim()) {
          await polishText(transcribed);
        }
      } catch (err) {
        console.error("Transcription error:", err);
        setErrorMessage(err instanceof Error ? err.message : "语音识别失败，请重试");
      } finally {
        setIsTranscribing(false);
      }
    },
    [currentIndex]
  );

  /* ──── Polish Text with LLM (Streaming) ──── */
  const polishText = useCallback(
    async (text: string) => {
      setIsPolishing(true);
      setStreamingText("");

      try {
        const res = await fetch("/api/polish", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, style: selectedStyle }),
        });

        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || "润色失败");
        }

        const reader = res.body?.getReader();
        if (!reader) throw new Error("无法读取响应流");

        const decoder = new TextDecoder();
        let accumulated = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n");

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const data = line.slice(6);
              if (data === "[DONE]") continue;
              try {
                const parsed = JSON.parse(data);
                if (parsed.error) {
                  throw new Error(parsed.error);
                }
                if (parsed.text) {
                  accumulated += parsed.text;
                  setStreamingText(accumulated);
                }
              } catch {
                // Skip malformed JSON
              }
            }
          }
        }

        const finalText = accumulated.trim();
        setPolishedText(finalText);

        // Update image with polished text
        setImages((prev) => {
          const updated = [...prev];
          if (updated[currentIndex]) {
            updated[currentIndex] = {
              ...updated[currentIndex],
              polishedText: finalText,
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
    },
    [currentIndex, selectedStyle]
  );

  /* ──── Re-polish when style changes (if raw text exists) ──── */
  const handleStyleChange = useCallback(
    (style: PlogStyle) => {
      setSelectedStyle(style);
      if (currentImage?.text?.trim()) {
        polishText(currentImage.text);
      }
    },
    [currentImage?.text, polishText]
  );

  /* ──── Save / Download ──── */
  const handleSave = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || !currentImage) return;

    setIsSaving(true);

    try {
      // Wait for fonts to be ready
      await document.fonts.ready;

      // Re-render canvas at full quality
      renderCanvas();

      // Convert canvas to blob
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/png", 1.0)
      );

      if (!blob) throw new Error("生成图片失败");

      const imageBase64 = await blobToBase64(blob);

      // Convert audio to WAV base64 if available
      let audioBase64: string | null = null;
      if (currentImage.audioBlob) {
        const wavBlob = await convertToWav(currentImage.audioBlob);
        audioBase64 = await blobToBase64(wavBlob);
      }

      // Upload to storage and save to database
      const res = await fetch("/api/save-plog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64,
          audioBase64,
          rawText: currentImage.text,
          polishedText: currentImage.polishedText,
          style: selectedStyle,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "保存失败");
      }

      const data = await res.json();

      // Download using fetch + blob pattern
      const downloadResponse = await fetch(data.downloadUrl);
      const downloadBlob = await downloadResponse.blob();
      const blobUrl = URL.createObjectURL(downloadBlob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `plog_${Date.now()}.png`;
      link.click();
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error("Save error:", err);
      // Fallback: direct canvas download
      try {
        const dataUrl = canvasRef.current?.toDataURL("image/png");
        if (dataUrl) {
          const link = document.createElement("a");
          link.href = dataUrl;
          link.download = `plog_${Date.now()}.png`;
          link.click();
        }
      } catch {
        setErrorMessage("保存失败，请重试");
      }
    } finally {
      setIsSaving(false);
    }
  }, [currentImage, renderCanvas, selectedStyle]);

  /* ──── Display text for the current image ──── */
  const displayText = isPolishing
    ? streamingText
    : currentImage?.polishedText || "";

  /* ──── Render ──── */
  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* ── Header ── */}
      <header className="sticky top-0 z-50 bg-card/80 backdrop-blur-md border-b border-border/50 px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
              <span className="text-sm">📸</span>
            </div>
            <h1 className="text-lg font-semibold text-foreground tracking-tight">
              Plog
            </h1>
            <span className="text-xs text-muted-foreground ml-1">
              图片日记
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/memories"
              className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center hover:bg-primary/20 transition-morandi"
              title="我的记忆"
            >
              <span className="text-sm">📋</span>
            </Link>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={handleFileChange}
            />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="text-muted-foreground hover:text-foreground gap-1.5"
            >
              <ImagePlus className="w-4 h-4" />
              <span className="text-xs">添加</span>
            </Button>
          </div>
        </div>
      </header>

      {/* ── Main Content ── */}
      <main className="flex-1 flex flex-col max-w-2xl mx-auto w-full px-4 py-4 gap-4">
        {/* Upload Area (shown when no images) */}
        {showUploadHint && (
          <div
            className="flex-1 flex flex-col items-center justify-center gap-6 py-20 cursor-pointer group"
            onClick={() => fileInputRef.current?.click()}
          >
            <div className="w-24 h-24 rounded-3xl bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-morandi">
              <Upload className="w-10 h-10 text-primary/60 group-hover:text-primary/80 transition-morandi" />
            </div>
            <div className="text-center">
              <p className="text-foreground font-medium mb-1">
                从相册选择照片
              </p>
              <p className="text-sm text-muted-foreground">
                支持多选，开始你的 Plog 之旅
              </p>
            </div>
          </div>
        )}

        {/* Image Preview Area */}
        {currentImage && (
          <>
            {/* Canvas Preview */}
            <div className="relative w-full aspect-[3/4] rounded-2xl overflow-hidden shadow-lg bg-muted/30">
              <canvas
                ref={canvasRef}
                className="w-full h-full object-contain"
              />

              {/* Navigation Arrows */}
              {images.length > 1 && (
                <>
                  <button
                    onClick={goToPrev}
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-card/80 backdrop-blur-sm flex items-center justify-center shadow-sm hover:bg-card transition-morandi"
                  >
                    <ChevronLeft className="w-4 h-4 text-foreground" />
                  </button>
                  <button
                    onClick={goToNext}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-card/80 backdrop-blur-sm flex items-center justify-center shadow-sm hover:bg-card transition-morandi"
                  >
                    <ChevronRight className="w-4 h-4 text-foreground" />
                  </button>
                </>
              )}

              {/* Image Counter */}
              <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-card/80 backdrop-blur-sm text-xs text-muted-foreground">
                {currentIndex + 1} / {images.length}
              </div>

              {/* Remove button */}
              <button
                onClick={() => handleRemoveImage(currentIndex)}
                className="absolute top-3 left-3 w-7 h-7 rounded-full bg-card/80 backdrop-blur-sm flex items-center justify-center shadow-sm hover:bg-destructive/20 transition-morandi"
              >
                <X className="w-3.5 h-3.5 text-foreground" />
              </button>

              {/* Record Button (floating) */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
                <button
                  onClick={isRecording ? stopRecording : startRecording}
                  disabled={isTranscribing || isPolishing}
                  className={`
                    w-14 h-14 rounded-full flex items-center justify-center shadow-lg
                    transition-morandi disabled:opacity-50 disabled:cursor-not-allowed
                    ${
                      isRecording
                        ? "bg-destructive text-white animate-pulse-record"
                        : "bg-primary text-primary-foreground hover:bg-primary/90"
                    }
                  `}
                >
                  {isRecording ? (
                    <MicOff className="w-5 h-5" />
                  ) : isTranscribing ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Mic className="w-5 h-5" />
                  )}
                </button>
                {isRecording && (
                  <p className="text-center text-xs text-white mt-2 drop-shadow-md">
                    点击停止录音
                  </p>
                )}
              </div>
            </div>

            {/* Thumbnail Bar */}
            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto custom-scrollbar pb-1 px-0.5">
                {images.map((img, idx) => (
                  <button
                    key={img.id}
                    onClick={() => setCurrentIndex(idx)}
                    className={`
                      flex-shrink-0 w-14 h-14 rounded-xl overflow-hidden border-2 transition-morandi
                      ${
                        idx === currentIndex
                          ? "border-primary shadow-sm"
                          : "border-transparent opacity-70 hover:opacity-100"
                      }
                    `}
                  >
                    <img
                      src={img.url}
                      alt={`缩略图 ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-shrink-0 w-14 h-14 rounded-xl border-2 border-dashed border-muted-foreground/30 flex items-center justify-center hover:border-primary/50 transition-morandi"
                >
                  <ImagePlus className="w-5 h-5 text-muted-foreground/50" />
                </button>
              </div>
            )}

            {/* Status Indicator */}
            {(isTranscribing || isPolishing) && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-accent/20 text-accent-foreground text-sm">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>
                  {isTranscribing
                    ? "正在识别语音..."
                    : "正在润色文字..."}
                </span>
                {isPolishing && streamingText && (
                  <span className="text-muted-foreground text-xs ml-1">
                    (实时生成中)
                  </span>
                )}
              </div>
            )}

            {/* Error Message */}
            {errorMessage && (
              <div className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-destructive/15 border border-destructive/30">
                <p className="text-sm text-foreground">{errorMessage}</p>
                <button
                  onClick={() => setErrorMessage("")}
                  className="flex-shrink-0 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Text Preview */}
            {displayText && !isTranscribing && (
              <div className="relative px-4 py-3 rounded-xl bg-card border border-border/50">
                <div className="flex items-start gap-2">
                  <Sparkles className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                  <p
                    className={`text-sm text-foreground leading-relaxed whitespace-pre-wrap ${STYLE_CONFIGS[selectedStyle].fontClass}`}
                  >
                    {displayText}
                    {isPolishing && (
                      <span className="inline-block w-0.5 h-4 bg-primary ml-0.5 animate-pulse" />
                    )}
                  </p>
                </div>
                {rawText && !isPolishing && (
                  <details className="mt-2">
                    <summary className="text-xs text-muted-foreground cursor-pointer hover:text-foreground">
                      查看原始文字
                    </summary>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                      {rawText}
                    </p>
                  </details>
                )}
              </div>
            )}

            {/* Style Selector */}
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground font-medium">
                选择风格
              </p>
              <div className="grid grid-cols-4 gap-2">
                {STYLES.map((style) => {
                  const config = STYLE_CONFIGS[style];
                  const isActive = selectedStyle === style;
                  return (
                    <button
                      key={style}
                      onClick={() => handleStyleChange(style)}
                      disabled={isPolishing || isTranscribing}
                      className={`
                        flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl border-2 transition-morandi
                        disabled:opacity-50 disabled:cursor-not-allowed
                        ${
                          isActive
                            ? "border-primary bg-primary/10 shadow-sm"
                            : "border-transparent bg-card hover:bg-muted/50"
                        }
                      `}
                    >
                      <span className="text-lg">{config.emoji}</span>
                      <span
                        className={`text-xs ${isActive ? "text-foreground font-medium" : "text-muted-foreground"}`}
                      >
                        {config.name}
                      </span>
                      {isActive && (
                        <Check className="w-3 h-3 text-primary" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Save Button */}
            <Button
              onClick={handleSave}
              disabled={isSaving || !currentImage?.polishedText}
              className="w-full py-6 rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground font-medium text-sm gap-2 shadow-md disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  保存中...
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  保存到相册
                </>
              )}
            </Button>

            {/* Empty state when no text yet */}
            {!displayText && !isTranscribing && !isPolishing && (
              <div className="text-center py-4">
                <p className="text-sm text-muted-foreground">
                  点击麦克风图标，为这张照片录制一段话
                </p>
                <p className="text-xs text-muted-foreground/60 mt-1">
                  AI 将帮你润色并排版在图片上
                </p>
              </div>
            )}
          </>
        )}
      </main>

      {/* ── Footer ── */}
      <footer className="py-3 text-center">
        <p className="text-xs text-muted-foreground/50">
          Plog · 用声音记录每一帧
        </p>
      </footer>
    </div>
  );
}
