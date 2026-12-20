import type { AnimeItem, WeekdayKey } from '../types/anime';
import { getDisplayTitle } from './animeFilter';
import {
  canvasToPngResult,
  createStudioCanvas,
  drawImageCoverTop,
  drawRoundedRect,
  drawStudioBrandHeader,
  drawStudioFooter,
  ensureStudioFontsLoaded,
  fillTextCenteredExact,
  fillTextRightExact,
  getBodyFontForPreset,
  getDisplayFontForPreset,
  hexToRgba,
  isolateLtr,
  loadImageSmart,
  paintStudioBackground,
  STUDIO_MONO_FONT_FAMILY,
  truncateTextToWidth,
  wrapTextLines,
} from './canvasHelpers';
import {
  getAnimeAirLabel,
  getAnimeMetaSummary,
  getAnimeScoreLabel,
  resolveStudioStyle,
  STUDIO_THEME_PALETTES,
  type AnimeCarouselTopConfig,
  type AnimeListPostConfig,
  type AnimePostRenderConfig,
  type AnimeSpotlightPostConfig,
  type AnimeTierListPostConfig,
  type AnimeVersusPostConfig,
  type AnimeWeeklyOverviewConfig,
  type CarouselSlideResult,
  type RenderedImageResult,
} from './socialStudioTypes';
import { WEEKDAY_LABELS_AR } from './season';

const ORDERED_WEEKDAYS: WeekdayKey[] = [
  'saturday',
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
];

function drawBadgeBox(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  centerY: number,
  options: {
    bg: string;
    border: string;
    textColor: string;
    fontSize?: number;
    padX?: number;
    height?: number;
    maxWidth?: number;
    fontFamily?: string;
  }
): void {
  const fontSize = options.fontSize ?? 22;
  const padX = options.padX ?? 26;
  const h = options.height ?? 46;
  const ff = options.fontFamily || getDisplayFontForPreset('changa');
  ctx.font = `800 ${fontSize}px ${ff}`;
  const textW = Math.min(options.maxWidth ?? 640, ctx.measureText(text).width + padX * 2);
  const x = centerX - textW / 2;
  const y = centerY - h / 2;

  ctx.save();
  drawRoundedRect(ctx, x, y, textW, h, 14);
  ctx.fillStyle = options.bg;
  ctx.fill();
  ctx.strokeStyle = options.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = options.textColor;
  ctx.textBaseline = 'middle';
  fillTextCenteredExact(ctx, text, centerX, centerY + 1, textW - 20);
}

