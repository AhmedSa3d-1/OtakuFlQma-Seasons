import type { AnimeItem, CommunityStats } from '../types/anime';
import { getDisplayTitle } from './animeFilter';
import { getRuntimeMode } from './api';
import { computeStoryGridLayout, type StoryLayoutMode } from './storyLayout';

export type StoryBackgroundTheme = 'obsidian' | 'crimson' | 'gold';

export interface StoryRenderOptions {
  items: AnimeItem[];
  seasonLabelAr: string;
  seasonLabelEn: string;
  layoutMode: StoryLayoutMode;
  backgroundTheme: StoryBackgroundTheme;
  showTitles: boolean;
  showCount: boolean;
  customLogoUrl?: string | null;
  socialHandle?: string;
  socialPlatforms?: string[];
}

export interface CommunityGraphicOptions {
  stats: CommunityStats;
  seasonLabelAr: string;
  seasonLabelEn: string;
  format: 'post_1080x1350' | 'story_1080x1920';
  customLogoUrl?: string | null;
  socialHandle?: string;
  socialPlatforms?: string[];
}

const STORY_BG_IMAGES: Record<Exclude<StoryBackgroundTheme, 'obsidian'>, string> = {
  crimson: './src/assets/images/story_bg_crimson_1795393451107.jpg',
  gold: './src/assets/images/story_bg_gold_1795393451037.jpg',
};

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function loadImageSmart(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) return null;
  if (url.startsWith('https://')) {
    if (getRuntimeMode() === 'server') {
      const proxied = await loadImage(`./api/proxy-image?url=${encodeURIComponent(url)}`);
      if (proxied) return proxied;
    }
    try {
      const res = await fetch(url, { mode: 'cors', cache: 'no-store' });
      if (res.ok) {
        const blob = await res.blob();
        const objUrl = URL.createObjectURL(blob);
        const img = await loadImage(objUrl);
        URL.revokeObjectURL(objUrl);
        if (img) return img;
      }
    } catch {
      // Fallback below
    }
    return loadImage(`./api/proxy-image?url=${encodeURIComponent(url)}`);
  }
  return loadImage(url);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Draws an image filling target box while anchoring near top-center (yBias=0.18)
 * so character faces and upper heads in anime posters are never cropped off.
 */
