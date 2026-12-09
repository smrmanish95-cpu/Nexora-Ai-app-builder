import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Image as ImageIcon,
  Layers,
  Palette,
  Save,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';

export interface AppIconStudioProps {
  open: boolean;
  onClose: () => void;
  appName: string;
  prompt: string;
  hasIconInProject: boolean;
  hasSplashInProject: boolean;
  onSaveAsset: (filename: 'assets/icon.png' | 'assets/splash.png', dataUrl: string) => void;
}

type StudioTab = 'icon' | 'splash';
type SymbolMode = 'svg' | 'monogram' | 'emoji';

interface GradientPreset {
  id: string;
  label: string;
  start: string;
  end: string;
  angle: number;
  accent: string;
}

const GRADIENT_PRESETS: GradientPreset[] = [
  { id: 'indigo', label: 'Nexora Indigo', start: '#1d4ed8', end: '#4338ca', angle: 135, accent: '#93c5fd' },
  { id: 'cyber', label: 'Electric Cyan', start: '#0284c7', end: '#0f172a', angle: 145, accent: '#38bdf8' },
  { id: 'emerald', label: 'Emerald Matrix', start: '#059669', end: '#064e3b', angle: 135, accent: '#6ee7b7' },
  { id: 'violet', label: 'Aurora Violet', start: '#7c3aed', end: '#1e1b4b', angle: 140, accent: '#c4b5fd' },
  { id: 'amber', label: 'Solar Amber', start: '#ea580c', end: '#7c2d12', angle: 135, accent: '#fdba74' },
  { id: 'crimson', label: 'Crimson Pulse', start: '#e11d48', end: '#4c0519', angle: 135, accent: '#fda4af' },
  { id: 'obsidian', label: 'Obsidian Slate', start: '#334155', end: '#060918', angle: 150, accent: '#e2e8f0' },
];

interface SvgGlyphPreset {
  id: string;
  label: string;
  innerSvg: string;
}

const SVG_GLYPH_PRESETS: SvgGlyphPreset[] = [
  {
    id: 'sparkles',
    label: 'AI Spark',
    innerSvg:
      '<path d="M12 3l1.9 5.2L19 10l-5.1 1.8L12 17l-1.9-5.2L5 10l5.1-1.8L12 3z" stroke-width="2" stroke-linejoin="round"/><path d="M19 3v4M21 5h-4M5 17v4M7 19H3" stroke-width="2" stroke-linecap="round"/>',
  },
  {
    id: 'rocket',
    label: 'Rocket',
    innerSvg:
      '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" stroke-width="2"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" stroke-width="2"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" stroke-width="2" stroke-linecap="round"/>',
  },
  {
    id: 'bolt',
    label: 'Bolt',
    innerSvg:
      '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" stroke-width="2" stroke-linejoin="round"/>',
  },
  {
    id: 'code',
    label: 'Code',
    innerSvg:
      '<polyline points="16 18 22 12 16 6" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><polyline points="8 6 2 12 8 18" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><line x1="14" y1="4" x2="10" y2="20" stroke-width="2" stroke-linecap="round"/>',
  },
  {
    id: 'shield',
    label: 'Shield',
    innerSvg:
      '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" stroke-width="2" stroke-linejoin="round"/><path d="m9 12 2 2 4-4" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  {
    id: 'globe',
    label: 'Globe',
    innerSvg:
      '<circle cx="12" cy="12" r="10" stroke-width="2"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" stroke-width="2"/><path d="M2 12h20" stroke-width="2"/>',
  },
  {
    id: 'layers',
    label: 'Stack',
    innerSvg:
      '<polygon points="12 2 2 7 12 12 22 7 12 2" stroke-width="2" stroke-linejoin="round"/><polyline points="2 17 12 22 22 17" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><polyline points="2 12 12 17 22 12" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  {
    id: 'music',
    label: 'Audio',
    innerSvg:
      '<path d="M9 18V5l12-2v13" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6" cy="18" r="3" stroke-width="2"/><circle cx="18" cy="16" r="3" stroke-width="2"/>',
  },
];