async function renderSpotlightPost(config: AnimeSpotlightPostConfig): Promise<RenderedImageResult> {
  const { canvas, ctx, width, height } = createStudioCanvas(config.aspect);
  const isStory = config.aspect === 'story_9x16';
  const isSquare = config.aspect === 'square_1x1';

  const resolvedStyle = await paintStudioBackground(ctx, width, height, config.theme, {
    useTextureImage: true,
    style: config.style,
  });
  const palette = STUDIO_THEME_PALETTES[resolvedStyle.theme] ?? STUDIO_THEME_PALETTES.crimson;
  const displayFont = getDisplayFontForPreset(resolvedStyle.fontPreset);
  const bodyFont = getBodyFontForPreset(resolvedStyle.fontPreset);
  const accentHex = resolvedStyle.accentHex || palette.accentHex;
  const cardRadius = resolvedStyle.cardRadius;

  const [posterImg, bannerImg] = await Promise.all([
    loadImageSmart(config.anime.coverImage),
    config.anime.bannerImage ? loadImageSmart(config.anime.bannerImage) : Promise.resolve(null),
  ]);

  const ambient = bannerImg || posterImg;
  if (ambient && !resolvedStyle.customBgImageUrl) {
    ctx.save();
    ctx.globalAlpha = 0.14;
    drawImageCoverTop(ctx, ambient, 28, 28, width - 56, height - 56, 0.35);
    ctx.restore();
    const veil = ctx.createLinearGradient(0, 0, 0, height);
    veil.addColorStop(0, 'rgba(16, 19, 24, 0.88)');
    veil.addColorStop(0.5, 'rgba(16, 19, 24, 0.72)');
    veil.addColorStop(1, 'rgba(16, 19, 24, 0.94)');
    ctx.fillStyle = veil;
    ctx.fillRect(28, 28, width - 56, height - 56);
  }

  const headerBottomY = await drawStudioBrandHeader(
    ctx,
    width,
    config.brand.customLogoUrl,
    isSquare,
    resolvedStyle
  );

  const kickerY = headerBottomY + (isStory ? 28 : 20);
  drawBadgeBox(ctx, config.kickerBadge || 'عمل يستحق المتابعة', width / 2, kickerY, {
    bg: hexToRgba(accentHex, 0.2),
    border: hexToRgba(accentHex, 0.72),
    textColor: palette.badgeTextHex || '#FFFFFF',
    fontSize: isSquare ? 20 : 22,
    height: isSquare ? 42 : 46,
    fontFamily: displayFont,
  });

  const { primary } = getDisplayTitle(config.anime);
  const titleText = (config.headlineOverride || '').trim() || primary;
  const englishSub =
    config.anime.title.english && config.anime.title.english !== titleText
      ? config.anime.title.english
      : config.anime.title.romaji !== titleText
        ? config.anime.title.romaji
        : '';
  const scoreLabel = config.showScore ? getAnimeScoreLabel(config.anime) : null;
  const metaSummary = getAnimeMetaSummary(config.anime);
  const airLabel = config.showAirDate ? getAnimeAirLabel(config.anime) : null;
  const rawSynopsis = (config.synopsisOverride ?? config.anime.arabicSynopsis ?? '').trim();

  if (isStory) {
    const posterW = 510;
    const posterH = 720;
    const posterX = (width - posterW) / 2;
    const posterY = kickerY + 46;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 36;
    ctx.shadowOffsetY = 16;
    drawRoundedRect(ctx, posterX, posterY, posterW, posterH, cardRadius + 6);
    ctx.fillStyle = '#1E222B';
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRect(ctx, posterX, posterY, posterW, posterH, cardRadius + 6);
    ctx.clip();
    if (posterImg) {
      drawImageCoverTop(ctx, posterImg, posterX, posterY, posterW, posterH, 0.16);
    } else {
      ctx.fillStyle = '#1E222B';
      ctx.fillRect(posterX, posterY, posterW, posterH);
    }
    ctx.restore();

    ctx.strokeStyle = hexToRgba(palette.secondaryHex, 0.62);
    ctx.lineWidth = 2.5;
    drawRoundedRect(ctx, posterX, posterY, posterW, posterH, cardRadius + 6);
    ctx.stroke();

    if (scoreLabel) {
      drawBadgeBox(ctx, `★ ${isolateLtr(scoreLabel)}`, posterX + 94, posterY + 40, {
        bg: 'rgba(16, 19, 24, 0.92)',
        border: 'rgba(212, 175, 55, 0.78)',
        textColor: '#F2D27A',
        fontSize: 22,
        padX: 18,
        height: 44,
        fontFamily: displayFont,
      });
    }

    let cursorY = posterY + posterH + 54;
    ctx.font = `800 48px ${displayFont}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textBaseline = 'middle';
    const titleLines = wrapTextLines(ctx, titleText, width - 130, 2);
    for (const line of titleLines) {
      fillTextCenteredExact(ctx, line, width / 2, cursorY, width - 130);
      cursorY += 58;
    }

    if (englishSub) {
      ctx.font = `600 22px ${STUDIO_MONO_FONT_FAMILY}`;
      ctx.fillStyle = '#F2D27A';
      fillTextCenteredExact(
        ctx,
        isolateLtr(truncateTextToWidth(ctx, englishSub, width - 140)),
        width / 2,
        cursorY - 6,
        width - 140
      );
      cursorY += 38;
    }

    ctx.font = `600 24px ${bodyFont}`;
    ctx.fillStyle = '#D4D2CD';
    fillTextCenteredExact(
      ctx,
      truncateTextToWidth(ctx, `${metaSummary}${airLabel ? `  ·  ${airLabel}` : ''}`, width - 120),
      width / 2,
      cursorY + 8,
      width - 120
    );
    cursorY += 54;

    if (config.showSynopsis && rawSynopsis) {
      const boxX = 72;
      const boxW = width - 144;
      const boxH = Math.min(270, height - 240 - cursorY);
      if (boxH >= 130) {
        ctx.save();
        drawRoundedRect(ctx, boxX, cursorY, boxW, boxH, cardRadius);
        ctx.fillStyle = palette.cardBg;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();

        ctx.font = `500 24px ${bodyFont}`;
        ctx.fillStyle = '#E5E7EB';
        const synLines = wrapTextLines(ctx, rawSynopsis, boxW - 56, 4);
        let sy = cursorY + 46;
        for (const sl of synLines) {
          fillTextRightExact(ctx, sl, boxX + boxW - 28, sy, boxW - 56);
          sy += 40;
        }
        cursorY += boxH + 28;
      }
    }

    if (config.ctaText.trim()) {
      ctx.font = `700 25px ${displayFont}`;
      ctx.fillStyle = palette.badgeTextHex || '#FF8AB5';
      fillTextCenteredExact(
        ctx,
        truncateTextToWidth(ctx, config.ctaText, width - 120),
        width / 2,
        Math.min(height - 154, cursorY + 26),
        width - 120
      );
    }
  } else {
    const padX = 64;
    const contentTop = kickerY + (isSquare ? 42 : 52);
    const posterW = isSquare ? 360 : 410;
    const posterH = isSquare ? 515 : 595;
    const posterX = width - padX - posterW;
    const posterY = contentTop;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 14;
    drawRoundedRect(ctx, posterX, posterY, posterW, posterH, cardRadius + 4);
    ctx.fillStyle = '#1E222B';
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRect(ctx, posterX, posterY, posterW, posterH, cardRadius + 4);
    ctx.clip();
    if (posterImg) {
      drawImageCoverTop(ctx, posterImg, posterX, posterY, posterW, posterH, 0.16);
    } else {
      ctx.fillStyle = '#1E222B';
      ctx.fillRect(posterX, posterY, posterW, posterH);
    }
    ctx.restore();

    ctx.strokeStyle = hexToRgba(palette.secondaryHex, 0.56);
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, posterX, posterY, posterW, posterH, cardRadius + 4);
    ctx.stroke();

    if (scoreLabel) {
      drawBadgeBox(ctx, `★ ${isolateLtr(scoreLabel)}`, posterX + 82, posterY + 34, {
        bg: 'rgba(16, 19, 24, 0.92)',
        border: 'rgba(212, 175, 55, 0.8)',
        textColor: '#F2D27A',
        fontSize: 20,
        padX: 16,
        height: 40,
        fontFamily: displayFont,
      });
    }

    const textColRight = posterX - 36;
    const textColW = textColRight - padX;
    let ty = posterY + 34;

    ctx.font = `700 20px ${displayFont}`;
    ctx.fillStyle = '#F2D27A';
    ctx.textBaseline = 'middle';
    fillTextRightExact(ctx, config.seasonLabelAr, textColRight, ty, textColW);
    ty += 42;

    ctx.font = `800 ${isSquare ? 38 : 44}px ${displayFont}`;
    ctx.fillStyle = '#FFFFFF';
    const titleLines = wrapTextLines(ctx, titleText, textColW, 3);
    for (const line of titleLines) {
      fillTextRightExact(ctx, line, textColRight, ty, textColW);
      ty += isSquare ? 48 : 54;
    }

    if (englishSub) {
      ctx.font = `600 19px ${STUDIO_MONO_FONT_FAMILY}`;
      ctx.fillStyle = '#9297A2';
      fillTextRightExact(
        ctx,
        isolateLtr(truncateTextToWidth(ctx, englishSub, textColW)),
        textColRight,
        ty,
        textColW
      );
      ty += 34;
    }

    const infoBoxY = ty + 8;
    const infoBoxH = airLabel ? 104 : 62;
    ctx.save();
    drawRoundedRect(ctx, padX, infoBoxY, textColW, infoBoxH, Math.max(10, cardRadius - 2));
    ctx.fillStyle = palette.cardBg;
    ctx.fill();
    ctx.strokeStyle = palette.borderTint;
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.restore();

    ctx.font = `700 21px ${bodyFont}`;
    ctx.fillStyle = '#FFFFFF';
    fillTextRightExact(
      ctx,
      truncateTextToWidth(ctx, metaSummary, textColW - 32),
      textColRight - 16,
      infoBoxY + 30,
      textColW - 32
    );

    if (airLabel) {
      ctx.font = `600 20px ${bodyFont}`;
      ctx.fillStyle = palette.badgeTextHex || '#FF8AB5';
      fillTextRightExact(
        ctx,
        truncateTextToWidth(ctx, `موعد العرض: ${airLabel}`, textColW - 32),
        textColRight - 16,
        infoBoxY + 72,
        textColW - 32
      );
    }

    ty = infoBoxY + infoBoxH + 34;

    if (config.showSynopsis && rawSynopsis) {
      const maxSynLines = isSquare ? 4 : 6;
      ctx.font = `500 ${isSquare ? 21 : 23}px ${bodyFont}`;
      ctx.fillStyle = '#D4D2CD';
      const synLines = wrapTextLines(ctx, rawSynopsis, textColW, maxSynLines);
      for (const sl of synLines) {
        if (ty > posterY + posterH - 10) break;
        fillTextRightExact(ctx, sl, textColRight, ty, textColW);
        ty += isSquare ? 34 : 38;
      }
    }

    const ctaY = posterY + posterH + (isSquare ? 72 : 126);
    if (config.ctaText.trim() && ctaY < height - 138) {
      ctx.save();
      drawRoundedRect(ctx, padX, ctaY - 34, width - padX * 2, 68, cardRadius);
      ctx.fillStyle = hexToRgba(accentHex, 0.16);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(accentHex, 0.45);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      ctx.font = `700 24px ${displayFont}`;
      ctx.fillStyle = '#FFFFFF';
      fillTextCenteredExact(
        ctx,
        truncateTextToWidth(ctx, config.ctaText, width - padX * 2 - 40),
        width / 2,
        ctaY,
        width - padX * 2 - 40
      );
    }
  }

  drawStudioFooter(ctx, width, height, {
    handle: config.brand.socialHandle,
    platforms: config.brand.socialPlatforms,
    style: resolvedStyle,
  });

  return canvasToPngResult(canvas);
}

async function renderAnimeListPost(config: AnimeListPostConfig): Promise<RenderedImageResult> {
  const { canvas, ctx, width, height } = createStudioCanvas(config.aspect);
  const isStory = config.aspect === 'story_9x16';
  const isSquare = config.aspect === 'square_1x1';

  const resolvedStyle = await paintStudioBackground(ctx, width, height, config.theme, {
    useTextureImage: true,
    style: config.style,
  });
  const palette = STUDIO_THEME_PALETTES[resolvedStyle.theme] ?? STUDIO_THEME_PALETTES.crimson;
  const displayFont = getDisplayFontForPreset(resolvedStyle.fontPreset);
  const bodyFont = getBodyFontForPreset(resolvedStyle.fontPreset);
  const accentHex = resolvedStyle.accentHex || palette.accentHex;
  const cardRadius = resolvedStyle.cardRadius;

  const headerBottomY = await drawStudioBrandHeader(
    ctx,
    width,
    config.brand.customLogoUrl,
    isSquare,
    resolvedStyle
  );

  ctx.textBaseline = 'middle';
  ctx.font = `800 ${isStory ? 50 : isSquare ? 40 : 44}px ${displayFont}`;
  ctx.fillStyle = '#FFFFFF';
  fillTextCenteredExact(
    ctx,
    truncateTextToWidth(ctx, config.title || 'أبرز أنميات الموسم', width - 120),
    width / 2,
    headerBottomY + (isSquare ? 26 : 34),
    width - 120
  );

  ctx.font = `600 ${isSquare ? 21 : 24}px ${bodyFont}`;
  ctx.fillStyle = '#F2D27A';
  fillTextCenteredExact(
    ctx,
    truncateTextToWidth(
      ctx,
      config.subtitle || `${config.seasonLabelAr} · ${isolateLtr(config.seasonLabelEn)}`,
      width - 120
    ),
    width / 2,
    headerBottomY + (isSquare ? 68 : 80),
    width - 120
  );

  const items = config.items.slice(0, config.kind === 'ranked_list' ? 10 : 12);
  const loadedPosters = await Promise.all(items.map((item) => loadImageSmart(item.coverImage)));

  const topArea = headerBottomY + (isSquare ? 106 : 124);
  const bottomArea = resolvedStyle.showFooter ? height - 134 : height - 60;
  const padX = 56;
  const availW = width - padX * 2;
  const availH = Math.max(200, bottomArea - topArea);

  if (config.kind === 'ranked_list') {
    const count = Math.max(1, items.length);
    const cols = count >= 6 && !isStory ? 2 : 1;
    const rows = Math.ceil(count / cols);
    const gapX = 22;
    const gapY = rows >= 6 ? 14 : 18;
    const rowW = (availW - gapX * (cols - 1)) / cols;
    const rowH = Math.min(isStory ? 175 : 155, (availH - gapY * (rows - 1)) / rows);
    const totalGridH = rows * rowH + (rows - 1) * gapY;
    const startY = topArea + Math.max(0, (availH - totalGridH) / 2);

    items.forEach((item, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      const rx = cols === 2 ? width - padX - (col + 1) * rowW - col * gapX : padX;
      const ry = startY + row * (rowH + gapY);

      ctx.save();
      drawRoundedRect(ctx, rx, ry, rowW, rowH, Math.max(10, cardRadius - 2));
      ctx.fillStyle = index === 0 ? hexToRgba(accentHex, 0.2) : palette.cardBg;
      ctx.fill();
      ctx.strokeStyle =
        index === 0 ? hexToRgba(accentHex, 0.72) : 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = index === 0 ? 2 : 1.2;
      ctx.stroke();
      ctx.restore();

      const thumbH = rowH - 18;
      const thumbW = Math.round(thumbH * 0.72);
      const thumbX = rx + rowW - thumbW - 10;
      const thumbY = ry + 9;

      ctx.save();
      drawRoundedRect(ctx, thumbX, thumbY, thumbW, thumbH, 10);
      ctx.clip();
      const img = loadedPosters[index];
      if (img) {
        drawImageCoverTop(ctx, img, thumbX, thumbY, thumbW, thumbH, 0.16);
      } else {
        ctx.fillStyle = '#252A35';
        ctx.fillRect(thumbX, thumbY, thumbW, thumbH);
      }
      ctx.restore();

      const rankSize = rowH >= 120 ? 44 : 36;
      const rankX = rx + 16;
      const rankY = ry + (rowH - rankSize) / 2;
      if (config.showNumbers) {
        ctx.save();
        drawRoundedRect(ctx, rankX, rankY, rankSize, rankSize, 12);
        ctx.fillStyle = index < 3 ? accentHex : 'rgba(255, 255, 255, 0.08)';
        ctx.fill();
        ctx.restore();

        ctx.font = `800 ${rowH >= 120 ? 22 : 18}px ${STUDIO_MONO_FONT_FAMILY}`;
        ctx.fillStyle = '#FFFFFF';
        fillTextCenteredExact(ctx, String(index + 1), rankX + rankSize / 2, rankY + rankSize / 2 + 1);
      }

      const textRight = thumbX - 16;
      const textLeft = config.showNumbers ? rankX + rankSize + 14 : rx + 18;
      const textMaxW = Math.max(80, textRight - textLeft);
      const { primary } = getDisplayTitle(item);
      const score = config.showScore ? getAnimeScoreLabel(item) : null;
      const meta = config.showStudioOrDate ? getAnimeMetaSummary(item) : '';

      ctx.font = `700 ${cols === 2 ? 22 : 26}px ${displayFont}`;
      ctx.fillStyle = '#FFFFFF';
      fillTextRightExact(
        ctx,
        truncateTextToWidth(ctx, primary, textMaxW),
        textRight,
        ry + rowH * (meta || score ? 0.36 : 0.5),
        textMaxW
      );

      if (meta || score) {
        const subLine = [score ? `★ ${isolateLtr(score)}` : null, meta]
          .filter(Boolean)
          .join('  ·  ');
        ctx.font = `500 ${cols === 2 ? 17 : 20}px ${bodyFont}`;
        ctx.fillStyle = '#F2D27A';
        fillTextRightExact(
          ctx,
          truncateTextToWidth(ctx, subLine, textMaxW),
          textRight,
          ry + rowH * 0.68,
          textMaxW
        );
      }
    });
  } else {
    const count = Math.max(1, items.length);
    let cols = 3;
    if (count === 1) cols = 1;
    else if (count <= 4) cols = 2;
    else if (count <= 9) cols = 3;
    else cols = 4;

    const rows = Math.ceil(count / cols);
    const gap = cols >= 4 ? 14 : 20;
    const maxW = (availW - gap * (cols - 1)) / cols;
    const maxH = (availH - gap * (rows - 1)) / rows;
    const ratio = 0.72;
    let cellW = maxW;
    let cellH = cellW / ratio;
    if (cellH > maxH) {
      cellH = maxH;
      cellW = cellH * ratio;
    }

    const totalW = cols * cellW + (cols - 1) * gap;
    const totalH = rows * cellH + (rows - 1) * gap;
    const startX = (width - totalW) / 2;
    const startY = topArea + Math.max(0, (availH - totalH) / 2);

    items.forEach((item, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      const x = startX + col * (cellW + gap);
      const y = startY + row * (cellH + gap);

      ctx.save();
      drawRoundedRect(ctx, x, y, cellW, cellH, Math.max(10, cardRadius - 2));
      ctx.clip();
      const img = loadedPosters[index];
      if (img) {
        drawImageCoverTop(ctx, img, x, y, cellW, cellH, 0.16);
      } else {
        ctx.fillStyle = '#1E222B';
        ctx.fillRect(x, y, cellW, cellH);
      }

      const scrimH = Math.round(cellH * 0.46);
      const grad = ctx.createLinearGradient(0, y + cellH - scrimH, 0, y + cellH);
      grad.addColorStop(0, 'rgba(16, 19, 24, 0)');
      grad.addColorStop(0.55, 'rgba(16, 19, 24, 0.82)');
      grad.addColorStop(1, 'rgba(16, 19, 24, 0.96)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y + cellH - scrimH, cellW, scrimH);

      const { primary } = getDisplayTitle(item);
      ctx.font = `700 ${cols >= 4 ? 17 : cols === 3 ? 20 : 24}px ${displayFont}`;
      ctx.fillStyle = '#FFFFFF';
      const titleLines = wrapTextLines(ctx, primary, cellW - 20, 2);
      const lineStep = cols >= 4 ? 22 : 26;
      const baseLineY = y + cellH - (titleLines.length === 2 ? 38 : 22);
      titleLines.forEach((tl, lIdx) => {
        fillTextCenteredExact(ctx, tl, x + cellW / 2, baseLineY + lIdx * lineStep, cellW - 18);
      });
      ctx.restore();

      ctx.strokeStyle = hexToRgba(accentHex, 0.44);
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, x, y, cellW, cellH, Math.max(10, cardRadius - 2));
      ctx.stroke();

      if (config.showNumbers) {
        ctx.save();
        drawRoundedRect(ctx, x + 10, y + 10, 36, 36, 10);
        ctx.fillStyle = accentHex;
        ctx.fill();
        ctx.restore();
        ctx.font = `800 18px ${STUDIO_MONO_FONT_FAMILY}`;
        ctx.fillStyle = '#FFFFFF';
        fillTextCenteredExact(ctx, String(index + 1), x + 28, y + 29);
      }
    });
  }

  drawStudioFooter(ctx, width, height, {
    handle: config.brand.socialHandle,
    platforms: config.brand.socialPlatforms,
    style: resolvedStyle,
  });

  return canvasToPngResult(canvas);
}

async function renderVersusPost(config: AnimeVersusPostConfig): Promise<RenderedImageResult> {
  const { canvas, ctx, width, height } = createStudioCanvas(config.aspect);
  const isStory = config.aspect === 'story_9x16';
  const isSquare = config.aspect === 'square_1x1';

  const resolvedStyle = await paintStudioBackground(ctx, width, height, config.theme, {
    useTextureImage: true,
    style: config.style,
  });
  const palette = STUDIO_THEME_PALETTES[resolvedStyle.theme] ?? STUDIO_THEME_PALETTES.crimson;
  const displayFont = getDisplayFontForPreset(resolvedStyle.fontPreset);
  const bodyFont = getBodyFontForPreset(resolvedStyle.fontPreset);
  const accentHex = resolvedStyle.accentHex || palette.accentHex;
  const cardRadius = resolvedStyle.cardRadius + 4;

  const headerBottomY = await drawStudioBrandHeader(
    ctx,
    width,
    config.brand.customLogoUrl,
    isSquare,
    resolvedStyle
  );

  const [imgA, imgB] = await Promise.all([
    loadImageSmart(config.animeA.coverImage),
    loadImageSmart(config.animeB.coverImage),
  ]);

  const badgeY = headerBottomY + (isSquare ? 20 : 28);
  drawBadgeBox(ctx, config.headerBadge || 'مواجهة الموسم', width / 2, badgeY, {
    bg: hexToRgba(palette.secondaryHex, 0.16),
    border: hexToRgba(palette.secondaryHex, 0.65),
    textColor: '#F2D27A',
    fontSize: 22,
    height: 44,
    fontFamily: displayFont,
  });

  ctx.textBaseline = 'middle';
  ctx.font = `800 ${isStory ? 44 : isSquare ? 34 : 38}px ${displayFont}`;
  ctx.fillStyle = '#FFFFFF';
  fillTextCenteredExact(
    ctx,
    truncateTextToWidth(ctx, config.promptQuestion || 'أيهما تختار؟', width - 110),
    width / 2,
    badgeY + (isSquare ? 56 : 64),
    width - 110
  );

  const paintFighterCard = (
    item: AnimeItem,
    img: HTMLImageElement | null,
    x: number,
    y: number,
    w: number,
    h: number,
    accent: string,
    tagLabel: string
  ) => {
    ctx.save();
    drawRoundedRect(ctx, x, y, w, h, cardRadius);
    ctx.clip();
    if (img) {
      drawImageCoverTop(ctx, img, x, y, w, h, 0.16);
    } else {
      ctx.fillStyle = '#1E222B';
      ctx.fillRect(x, y, w, h);
    }

    const scrimH = Math.round(h * 0.48);
    const scrim = ctx.createLinearGradient(0, y + h - scrimH, 0, y + h);
    scrim.addColorStop(0, 'rgba(16, 19, 24, 0)');
    scrim.addColorStop(0.5, 'rgba(16, 19, 24, 0.85)');
    scrim.addColorStop(1, 'rgba(16, 19, 24, 0.98)');
    ctx.fillStyle = scrim;
    ctx.fillRect(x, y + h - scrimH, w, scrimH);
    ctx.restore();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, x, y, w, h, cardRadius);
    ctx.stroke();

    drawBadgeBox(ctx, tagLabel, x + w - 58, y + 36, {
      bg: accent,
      border: '#FFFFFF',
      textColor: '#FFFFFF',
      fontSize: 22,
      padX: 16,
      height: 40,
      maxWidth: 110,
      fontFamily: displayFont,
    });

    const { primary } = getDisplayTitle(item);
    ctx.font = `800 ${isSquare ? 26 : 30}px ${displayFont}`;
    ctx.fillStyle = '#FFFFFF';
    const titleLines = wrapTextLines(ctx, primary, w - 36, 2);
    const baseY = y + h - (config.showSpecs ? 76 : 42) - (titleLines.length - 1) * 34;
    titleLines.forEach((line, idx) => {
      fillTextCenteredExact(ctx, line, x + w / 2, baseY + idx * 34, w - 32);
    });

    if (config.showSpecs) {
      const score = getAnimeScoreLabel(item);
      const specText = [score ? `★ ${isolateLtr(score)}` : null, getAnimeMetaSummary(item)]
        .filter(Boolean)
        .join('  ·  ');
      ctx.font = `600 18px ${bodyFont}`;
      ctx.fillStyle = '#F2D27A';
      fillTextCenteredExact(
        ctx,
        truncateTextToWidth(ctx, specText, w - 32),
        x + w / 2,
        y + h - 30,
        w - 32
      );
    }
  };

  const contentTop = badgeY + (isSquare ? 104 : 118);
  const contentBottom = resolvedStyle.showFooter ? height - 146 : height - 70;

  if (isStory) {
    const cardW = width - 160;
    const cardH = Math.floor((contentBottom - contentTop - 44) / 2);
    const cardX = 80;
    paintFighterCard(config.animeA, imgA, cardX, contentTop, cardW, cardH, accentHex, config.labelA || 'A');
    paintFighterCard(
      config.animeB,
      imgB,
      cardX,
      contentTop + cardH + 44,
      cardW,
      cardH,
      palette.secondaryHex,
      config.labelB || 'B'
    );
  } else {
    const padX = 56;
    const gap = 28;
    const cardW = (width - padX * 2 - gap) / 2;
    const cardH = Math.min(isSquare ? 620 : 810, contentBottom - contentTop);
    const cardY = contentTop + Math.max(0, (contentBottom - contentTop - cardH) / 2);
    paintFighterCard(
      config.animeA,
      imgA,
      width - padX - cardW,
      cardY,
      cardW,
      cardH,
      accentHex,
      config.labelA || 'A'
    );
    paintFighterCard(
      config.animeB,
      imgB,
      padX,
      cardY,
      cardW,
      cardH,
      palette.secondaryHex,
      config.labelB || 'B'
    );
  }

  const vsY = (contentTop + contentBottom) / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.arc(width / 2, vsY, 46, 0, Math.PI * 2);
  ctx.fillStyle = '#101318';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#F2D27A';
  ctx.stroke();
  ctx.restore();

  ctx.font = `900 34px ${STUDIO_MONO_FONT_FAMILY}`;
  ctx.fillStyle = accentHex;
  fillTextCenteredExact(ctx, 'VS', width / 2, vsY + 2);

  drawStudioFooter(ctx, width, height, {
    handle: config.brand.socialHandle,
    platforms: config.brand.socialPlatforms,
    style: resolvedStyle,
  });

  return canvasToPngResult(canvas);
}

async function renderTierListPost(config: AnimeTierListPostConfig): Promise<RenderedImageResult> {
  const { canvas, ctx, width, height } = createStudioCanvas(config.aspect);
  const isStory = config.aspect === 'story_9x16';
  const isSquare = config.aspect === 'square_1x1';

  const resolvedStyle = await paintStudioBackground(ctx, width, height, config.theme, {
    useTextureImage: true,
    style: config.style,
  });
  const palette = STUDIO_THEME_PALETTES[resolvedStyle.theme] ?? STUDIO_THEME_PALETTES.crimson;
  const displayFont = getDisplayFontForPreset(resolvedStyle.fontPreset);
  const bodyFont = getBodyFontForPreset(resolvedStyle.fontPreset);
  const cardRadius = Math.max(10, resolvedStyle.cardRadius);

  const headerBottomY = await drawStudioBrandHeader(
    ctx,
    width,
    config.brand.customLogoUrl,
    isSquare,
    resolvedStyle
  );

  ctx.textBaseline = 'middle';
  ctx.font = `800 ${isStory ? 48 : isSquare ? 36 : 42}px ${displayFont}`;
  ctx.fillStyle = '#FFFFFF';
  fillTextCenteredExact(
    ctx,
    truncateTextToWidth(ctx, config.title || 'تقييم أنميات الموسم (Tier List)', width - 110),
    width / 2,
    headerBottomY + (isSquare ? 22 : 28),
    width - 110
  );

  ctx.font = `600 ${isSquare ? 19 : 22}px ${bodyFont}`;
  ctx.fillStyle = '#F2D27A';
  fillTextCenteredExact(
    ctx,
    truncateTextToWidth(
      ctx,
      config.subtitle || `${config.seasonLabelAr} · ما رأيك في هذا الترتيب؟`,
      width - 110
    ),
    width / 2,
    headerBottomY + (isSquare ? 58 : 68),
    width - 110
  );

  const rows = config.tiers.slice(0, 5);
  const allItems = rows.flatMap((r) => r.items);
  const loadedImgs = await Promise.all(allItems.map((it) => loadImageSmart(it.coverImage)));
  const imgById = new Map<number, HTMLImageElement | null>();
  allItems.forEach((it, idx) => imgById.set(it.id, loadedImgs[idx]));

  const topY = headerBottomY + (isSquare ? 92 : 108);
  const bottomY = resolvedStyle.showFooter ? height - 130 : height - 54;
  const padX = 52;
  const availW = width - padX * 2;
  const availH = Math.max(300, bottomY - topY);
  const gapY = rows.length >= 5 ? 12 : 16;
  const rowH = (availH - gapY * Math.max(0, rows.length - 1)) / Math.max(1, rows.length);

  rows.forEach((tier, rIdx) => {
    const ry = topY + rIdx * (rowH + gapY);

    ctx.save();
    drawRoundedRect(ctx, padX, ry, availW, rowH, cardRadius);
    ctx.fillStyle = palette.cardBg;
    ctx.fill();
    ctx.strokeStyle = hexToRgba(tier.colorHex, 0.5);
    ctx.lineWidth = 1.75;
    ctx.stroke();
    ctx.restore();

    // Rank Block on RTL right side
    const rankW = isSquare ? 112 : 128;
    const rankX = padX + availW - rankW;
    ctx.save();
    drawRoundedRect(ctx, rankX, ry, rankW, rowH, cardRadius);
    ctx.fillStyle = tier.colorHex;
    ctx.fill();
    ctx.restore();

    ctx.font = `900 ${rowH >= 170 ? 52 : 42}px ${STUDIO_MONO_FONT_FAMILY}`;
    ctx.fillStyle = '#FFFFFF';
    fillTextCenteredExact(ctx, tier.rank, rankX + rankW / 2, ry + rowH * 0.42);

    ctx.font = `700 ${rowH >= 170 ? 20 : 17}px ${displayFont}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    fillTextCenteredExact(
      ctx,
      truncateTextToWidth(ctx, tier.label, rankW - 16),
      rankX + rankW / 2,
      ry + rowH * 0.72,
      rankW - 14
    );

    // Items area on left of Rank Block
    const itemsAreaX = padX + 14;
    const itemsAreaW = rankX - itemsAreaX - 14;
    const tierItems = tier.items.slice(0, 7);

    if (tierItems.length === 0) {
      ctx.font = `500 18px ${bodyFont}`;
      ctx.fillStyle = '#9297A2';
      fillTextCenteredExact(
        ctx,
        'لا توجد أعمال في هذه المرتبة',
        itemsAreaX + itemsAreaW / 2,
        ry + rowH / 2
      );
      return;
    }

    const slotGap = 10;
    const itemH = rowH - 22;
    const maxCardW = (itemsAreaW - slotGap * Math.max(0, tierItems.length - 1)) / tierItems.length;
    const itemW = Math.min(maxCardW, Math.round(itemH * 0.72));
    const totalUsedW = tierItems.length * itemW + (tierItems.length - 1) * slotGap;
    // Start aligned right next to rank block (RTL flow)
    const startRightX = itemsAreaX + itemsAreaW;

    tierItems.forEach((anime, aIdx) => {
      const cx = startRightX - (aIdx + 1) * itemW - aIdx * slotGap;
      const cy = ry + (rowH - itemH) / 2;
      const safeCx = totalUsedW > itemsAreaW ? itemsAreaX + itemsAreaW - (aIdx + 1) * itemW - aIdx * slotGap : cx;

      ctx.save();
      drawRoundedRect(ctx, safeCx, cy, itemW, itemH, 10);
      ctx.clip();
      const img = imgById.get(anime.id);
      if (img) {
        drawImageCoverTop(ctx, img, safeCx, cy, itemW, itemH, 0.16);
      } else {
        ctx.fillStyle = '#242935';
        ctx.fillRect(safeCx, cy, itemW, itemH);
      }

      if (config.showTitles) {
        const scrimH = Math.round(itemH * 0.44);
        const scrim = ctx.createLinearGradient(0, cy + itemH - scrimH, 0, cy + itemH);
        scrim.addColorStop(0, 'rgba(16, 19, 24, 0)');
        scrim.addColorStop(1, 'rgba(16, 19, 24, 0.95)');
        ctx.fillStyle = scrim;
        ctx.fillRect(safeCx, cy + itemH - scrimH, itemW, scrimH);

        ctx.font = `700 ${itemW < 105 ? 12 : 14}px ${displayFont}`;
        ctx.fillStyle = '#FFFFFF';
        fillTextCenteredExact(
          ctx,
          truncateTextToWidth(ctx, getDisplayTitle(anime).primary, itemW - 10),
          safeCx + itemW / 2,
          cy + itemH - 14,
          itemW - 10
        );
      }
      ctx.restore();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 1.25;
      drawRoundedRect(ctx, safeCx, cy, itemW, itemH, 10);
      ctx.stroke();
    });
  });

  drawStudioFooter(ctx, width, height, {
    handle: config.brand.socialHandle,
    platforms: config.brand.socialPlatforms,
    style: resolvedStyle,
  });

  return canvasToPngResult(canvas);
}