function drawImageCoverTop(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  yBias = 0.16
): void {
  const imgRatio = img.width / img.height;
  const targetRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (imgRatio > targetRatio) {
    sw = img.height * targetRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / targetRatio;
    sy = (img.height - sh) * yBias;
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawWrappedTitle(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  bottomY: number,
  maxWidth: number,
  fontSize: number,
  maxLines = 2
): void {
  ctx.font = `700 ${fontSize}px Cairo, Tajawal, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const testLine = current ? `${current} ${word}` : word;
    if (ctx.measureText(testLine).width <= maxWidth) {
      current = testLine;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  const clipped = lines.slice(0, maxLines);
  if (lines.length > maxLines) {
    let last = clipped[maxLines - 1];
    while (last.length > 3 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    clipped[maxLines - 1] = `${last}…`;
  }

  const lineHeight = Math.round(fontSize * 1.28);
  const startY = bottomY - (clipped.length - 1) * lineHeight;
  ctx.fillStyle = '#F5F5F5';
  clipped.forEach((line, idx) => {
    ctx.fillText(line, centerX, startY + idx * lineHeight);
  });
}

const OFFICIAL_LOGO_URL =
  './assets/aistudio/file_000000009c288246bfcd7daae0e8cb8e_372f86d9.png';

async function drawBrandHeader(
  ctx: CanvasRenderingContext2D,
  width: number,
  customLogoUrl?: string | null
): Promise<number> {
  const logoSrc = customLogoUrl || OFFICIAL_LOGO_URL;
  const logoImg = await loadImageSmart(logoSrc);
  if (logoImg) {
    const targetH = 108;
    const targetW = Math.min(320, (logoImg.width / logoImg.height) * targetH);
    ctx.drawImage(logoImg, (width - targetW) / 2, 48, targetW, targetH);
    return 172;
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 34px Cairo, sans-serif';
  ctx.fillStyle = '#F5F5F5';
  ctx.fillText('OtakuFlQma', width / 2, 76);

  // Subtle crimson + gold accent rule
  const ruleW = 140;
  const ruleY = 104;
  const grad = ctx.createLinearGradient(width / 2 - ruleW / 2, ruleY, width / 2 + ruleW / 2, ruleY);
  grad.addColorStop(0, '#D4AF65');
  grad.addColorStop(0.5, '#E60066');
  grad.addColorStop(1, '#D4AF65');
  ctx.fillStyle = grad;
  ctx.fillRect(width / 2 - ruleW / 2, ruleY, ruleW, 3);

  return 134;
}

export async function renderStoryWishlistCanvas(
  options: StoryRenderOptions
): Promise<{ blob: Blob; dataUrl: string }> {
  const WIDTH = 1080;
  const HEIGHT = 1920;

  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('تعذر تهيئة لوحة الرسم.');
  }

  // 1. Background Layer
  ctx.fillStyle = '#101318';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  if (options.backgroundTheme === 'obsidian') {
    const radTop = ctx.createRadialGradient(WIDTH * 0.8, 120, 40, WIDTH * 0.8, 120, 720);
    radTop.addColorStop(0, 'rgba(230, 0, 102, 0.22)');
    radTop.addColorStop(1, 'rgba(16, 19, 24, 0)');
    ctx.fillStyle = radTop;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const radBottom = ctx.createRadialGradient(WIDTH * 0.2, HEIGHT - 140, 40, WIDTH * 0.2, HEIGHT - 140, 680);
    radBottom.addColorStop(0, 'rgba(212, 175, 101, 0.16)');
    radBottom.addColorStop(1, 'rgba(16, 19, 24, 0)');
    ctx.fillStyle = radBottom;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  } else {
    const bgImg = await loadImage(STORY_BG_IMAGES[options.backgroundTheme]);
    if (bgImg) {
      drawImageCoverTop(ctx, bgImg, 0, 0, WIDTH, HEIGHT, 0.5);
      ctx.fillStyle = 'rgba(16, 19, 24, 0.35)';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }
  }

  // Subtle architectural outer hairline + gold corner ticks
  ctx.strokeStyle = 'rgba(212, 175, 101, 0.24)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 28, 28, WIDTH - 56, HEIGHT - 56, 28);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(212, 175, 101, 0.65)';
  ctx.lineWidth = 3;
  const cornerLen = 34;
  // Top-left & top-right subtle architectural accents
  ctx.beginPath();
  ctx.moveTo(46, 80);
  ctx.lineTo(46, 46);
  ctx.lineTo(80, 46);
  ctx.moveTo(WIDTH - 80, 46);
  ctx.lineTo(WIDTH - 46, 46);
  ctx.lineTo(WIDTH - 46, 80);
  ctx.moveTo(46, HEIGHT - 80);
  ctx.lineTo(46, HEIGHT - 46);
  ctx.lineTo(80, HEIGHT - 46);
  ctx.moveTo(WIDTH - 80, HEIGHT - 46);
  ctx.lineTo(WIDTH - 46, HEIGHT - 46);
  ctx.lineTo(WIDTH - 46, HEIGHT - 80);
  ctx.stroke();

  // 2. Top Editorial Header
  const headerBottomY = await drawBrandHeader(ctx, WIDTH, options.customLogoUrl);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 58px Cairo, sans-serif';
  ctx.fillStyle = '#F5F5F5';
  ctx.fillText('أنمياتي المنتظرة', WIDTH / 2, headerBottomY + 42);

  ctx.font = '600 28px Tajawal, sans-serif';
  ctx.fillStyle = '#D4AF65';
  ctx.fillText(`${options.seasonLabelAr}  ·  ${options.seasonLabelEn}`, WIDTH / 2, headerBottomY + 100);

  // 3. Poster Grid
  const topSafeArea = headerBottomY + 150;
  const bottomSafeArea = 250;
  const layout = computeStoryGridLayout({
    count: options.items.length,
    canvasWidth: WIDTH,
    canvasHeight: HEIGHT,
    topSafeArea,
    bottomSafeArea,
    horizontalPadding: 64,
    layoutMode: options.layoutMode,
  });

  const loadedPosters = await Promise.all(
    options.items.map((item) => loadImageSmart(item.coverImage))
  );

  options.items.forEach((item, index) => {
    const cell = layout.cells[index];
    if (!cell) return;
    const posterImg = loadedPosters[index];
    const { primary } = getDisplayTitle(item);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 12;
    drawRoundedRect(ctx, cell.x, cell.y, cell.width, cell.height, cell.radius);
    ctx.fillStyle = '#1E222B';
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRect(ctx, cell.x, cell.y, cell.width, cell.height, cell.radius);
    ctx.clip();

    // Card surface fallback
    ctx.fillStyle = '#1E222B';
    ctx.fillRect(cell.x, cell.y, cell.width, cell.height);

    if (posterImg) {
      drawImageCoverTop(ctx, posterImg, cell.x, cell.y, cell.width, cell.height, 0.16);
    } else {
      const mesh = ctx.createLinearGradient(cell.x, cell.y, cell.x + cell.width, cell.y + cell.height);
      mesh.addColorStop(0, '#1E222B');
      mesh.addColorStop(1, '#2D1724');
      ctx.fillStyle = mesh;
      ctx.fillRect(cell.x, cell.y, cell.width, cell.height);
    }

    if (options.showTitles) {
      const scrimH = Math.round(cell.height * 0.44);
      const scrimGrad = ctx.createLinearGradient(0, cell.y + cell.height - scrimH, 0, cell.y + cell.height);
      scrimGrad.addColorStop(0, 'rgba(16, 19, 24, 0)');
      scrimGrad.addColorStop(0.55, 'rgba(16, 19, 24, 0.78)');
      scrimGrad.addColorStop(1, 'rgba(16, 19, 24, 0.96)');
      ctx.fillStyle = scrimGrad;
      ctx.fillRect(cell.x, cell.y + cell.height - scrimH, cell.width, scrimH);

      drawWrappedTitle(
        ctx,
        primary,
        cell.x + cell.width / 2,
        cell.y + cell.height - (layout.compact ? 12 : 18),
        cell.width - 20,
        layout.titleFontSize,
        2
      );
    }
    ctx.restore();

    // Subtle crisp frame around each poster
    ctx.strokeStyle = 'rgba(245, 245, 245, 0.16)';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, cell.x, cell.y, cell.width, cell.height, cell.radius);
    ctx.stroke();
  });

  // 4. Footer Area
  const footerTop = HEIGHT - 205;
  ctx.strokeStyle = 'rgba(212, 175, 101, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(140, footerTop);
  ctx.lineTo(WIDTH - 140, footerTop);
  ctx.stroke();

  if (options.showCount) {
    ctx.font = '700 26px Cairo, sans-serif';
    ctx.fillStyle = '#E60066';
    ctx.textAlign = 'center';
    ctx.fillText(`عدد اختياراتي: ${options.items.length} أنمي`, WIDTH / 2, footerTop + 44);
  }

  ctx.font = '700 30px Cairo, sans-serif';
  ctx.fillStyle = '#F5F5F5';
  ctx.textAlign = 'center';
  ctx.fillText('إيه أكتر أنمي متحمس له؟', WIDTH / 2, footerTop + (options.showCount ? 92 : 66));

  const platformsText = (
    options.socialPlatforms && options.socialPlatforms.length > 0
      ? options.socialPlatforms
      : ['Facebook', 'Instagram', 'Threads']
  ).join('  •  ');
  const handleText = options.socialHandle || '@OtakuFlQma';

  ctx.font = '500 21px Tajawal, sans-serif';
  ctx.fillStyle = '#BEBBB5';
  ctx.fillText(platformsText, WIDTH / 2, footerTop + 134);

  ctx.font = '600 22px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#D4AF65';
  ctx.fillText(handleText, WIDTH / 2, footerTop + 170);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('فشل إنشاء ملف الصورة.'))),
      'image/png',
      1.0
    );
  });

  return {
    blob,
    dataUrl: canvas.toDataURL('image/png'),
  };
}

export async function renderCommunityRankingsCanvas(
  options: CommunityGraphicOptions
): Promise<{ blob: Blob; dataUrl: string }> {
  const WIDTH = 1080;
  const HEIGHT = options.format === 'story_1080x1920' ? 1920 : 1350;
  const isStory = options.format === 'story_1080x1920';

  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('تعذر تهيئة لوحة الرسم.');

  ctx.fillStyle = '#101318';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const rad = ctx.createRadialGradient(WIDTH * 0.5, 160, 40, WIDTH * 0.5, 160, 760);
  rad.addColorStop(0, 'rgba(230, 0, 102, 0.20)');
  rad.addColorStop(1, 'rgba(16, 19, 24, 0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.strokeStyle = 'rgba(212, 175, 101, 0.25)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 26, 26, WIDTH - 52, HEIGHT - 52, 24);
  ctx.stroke();

  const headerBottomY = await drawBrandHeader(ctx, WIDTH, options.customLogoUrl);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 46px Cairo, sans-serif';
  ctx.fillStyle = '#F5F5F5';
  ctx.fillText('اختيارات جمهور أوتاكو في القمة', WIDTH / 2, headerBottomY + 34);

  ctx.font = '600 24px Tajawal, sans-serif';
  ctx.fillStyle = '#D4AF65';
  ctx.fillText(
    `${options.seasonLabelAr} (${options.seasonLabelEn})  ·  ${options.stats.totalParticipants} مشارك`,
    WIDTH / 2,
    headerBottomY + 84
  );

  const topItems = options.stats.topPicks.slice(0, 10);
  const posters = await Promise.all(
    topItems.map((entry) => loadImageSmart(entry.anime?.coverImage ?? null))
  );

  const listTop = headerBottomY + (isStory ? 140 : 124);
  const listBottom = HEIGHT - (isStory ? 185 : 135);
  const availH = listBottom - listTop;
  const rowCount = Math.max(topItems.length, 1);
  const gap = isStory ? 16 : 11;
  const rowH = Math.min(isStory ? 132 : 94, (availH - gap * (rowCount - 1)) / rowCount);
  const startY = listTop + Math.max(0, (availH - (rowCount * rowH + (rowCount - 1) * gap)) / 2);

  topItems.forEach((entry, idx) => {
    const y = startY + idx * (rowH + gap);
    const x = 60;
    const w = WIDTH - 120;
    const isTop3 = idx < 3;

    ctx.save();
    drawRoundedRect(ctx, x, y, w, rowH, 14);
    ctx.fillStyle = isTop3 ? '#1E222B' : '#181B22';
    ctx.fill();
    ctx.strokeStyle =
      idx === 0
        ? 'rgba(212, 175, 101, 0.7)'
        : isTop3
          ? 'rgba(230, 0, 102, 0.45)'
          : 'rgba(245, 245, 245, 0.10)';
    ctx.lineWidth = idx === 0 ? 2 : 1;
    ctx.stroke();
    ctx.restore();

    // Rank on right (RTL)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${isStory ? 30 : 24}px "IBM Plex Mono", monospace`;
    ctx.fillStyle = idx === 0 ? '#D4AF65' : isTop3 ? '#FF1A75' : '#BEBBB5';
    ctx.fillText(`#${entry.rank}`, x + w - 42, y + rowH / 2);

    // Poster thumbnail
    const thumbH = rowH - 16;
    const thumbW = Math.round(thumbH * 0.72);
    const thumbX = x + w - 82 - thumbW;
    const thumbY = y + 8;

    ctx.save();
    drawRoundedRect(ctx, thumbX, thumbY, thumbW, thumbH, 8);
    ctx.clip();
    ctx.fillStyle = '#101318';
    ctx.fillRect(thumbX, thumbY, thumbW, thumbH);
    const img = posters[idx];
    if (img) {
      drawImageCoverTop(ctx, img, thumbX, thumbY, thumbW, thumbH, 0.16);
    }
    ctx.restore();

    // Title + percentage
    const textRightX = thumbX - 18;
    const maxTitleW = textRightX - (x + 190);
    const title = entry.anime?.title || `Anime #${entry.animeId}`;

    ctx.textAlign = 'right';
    ctx.font = `700 ${isStory ? 24 : 20}px Cairo, Tajawal, sans-serif`;
    ctx.fillStyle = '#F5F5F5';

    let clippedTitle = title;
    while (clippedTitle.length > 4 && ctx.measureText(clippedTitle).width > maxTitleW) {
      clippedTitle = clippedTitle.slice(0, -1);
    }
    if (clippedTitle !== title) clippedTitle = `${clippedTitle.trim()}…`;
    ctx.fillText(clippedTitle, textRightX, y + rowH * 0.38);

    const subText = entry.anime?.studios?.[0] || entry.anime?.format || 'أنمي الموسم';
    ctx.font = `500 ${isStory ? 18 : 15}px Tajawal, sans-serif`;
    ctx.fillStyle = '#BEBBB5';
    ctx.fillText(subText, textRightX, y + rowH * 0.7);

    // Count & percentage on left
    ctx.textAlign = 'left';
    ctx.font = `700 ${isStory ? 24 : 20}px "IBM Plex Mono", monospace`;
    ctx.fillStyle = '#F5F5F5';
    ctx.fillText(`${entry.percentage}%`, x + 22, y + rowH * 0.38);

    ctx.font = `500 ${isStory ? 17 : 14}px Tajawal, sans-serif`;
    ctx.fillStyle = '#BEBBB5';
    ctx.fillText(`${entry.count} اختيار`, x + 22, y + rowH * 0.7);
  });

  const footerY = HEIGHT - (isStory ? 115 : 78);
  const platformsStr = (
    options.socialPlatforms && options.socialPlatforms.length > 0
      ? options.socialPlatforms
      : ['Facebook', 'Instagram', 'Threads']
  ).join(' • ');
  const handleStr = options.socialHandle || '@OtakuFlQma';
  ctx.textAlign = 'center';
  ctx.font = '600 22px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#D4AF65';
  ctx.fillText(`${handleStr}  ·  ${platformsStr}`, WIDTH / 2, footerY);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('فشل إنشاء ملف الصورة.'))),
      'image/png',
      1.0
    );
  });

  return {
    blob,
    dataUrl: canvas.toDataURL('image/png'),
  };
}