const QUICK_EMOJIS = ['🚀', '⚡', '🤖', '💎', '🔥', '🛡️', '📱', '🎵', '📊', '🌐'];

function deriveMonogram(title: string): string {
  const words = title
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return 'NX';
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.max(0, Math.min(radius, Math.min(width, height) / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function createDirectionalGradient(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  angleDeg: number,
  colorStart: string,
  colorEnd: string
) {
  const rad = ((angleDeg % 360) * Math.PI) / 180;
  const cx = width / 2;
  const cy = height / 2;
  const halfDiag = Math.sqrt(width * width + height * height) / 2;
  const dx = Math.cos(rad) * halfDiag;
  const dy = Math.sin(rad) * halfDiag;
  const grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
  grad.addColorStop(0, colorStart);
  grad.addColorStop(1, colorEnd);
  return grad;
}

function buildSvgDataUrl(innerSvg: string, strokeColor: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 24 24" fill="none" stroke="${strokeColor}">${innerSvg}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to rasterize SVG glyph'));
    img.src = src;
  });
}

export const AppIconStudio: React.FC<AppIconStudioProps> = ({
  open,
  onClose,
  appName,
  prompt,
  hasIconInProject,
  hasSplashInProject,
  onSaveAsset,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTab>('icon');
  const [symbolMode, setSymbolMode] = useState<SymbolMode>('svg');
  const [colorStart, setColorStart] = useState('#1d4ed8');
  const [colorEnd, setColorEnd] = useState('#4338ca');
  const [angle, setAngle] = useState(135);
  const [fgColor, setFgColor] = useState('#ffffff');
  const [cornerRadiusPct, setCornerRadiusPct] = useState(22);
  const [glossOverlay, setGlossOverlay] = useState(true);
  const [iconScalePct, setIconScalePct] = useState(56);
  const [svgGlyphId, setSvgGlyphId] = useState('sparkles');
  const [monogramText, setMonogramText] = useState(() => deriveMonogram(appName));
  const [emojiText, setEmojiText] = useState('🚀');
  const [splashTitle, setSplashTitle] = useState(() => appName || 'NEXORA App');
  const [splashSubtitle, setSplashSubtitle] = useState('Loading workspace...');
  const [savedFeedback, setSavedFeedback] = useState<'icon' | 'splash' | null>(null);
  const [studioError, setStudioError] = useState<string | null>(null);

  const iconCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const splashCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastAppNameRef = useRef(appName);

  useEffect(() => {
    if (open) {
      setStudioError(null);
      setSplashTitle(appName || 'NEXORA App');
      if (lastAppNameRef.current !== appName) {
        lastAppNameRef.current = appName;
        setMonogramText(deriveMonogram(appName));
      } else {
        setMonogramText((prev) => prev || deriveMonogram(appName));
      }
    }
  }, [open, appName]);

  const activeGlyph = useMemo(
    () => SVG_GLYPH_PRESETS.find((g) => g.id === svgGlyphId) ?? SVG_GLYPH_PRESETS[0],
    [svgGlyphId]
  );

  const renderIconToCanvas = useCallback(
    async (canvas: HTMLCanvasElement) => {
      const size = 512;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, size, size);
      const radiusPx = (cornerRadiusPct / 100) * size;

      ctx.save();
      drawRoundedRectPath(ctx, 0, 0, size, size, radiusPx);
      ctx.clip();

      // Gradient background
      ctx.fillStyle = createDirectionalGradient(ctx, size, size, angle, colorStart, colorEnd);
      ctx.fillRect(0, 0, size, size);

      if (glossOverlay) {
        const radial = ctx.createRadialGradient(
          size * 0.28,
          size * 0.22,
          size * 0.04,
          size * 0.4,
          size * 0.35,
          size * 0.72
        );
        radial.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
        radial.addColorStop(0.55, 'rgba(255, 255, 255, 0.05)');
        radial.addColorStop(1, 'rgba(0, 0, 0, 0.16)');
        ctx.fillStyle = radial;
        ctx.fillRect(0, 0, size, size);

        // Subtle inner rim
        drawRoundedRectPath(ctx, 10, 10, size - 20, size - 20, Math.max(0, radiusPx - 8));
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      // Center Glyph / Text / Emoji
      const glyphBox = (iconScalePct / 100) * size;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 10;

      if (symbolMode === 'svg') {
        try {
          const img = await loadImage(buildSvgDataUrl(activeGlyph.innerSvg, fgColor));
          const offset = (size - glyphBox) / 2;
          ctx.drawImage(img, offset, offset, glyphBox, glyphBox);
        } catch {
          ctx.fillStyle = fgColor;
          ctx.font = `700 ${Math.round(glyphBox * 0.65)}px Inter, system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(deriveMonogram(appName), size / 2, size / 2);
        }
      } else if (symbolMode === 'emoji') {
        const emoji = emojiText.trim() || '🚀';
        ctx.font = `${Math.round(glyphBox * 0.84)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(emoji, size / 2, size / 2 + 8);
      } else {
        const label = (monogramText.trim() || 'NX').slice(0, 4);
        const fontSize = label.length >= 3 ? glyphBox * 0.56 : glyphBox * 0.72;
        ctx.fillStyle = fgColor;
        ctx.font = `800 ${Math.round(fontSize)}px "Space Grotesk", Inter, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, size / 2, size / 2 + 4);
      }

      ctx.restore();
    },
    [
      activeGlyph.innerSvg,
      angle,
      appName,
      colorEnd,
      colorStart,
      cornerRadiusPct,
      emojiText,
      fgColor,
      glossOverlay,
      iconScalePct,
      monogramText,
      symbolMode,
    ]
  );

  const renderSplashToCanvas = useCallback(
    async (canvas: HTMLCanvasElement, sourceIconCanvas: HTMLCanvasElement | null) => {
      const w = 1080;
      const h = 1920;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Dark cosmic base + subtle gradient glow matching icon palette
      ctx.fillStyle = '#060918';
      ctx.fillRect(0, 0, w, h);

      const bgGlow = ctx.createRadialGradient(w / 2, h * 0.42, 40, w / 2, h * 0.42, 760);
      bgGlow.addColorStop(0, `${colorStart}55`);
      bgGlow.addColorStop(0.55, `${colorEnd}22`);
      bgGlow.addColorStop(1, 'rgba(6, 9, 24, 0)');
      ctx.fillStyle = bgGlow;
      ctx.fillRect(0, 0, w, h);

      // Draw crisp centered app icon
      if (sourceIconCanvas) {
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 48;
        ctx.shadowOffsetY = 20;
        const badgeSize = 280;
        ctx.drawImage(sourceIconCanvas, (w - badgeSize) / 2, h * 0.36 - badgeSize / 2, badgeSize, badgeSize);
        ctx.restore();
      }

      // Title
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 68px "Space Grotesk", Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText((splashTitle || appName || 'NEXORA App').slice(0, 26), w / 2, h * 0.52);

      // Subtitle
      if (splashSubtitle.trim()) {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '500 32px Inter, system-ui, sans-serif';
        ctx.fillText(splashSubtitle.trim().slice(0, 42), w / 2, h * 0.575);
      }

      // Bottom loading bar track
      const barW = 240;
      const barH = 10;
      const barX = (w - barW) / 2;
      const barY = h * 0.86;
      drawRoundedRectPath(ctx, barX, barY, barW, barH, 5);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.2)';
      ctx.fill();

      drawRoundedRectPath(ctx, barX, barY, barW * 0.62, barH, 5);
      ctx.fillStyle = colorStart;
      ctx.fill();
    },
    [appName, colorEnd, colorStart, splashSubtitle, splashTitle]
  );

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const paint = async () => {
      const iconCanvas = iconCanvasRef.current;
      if (!iconCanvas) return;
      await renderIconToCanvas(iconCanvas);
      if (cancelled) return;
      if (splashCanvasRef.current) {
        await renderSplashToCanvas(splashCanvasRef.current, iconCanvas);
      }
    };

    void paint();
    return () => {
      cancelled = true;
    };
  }, [open, activeTab, renderIconToCanvas, renderSplashToCanvas]);

  if (!open) return null;

  const handleAutoGenerateFromApp = () => {
    const context = `${appName} ${prompt}`.toLowerCase();
    let chosenPreset = GRADIENT_PRESETS[0];
    let chosenGlyph = 'sparkles';
    let chosenEmoji = '🚀';

    if (/finance|bank|pay|wallet|crypto|invoice|cost|analytics/.test(context)) {
      chosenPreset = GRADIENT_PRESETS[2];
      chosenGlyph = 'layers';
      chosenEmoji = '📊';
    } else if (/security|auth|vault|shield|password|admin/.test(context)) {
      chosenPreset = GRADIENT_PRESETS[1];
      chosenGlyph = 'shield';
      chosenEmoji = '🛡️';
    } else if (/music|audio|podcast|radio|sound/.test(context)) {
      chosenPreset = GRADIENT_PRESETS[3];
      chosenGlyph = 'music';
      chosenEmoji = '🎵';
    } else if (/code|dev|ide|terminal|git|api/.test(context)) {
      chosenPreset = GRADIENT_PRESETS[6];
      chosenGlyph = 'code';
      chosenEmoji = '⚡';
    } else if (/shop|store|commerce|food|delivery|travel|globe/.test(context)) {
      chosenPreset = GRADIENT_PRESETS[4];
      chosenGlyph = 'globe';
      chosenEmoji = '🌐';
    } else if (/game|arcade|launch|space|rocket/.test(context)) {
      chosenPreset = GRADIENT_PRESETS[5];
      chosenGlyph = 'rocket';
      chosenEmoji = '🚀';
    }

    setColorStart(chosenPreset.start);
    setColorEnd(chosenPreset.end);
    setAngle(chosenPreset.angle);
    setFgColor('#ffffff');
    setSvgGlyphId(chosenGlyph);
    setEmojiText(chosenEmoji);
    setMonogramText(deriveMonogram(appName));
    setSplashTitle(appName || 'NEXORA App');
  };

  const handleExportToAssets = async (target: 'icon' | 'splash') => {
    const iconCanvas = iconCanvasRef.current;
    if (!iconCanvas) return;
    setStudioError(null);
    try {
      await renderIconToCanvas(iconCanvas);

      if (target === 'icon') {
        const dataUrl = iconCanvas.toDataURL('image/png');
        onSaveAsset('assets/icon.png', dataUrl);
        setSavedFeedback('icon');
        window.setTimeout(() => setSavedFeedback((prev) => (prev === 'icon' ? null : prev)), 2200);
        return;
      }

      const splashCanvas = splashCanvasRef.current;
      if (!splashCanvas) return;
      await renderSplashToCanvas(splashCanvas, iconCanvas);
      const dataUrl = splashCanvas.toDataURL('image/png');
      onSaveAsset('assets/splash.png', dataUrl);
      setSavedFeedback('splash');
      window.setTimeout(() => setSavedFeedback((prev) => (prev === 'splash' ? null : prev)), 2200);
    } catch (err: unknown) {
      setStudioError(
        err instanceof Error ? err.message : `Failed to export ${target === 'icon' ? 'icon.png' : 'splash.png'}.`
      );
    }
  };

  const handleDownloadCurrentPng = async () => {
    const iconCanvas = iconCanvasRef.current;
    if (!iconCanvas) return;
    setStudioError(null);
    try {
      await renderIconToCanvas(iconCanvas);

      let dataUrl = '';
      let filename = 'icon.png';
      if (activeTab === 'splash' && splashCanvasRef.current) {
        await renderSplashToCanvas(splashCanvasRef.current, iconCanvas);
        dataUrl = splashCanvasRef.current.toDataURL('image/png');
        filename = 'splash.png';
      } else {
        dataUrl = iconCanvas.toDataURL('image/png');
        filename = 'icon.png';
      }

      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err: unknown) {
      setStudioError(err instanceof Error ? err.message : 'Unable to download PNG from canvas.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="icon-studio-title"
        className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-[#0b1128] border border-indigo-500/35 rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-6 py-4 border-b border-indigo-500/20 flex flex-wrap items-center justify-between gap-3 shrink-0 bg-[#080d22]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center shrink-0">
              <Palette className="w-4.5 h-4.5 text-blue-300" />
            </div>
            <div className="min-w-0">
              <h2 id="icon-studio-title" className="font-display text-base font-semibold text-white">
                App Icon &amp; Splash Studio (HTML5 Canvas)
              </h2>
              <p className="text-xs text-slate-400">
                Design or auto-generate a 512×512 app icon &amp; 1080×1920 splash screen directly into <span className="font-mono text-blue-300">assets/</span> for APK &amp; EXE builds.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleAutoGenerateFromApp}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-100 bg-indigo-600/30 hover:bg-indigo-600/45 border border-indigo-400/40 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5 text-blue-300" />
              <span>Auto-Generate from App</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close App Icon Studio"
              className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-6">
          {/* Left Column: Live Canvas Previews */}
          <div className="space-y-4 min-w-0">
            {studioError && (
              <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-500/35 text-xs text-rose-200">
                {studioError}
              </div>
            )}

            <div className="flex items-center p-1 bg-[#060918] border border-indigo-500/20 rounded-lg">
              <button
                type="button"
                onClick={() => setActiveTab('icon')}
                className={`flex-1 py-1.5 px-3 text-xs font-semibold rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'icon'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Icon (512×512)</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('splash')}
                className={`flex-1 py-1.5 px-3 text-xs font-semibold rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'splash'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Splash (1080×1920)</span>
              </button>
            </div>

            <div className="p-4 sm:p-5 rounded-xl bg-[#060918] border border-indigo-500/25 flex flex-col items-center justify-center gap-3 min-h-[260px] sm:min-h-[300px]">
              {/* Always keep both canvases mounted so export works cleanly from either tab */}
              <canvas
                ref={iconCanvasRef}
                className={
                  activeTab === 'icon'
                    ? 'w-52 h-52 sm:w-56 sm:h-56 max-w-full object-contain rounded-xl shadow-2xl border border-white/10'
                    : 'hidden'
                }
              />
              <canvas
                ref={splashCanvasRef}
                className={
                  activeTab === 'splash'
                    ? 'h-64 sm:h-72 w-auto max-w-full object-contain rounded-xl shadow-2xl border border-indigo-500/30'
                    : 'hidden'
                }
              />

              <div className="text-[11px] font-mono text-slate-400 text-center">
                {activeTab === 'icon'
                  ? `512 × 512 px PNG · ${hasIconInProject ? 'assets/icon.png exists in project' : 'Ready to export to assets/icon.png'}`
                  : `1080 × 1920 px PNG · ${hasSplashInProject ? 'assets/splash.png exists in project' : 'Ready to export to assets/splash.png'}`}
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => handleExportToAssets('icon')}
                className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {savedFeedback === 'icon' ? (
                  <Check className="w-4 h-4 text-emerald-200" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>
                  {savedFeedback === 'icon'
                    ? 'Saved assets/icon.png!'
                    : 'Save icon.png to assets/'}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleExportToAssets('splash')}
                  className="py-2 px-3 bg-[#131d42] hover:bg-indigo-600 border border-indigo-500/30 text-slate-100 text-xs font-medium rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {savedFeedback === 'splash' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                  ) : (
                    <Layers className="w-3.5 h-3.5 text-blue-300" />
                  )}
                  <span>{savedFeedback === 'splash' ? 'Saved splash.png!' : 'Save splash.png'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCurrentPng}
                  className="py-2 px-3 bg-[#060918] hover:bg-[#131d42] border border-indigo-500/25 text-slate-200 text-xs font-medium rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-slate-400" />
                  <span>Download PNG</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Canvas Design Controls */}
          <div className="space-y-5 min-w-0">
            {/* Symbol Type */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-200">Center Emblem</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'svg', label: 'Vector SVG' },
                      { id: 'monogram', label: 'Text / Monogram' },
                      { id: 'emoji', label: 'Emoji' },
                    ] as const
                  ).map((modeOption) => (
                    <button
                      key={modeOption.id}
                      type="button"
                      onClick={() => setSymbolMode(modeOption.id)}
                      className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
                        symbolMode === modeOption.id
                          ? 'bg-indigo-600/30 border-indigo-400 text-white'
                          : 'bg-[#060918] border-indigo-500/20 text-slate-400 hover:text-white'
                      }`}
                    >
                      {modeOption.label}
                    </button>
                  ))}
                </div>
              </div>

              {symbolMode === 'svg' && (
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                  {SVG_GLYPH_PRESETS.map((glyph) => (
                    <button
                      key={glyph.id}
                      type="button"
                      onClick={() => setSvgGlyphId(glyph.id)}
                      className={`py-2 px-1 rounded-lg border text-[11px] font-medium flex flex-col items-center gap-1 transition-colors cursor-pointer ${
                        svgGlyphId === glyph.id
                          ? 'bg-blue-600/25 border-blue-400 text-white'
                          : 'bg-[#060918] border-indigo-500/20 text-slate-400 hover:text-white'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5 opacity-80" />
                      <span className="truncate max-w-full">{glyph.label}</span>
                    </button>
                  ))}
                </div>
              )}

              {symbolMode === 'monogram' && (
                <div className="space-y-1.5">
                  <label htmlFor="icon-monogram-input" className="text-xs text-slate-300">
                    Monogram / Initials (1–4 chars)
                  </label>
                  <input
                    id="icon-monogram-input"
                    type="text"
                    maxLength={4}
                    value={monogramText}
                    onChange={(e) => setMonogramText(e.target.value)}
                    placeholder="NX"
                    className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-2 text-sm font-mono text-white"
                  />
                </div>
              )}

              {symbolMode === 'emoji' && (
                <div className="space-y-2">
                  <input
                    type="text"
                    maxLength={4}
                    value={emojiText}
                    onChange={(e) => setEmojiText(e.target.value)}
                    aria-label="Emoji symbol"
                    className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-2 text-sm text-white"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setEmojiText(em)}
                        className={`w-8 h-8 rounded-md border text-base flex items-center justify-center cursor-pointer ${
                          emojiText === em
                            ? 'bg-blue-600/30 border-blue-400'
                            : 'bg-[#060918] border-indigo-500/20 hover:bg-[#131d42]'
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Gradient Presets */}
            <div className="space-y-2 pt-3 border-t border-indigo-500/15">
              <span className="text-xs font-semibold text-slate-200">Gradient Background Presets</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {GRADIENT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setColorStart(preset.start);
                      setColorEnd(preset.end);
                      setAngle(preset.angle);
                    }}
                    className="flex items-center gap-2 p-2 rounded-lg bg-[#060918] hover:bg-[#131d42] border border-indigo-500/20 text-left transition-colors cursor-pointer"
                  >
                    <span
                      className="w-4 h-4 rounded shrink-0 border border-white/15"
                      style={{
                        background: `linear-gradient(${preset.angle}deg, ${preset.start}, ${preset.end})`,
                      }}
                    />
                    <span className="text-[11px] text-slate-200 truncate">{preset.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Colors & Geometry */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
              <label className="space-y-1 text-xs text-slate-300">
                <span>Start Color</span>
                <div className="flex items-center gap-2 bg-[#060918] border border-indigo-500/25 rounded-lg px-2 py-1.5">
                  <input
                    type="color"
                    value={colorStart}
                    onChange={(e) => setColorStart(e.target.value)}
                    className="w-6 h-6 bg-transparent border-0 cursor-pointer"
                  />
                  <span className="font-mono text-[11px] text-slate-200">{colorStart}</span>
                </div>
              </label>

              <label className="space-y-1 text-xs text-slate-300">
                <span>End Color</span>
                <div className="flex items-center gap-2 bg-[#060918] border border-indigo-500/25 rounded-lg px-2 py-1.5">
                  <input
                    type="color"
                    value={colorEnd}
                    onChange={(e) => setColorEnd(e.target.value)}
                    className="w-6 h-6 bg-transparent border-0 cursor-pointer"
                  />
                  <span className="font-mono text-[11px] text-slate-200">{colorEnd}</span>
                </div>
              </label>

              <label className="space-y-1 text-xs text-slate-300">
                <span>Emblem Color</span>
                <div className="flex items-center gap-2 bg-[#060918] border border-indigo-500/25 rounded-lg px-2 py-1.5">
                  <input
                    type="color"
                    value={fgColor}
                    onChange={(e) => setFgColor(e.target.value)}
                    className="w-6 h-6 bg-transparent border-0 cursor-pointer"
                  />
                  <span className="font-mono text-[11px] text-slate-200">{fgColor}</span>
                </div>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1 text-xs text-slate-300">
                <div className="flex justify-between">
                  <span>Corner Radius</span>
                  <span className="font-mono text-slate-400">{cornerRadiusPct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  value={cornerRadiusPct}
                  onChange={(e) => setCornerRadiusPct(Number(e.target.value))}
                  className="w-full accent-blue-500"
                />
              </label>

              <label className="space-y-1 text-xs text-slate-300">
                <div className="flex justify-between">
                  <span>Emblem Scale</span>
                  <span className="font-mono text-slate-400">{iconScalePct}%</span>
                </div>
                <input
                  type="range"
                  min={32}
                  max={82}
                  value={iconScalePct}
                  onChange={(e) => setIconScalePct(Number(e.target.value))}
                  className="w-full accent-blue-500"
                />
              </label>

              <label className="space-y-1 text-xs text-slate-300">
                <div className="flex justify-between">
                  <span>Gradient Angle</span>
                  <span className="font-mono text-slate-400">{angle}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={angle}
                  onChange={(e) => setAngle(Number(e.target.value))}
                  className="w-full accent-blue-500"
                />
              </label>
            </div>

            {/* Splash Screen Text + Gloss */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-indigo-500/15">
              <div className="space-y-1">
                <label htmlFor="splash-title-input" className="text-xs text-slate-300">
                  Splash Screen Title
                </label>
                <input
                  id="splash-title-input"
                  type="text"
                  value={splashTitle}
                  onChange={(e) => setSplashTitle(e.target.value)}
                  placeholder="App Name"
                  className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-1.5 text-xs text-white"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="splash-sub-input" className="text-xs text-slate-300">
                  Splash Tagline
                </label>
                <input
                  id="splash-sub-input"
                  type="text"
                  value={splashSubtitle}
                  onChange={(e) => setSplashSubtitle(e.target.value)}
                  placeholder="Powered by NEXORA"
                  className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-1.5 text-xs text-white"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={glossOverlay}
                onChange={(e) => setGlossOverlay(e.target.checked)}
                className="rounded border-indigo-500/40 accent-blue-500"
              />
              <span>Apply glass specular sheen &amp; subtle inner rim</span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