export async function renderCarouselTopSlideAt(
  config: AnimeCarouselTopConfig,
  slideIndex: number
): Promise<RenderedImageResult> {
  const { canvas, ctx, width, height } = createStudioCanvas(config.aspect);
  const isStory = config.aspect === 'story_9x16';
  const isSquare = config.aspect === 'square_1x1';

  const resolvedStyle = await paintStudioBackground(ctx, width, height, config.theme, {
    useTextureImage: true,
    style: config.style,
  });
  const palette = STUDIO_THEME_PALETTES[resolvedStyle.theme] ?? STUDIO_THEME_PALETTES.crimson;
  const displayFont = getDisplayFontForPreset(resolvedStyle.fontPreset);
  const bodyFont = getBodyFontForPreset(resolvedStyle.fontPreset);
  const accentHex = resolvedStyle.accentHex || palette.accentHex;
  const cardRadius = resolvedStyle.cardRadius + 4;

  const items = config.items.slice(0, 10);
  const totalSlides = items.length + 1;
  const clampedIdx = Math.max(0, Math.min(totalSlides - 1, slideIndex));

  const headerBottomY = await drawStudioBrandHeader(
    ctx,
    width,
    config.brand.customLogoUrl,
    isSquare,
    resolvedStyle
  );

  const drawSlideIndicators = (yPos: number) => {
    const dotSize = 10;
    const dotGap = 10;
    const totalW = totalSlides * dotSize + (totalSlides - 1) * dotGap;
    const startX = (width - totalW) / 2;
    for (let i = 0; i < totalSlides; i++) {
      ctx.save();
      ctx.beginPath();
      const dx = startX + i * (dotSize + dotGap) + dotSize / 2;
      ctx.arc(dx, yPos, i === clampedIdx ? 6 : 4, 0, Math.PI * 2);
      ctx.fillStyle = i === clampedIdx ? accentHex : 'rgba(255, 255, 255, 0.25)';
      ctx.fill();
      ctx.restore();
    }
  };

  if (clampedIdx === 0) {
    // Cover Slide
    const previewItems = items.slice(0, 4);
    const loadedImgs = await Promise.all(previewItems.map((i) => loadImageSmart(i.coverImage)));

    const badgeY = headerBottomY + (isSquare ? 22 : 30);
    drawBadgeBox(ctx, `عد تنازلي · TOP ${items.length}`, width / 2, badgeY, {
      bg: hexToRgba(accentHex, 0.22),
      border: hexToRgba(accentHex, 0.78),
      textColor: palette.badgeTextHex || '#FFFFFF',
      fontSize: 22,
      height: 46,
      fontFamily: displayFont,
    });

    ctx.textBaseline = 'middle';
    ctx.font = `800 ${isStory ? 56 : isSquare ? 42 : 48}px ${displayFont}`;
    ctx.fillStyle = '#FFFFFF';
    const titleLines = wrapTextLines(ctx, config.title || `أفضل ${items.length} أنميات`, width - 120, 2);
    let ty = badgeY + (isSquare ? 62 : 76);
    for (const line of titleLines) {
      fillTextCenteredExact(ctx, line, width / 2, ty, width - 120);
      ty += isStory ? 66 : 54;
    }

    ctx.font = `600 ${isSquare ? 21 : 24}px ${bodyFont}`;
    ctx.fillStyle = '#F2D27A';
    fillTextCenteredExact(
      ctx,
      truncateTextToWidth(ctx, config.subtitle || config.seasonLabelAr, width - 120),
      width / 2,
      ty + 4,
      width - 120
    );

    // Mini fan/grid of top covers
    const artTop = ty + 48;
    const artBottom = (resolvedStyle.showFooter ? height - 186 : height - 110);
    const artH = Math.min(isStory ? 640 : 470, artBottom - artTop);
    const cols = Math.min(4, Math.max(1, previewItems.length));
    const cardGap = 18;
    const cardW = Math.min(220, (width - 140 - cardGap * (cols - 1)) / cols);
    const totalFanW = cols * cardW + (cols - 1) * cardGap;
    const fanX = (width - totalFanW) / 2;

    previewItems.forEach((_, idx) => {
      const x = fanX + idx * (cardW + cardGap);
      const yOffset = idx % 2 === 0 ? 0 : 24;
      const y = artTop + yOffset;
      const h = artH - 28;
      ctx.save();
      drawRoundedRect(ctx, x, y, cardW, h, cardRadius - 2);
      ctx.clip();
      const img = loadedImgs[idx];
      if (img) {
        drawImageCoverTop(ctx, img, x, y, cardW, h, 0.16);
      } else {
        ctx.fillStyle = '#1E222B';
        ctx.fillRect(x, y, cardW, h);
      }
      ctx.restore();

      ctx.strokeStyle = hexToRgba(palette.secondaryHex, 0.55);
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, x, y, cardW, h, cardRadius - 2);
      ctx.stroke();
    });

    const ctaY = resolvedStyle.showFooter ? height - 166 : height - 92;
    drawBadgeBox(ctx, 'مرر لليسار لاكتشاف المركز الأول ⬅️', width / 2, ctaY, {
      bg: palette.cardBg,
      border: hexToRgba(palette.secondaryHex, 0.65),
      textColor: '#F2D27A',
      fontSize: 22,
      height: 50,
      fontFamily: displayFont,
    });
    drawSlideIndicators(ctaY + 40);
  } else {
    // Individual Countdown Slide
    const listPos = config.countdownOrder
      ? items.length - clampedIdx
      : clampedIdx - 1;
    const item = items[listPos] ?? items[0];
    const rankNumber = listPos + 1;
    const [posterImg, bannerImg] = await Promise.all([
      loadImageSmart(item.coverImage),
      item.bannerImage ? loadImageSmart(item.bannerImage) : Promise.resolve(null),
    ]);

    const ambient = bannerImg || posterImg;
    if (ambient && !resolvedStyle.customBgImageUrl) {
      ctx.save();
      ctx.globalAlpha = 0.12;
      drawImageCoverTop(ctx, ambient, 28, 28, width - 56, height - 56, 0.3);
      ctx.restore();
    }

    const rankBadgeY = headerBottomY + (isSquare ? 22 : 30);
    const rankText = rankNumber === 1 ? '🏆 المركز الأول  #1' : `المركز  #${rankNumber}`;
    drawBadgeBox(ctx, rankText, width / 2, rankBadgeY, {
      bg: rankNumber === 1 ? 'rgba(212, 175, 55, 0.25)' : hexToRgba(accentHex, 0.22),
      border: rankNumber === 1 ? '#F2D27A' : accentHex,
      textColor: rankNumber === 1 ? '#F2D27A' : '#FFFFFF',
      fontSize: 26,
      height: 50,
      fontFamily: displayFont,
    });

    const posterTop = rankBadgeY + 48;
    const posterH = isStory ? 660 : isSquare ? 410 : 540;
    const posterW = Math.round(posterH * 0.72);
    const posterX = (width - posterW) / 2;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 14;
    drawRoundedRect(ctx, posterX, posterTop, posterW, posterH, cardRadius);
    ctx.fillStyle = '#1E222B';
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRect(ctx, posterX, posterTop, posterW, posterH, cardRadius);
    ctx.clip();
    if (posterImg) {
      drawImageCoverTop(ctx, posterImg, posterX, posterTop, posterW, posterH, 0.16);
    } else {
      ctx.fillStyle = '#1E222B';
      ctx.fillRect(posterX, posterTop, posterW, posterH);
    }
    ctx.restore();

    ctx.strokeStyle = rankNumber === 1 ? '#F2D27A' : hexToRgba(accentHex, 0.75);
    ctx.lineWidth = rankNumber === 1 ? 4 : 2.5;
    drawRoundedRect(ctx, posterX, posterTop, posterW, posterH, cardRadius);
    ctx.stroke();

    const scoreLabel = config.showScore ? getAnimeScoreLabel(item) : null;
    if (scoreLabel) {
      drawBadgeBox(ctx, `★ ${isolateLtr(scoreLabel)}`, posterX + 82, posterTop + 34, {
        bg: 'rgba(16, 19, 24, 0.92)',
        border: 'rgba(212, 175, 55, 0.82)',
        textColor: '#F2D27A',
        fontSize: 20,
        padX: 16,
        height: 40,
        fontFamily: displayFont,
      });
    }

    let cursorY = posterTop + posterH + (isSquare ? 36 : 44);
    const { primary } = getDisplayTitle(item);
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${isStory ? 42 : isSquare ? 32 : 38}px ${displayFont}`;
    ctx.fillStyle = '#FFFFFF';
    const titleLines = wrapTextLines(ctx, primary, width - 120, 2);
    for (const tl of titleLines) {
      fillTextCenteredExact(ctx, tl, width / 2, cursorY, width - 120);
      cursorY += isSquare ? 40 : 48;
    }

    ctx.font = `600 ${isSquare ? 19 : 22}px ${bodyFont}`;
    ctx.fillStyle = '#F2D27A';
    fillTextCenteredExact(
      ctx,
      truncateTextToWidth(ctx, getAnimeMetaSummary(item), width - 120),
      width / 2,
      cursorY + 6,
      width - 120
    );
    cursorY += 38;

    const syn = (item.arabicSynopsis || '').trim();
    const maxFooterTop = resolvedStyle.showFooter ? height - 155 : height - 80;
    if (config.showSynopsis && syn && cursorY + 75 < maxFooterTop) {
      ctx.font = `500 ${isSquare ? 19 : 21}px ${bodyFont}`;
      ctx.fillStyle = '#D4D2CD';
      const synLines = wrapTextLines(ctx, syn, width - 150, isStory ? 4 : 2);
      for (const sl of synLines) {
        if (cursorY > maxFooterTop - 32) break;
        fillTextCenteredExact(ctx, sl, width / 2, cursorY + 12, width - 150);
        cursorY += 32;
      }
    }

    drawSlideIndicators(resolvedStyle.showFooter ? height - 126 : height - 52);
  }

  drawStudioFooter(ctx, width, height, {
    handle: config.brand.socialHandle,
    platforms: config.brand.socialPlatforms,
    style: resolvedStyle,
  });

  return canvasToPngResult(canvas);
}

export async function renderCarouselTopSlides(
  config: AnimeCarouselTopConfig
): Promise<CarouselSlideResult[]> {
  await ensureStudioFontsLoaded();
  const items = config.items.slice(0, 10);
  const totalSlides = items.length + 1;
  const results: CarouselSlideResult[] = [];

  for (let i = 0; i < totalSlides; i++) {
    const img = await renderCarouselTopSlideAt(config, i);
    const rankNum = config.countdownOrder ? items.length - i + 1 : i;
    const label = i === 0 ? 'الغلاف (Cover)' : `المركز #${rankNum}`;
    const filename =
      i === 0
        ? `01-cover-${config.aspect}.png`
        : `${String(i + 1).padStart(2, '0')}-rank-${rankNum}-${config.aspect}.png`;
    results.push({
      slideNumber: i + 1,
      totalSlides,
      label,
      filename,
      image: img,
    });
  }

  return results;
}

async function renderWeeklyOverviewPost(
  config: AnimeWeeklyOverviewConfig
): Promise<RenderedImageResult> {
  const { canvas, ctx, width, height } = createStudioCanvas(config.aspect);
  const isStory = config.aspect === 'story_9x16';
  const isSquare = config.aspect === 'square_1x1';

  const resolvedStyle = await paintStudioBackground(ctx, width, height, config.theme, {
    useTextureImage: false,
    style: config.style,
  });
  const palette = STUDIO_THEME_PALETTES[resolvedStyle.theme] ?? STUDIO_THEME_PALETTES.crimson;
  const displayFont = getDisplayFontForPreset(resolvedStyle.fontPreset);
  const bodyFont = getBodyFontForPreset(resolvedStyle.fontPreset);
  const accentHex = resolvedStyle.accentHex || palette.accentHex;
  const cardRadius = Math.max(10, resolvedStyle.cardRadius - 2);

  const headerBottomY = await drawStudioBrandHeader(
    ctx,
    width,
    config.brand.customLogoUrl,
    isSquare,
    resolvedStyle
  );

  ctx.textBaseline = 'middle';
  ctx.font = `800 ${isSquare ? 36 : 44}px ${displayFont}`;
  ctx.fillStyle = '#FFFFFF';
  fillTextCenteredExact(
    ctx,
    config.title || 'جدول البث الأسبوعي الكامل',
    width / 2,
    headerBottomY + (isSquare ? 24 : 30),
    width - 100
  );

  ctx.font = `700 ${isSquare ? 20 : 24}px ${bodyFont}`;
  ctx.fillStyle = '#F2D27A';
  fillTextCenteredExact(
    ctx,
    `${config.seasonLabelAr}  ·  ${isolateLtr(config.seasonLabelEn)}`,
    width / 2,
    headerBottomY + (isSquare ? 62 : 72),
    width - 100
  );

  const topY = headerBottomY + (isSquare ? 96 : 112);
  const bottomY = resolvedStyle.showFooter ? height - 132 : height - 56;
  const padX = 52;
  const availW = width - padX * 2;
  const availH = bottomY - topY;

  const cols = isStory ? 1 : 2;
  const gap = 16;
  const rows = cols === 1 ? 7 : 4;
  const cardW = (availW - gap * (cols - 1)) / cols;
  const cardH = (availH - gap * (rows - 1)) / rows;

  ORDERED_WEEKDAYS.forEach((dayKey, index) => {
    const dayItems = (config.itemsByDay[dayKey] ?? []).slice(0, config.maxPerDay);
    const col = cols === 1 ? 0 : index % 2;
    const row = cols === 1 ? index : Math.floor(index / 2);
    const isLastFullSpan = cols === 2 && index === 6;
    const boxW = isLastFullSpan ? availW : cardW;
    const boxX = isLastFullSpan
      ? padX
      : cols === 2
        ? width - padX - (col + 1) * cardW - col * gap
        : padX;
    const boxY = topY + row * (cardH + gap);

    ctx.save();
    drawRoundedRect(ctx, boxX, boxY, boxW, cardH, cardRadius);
    ctx.fillStyle = palette.cardBg;
    ctx.fill();
    ctx.strokeStyle = palette.borderTint;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    drawRoundedRect(ctx, boxX, boxY, boxW, 40, cardRadius);
    ctx.fillStyle = hexToRgba(accentHex, 0.18);
    ctx.fill();
    ctx.restore();

    ctx.font = `800 20px ${displayFont}`;
    ctx.fillStyle = '#FFFFFF';
    fillTextRightExact(ctx, `يوم ${WEEKDAY_LABELS_AR[dayKey]}`, boxX + boxW - 18, boxY + 21, boxW - 90);

    ctx.font = `700 17px ${STUDIO_MONO_FONT_FAMILY}`;
    ctx.fillStyle = '#F2D27A';
    ctx.textAlign = 'left';
    ctx.fillText(
      `${(config.itemsByDay[dayKey] ?? []).length} عمل`,
      boxX + 18,
      boxY + 21
    );

    if (dayItems.length === 0) {
      ctx.font = `500 17px ${bodyFont}`;
      ctx.fillStyle = '#9297A2';
      fillTextRightExact(
        ctx,
        'لا توجد أعمال مجدولة لهذا اليوم',
        boxX + boxW - 18,
        boxY + cardH * 0.64,
        boxW - 36
      );
      return;
    }

    const lineStep = Math.min(34, (cardH - 52) / Math.max(1, dayItems.length));
    dayItems.forEach((anime, aIdx) => {
      const ly = boxY + 60 + aIdx * lineStep;
      const { primary } = getDisplayTitle(anime);
      ctx.font = `600 ${isSquare ? 16 : 18}px ${bodyFont}`;
      ctx.fillStyle = '#E5E7EB';
      fillTextRightExact(
        ctx,
        `• ${truncateTextToWidth(ctx, primary, boxW - 42)}`,
        boxX + boxW - 18,
        ly,
        boxW - 36
      );
    });
  });

  drawStudioFooter(ctx, width, height, {
    handle: config.brand.socialHandle,
    platforms: config.brand.socialPlatforms,
    style: resolvedStyle,
  });

  return canvasToPngResult(canvas);
}

export async function renderAnimePostCanvas(
  config: AnimePostRenderConfig,
  options?: { carouselSlideIndex?: number }
): Promise<RenderedImageResult> {
  await ensureStudioFontsLoaded();
  if (config.kind === 'spotlight') {
    return renderSpotlightPost(config);
  }
  if (config.kind === 'versus') {
    return renderVersusPost(config);
  }
  if (config.kind === 'tier_list') {
    return renderTierListPost(config);
  }
  if (config.kind === 'carousel_top') {
    return renderCarouselTopSlideAt(config, options?.carouselSlideIndex ?? 0);
  }
  if (config.kind === 'weekly_overview') {
    return renderWeeklyOverviewPost(config);
  }
  return renderAnimeListPost(config);
}
