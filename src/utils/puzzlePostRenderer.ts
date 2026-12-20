import type { AnimeItem } from '../types/anime';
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
  getAnimeMetaSummary,
  STUDIO_THEME_PALETTES,
  type Bingo3x3PuzzleConfig,
  type ClueRiddlePuzzleConfig,
  type OddOneOutPuzzleConfig,
  type PairedPuzzleRenderResult,
  type PosterGuessPuzzleConfig,
  type PuzzleRenderConfig,
  type PuzzleSlideRole,
  type RenderedImageResult,
  type ThisOrThatPuzzleConfig,
  type TournamentBracketPuzzleConfig,
  type TriviaQuizPuzzleConfig,
} from './socialStudioTypes';

function drawSlideBadge(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  centerY: number,
  isAnswer: boolean,
  accentHex = '#E60066',
  fontFamily?: string
): void {
  const bg = isAnswer ? 'rgba(16, 185, 129, 0.22)' : hexToRgba(accentHex, 0.2);
  const border = isAnswer ? 'rgba(52, 211, 153, 0.78)' : hexToRgba(accentHex, 0.74);
  const color = isAnswer ? '#6EE7B7' : '#FFFFFF';
  ctx.font = `800 21px ${fontFamily || getDisplayFontForPreset('changa')}`;
  const w = Math.min(580, ctx.measureText(text).width + 52);
  const h = 44;
  ctx.save();
  drawRoundedRect(ctx, centerX - w / 2, centerY - h / 2, w, h, 14);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.75;
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  fillTextCenteredExact(ctx, text, centerX, centerY + 1, w - 20);
}

function drawBlurredPoster(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  intensity: number
): void {
  const factor = Math.max(0.03, Math.min(0.28, (105 - intensity) / 360));
  const smallW = Math.max(12, Math.round(dw * factor));
  const smallH = Math.max(16, Math.round(dh * factor));

  const off = document.createElement('canvas');
  off.width = smallW;
  off.height = smallH;
  const octx = off.getContext('2d');
  if (!octx) {
    drawImageCoverTop(ctx, img, dx, dy, dw, dh, 0.22);
    return;
  }
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'low';
  drawImageCoverTop(octx as unknown as CanvasRenderingContext2D, img, 0, 0, smallW, smallH, 0.22);

  ctx.save();
  if ('filter' in ctx) {
    const pxBlur = Math.round(8 + (intensity / 100) * 26);
    ctx.filter = `blur(${pxBlur}px)`;
  }
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(off, dx - 16, dy - 16, dw + 32, dh + 32);
  ctx.restore();
}

function drawPixelatedPoster(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  intensity: number
): void {
  const blocksX = Math.max(8, Math.round(34 - (intensity / 100) * 24));
  const blocksY = Math.max(10, Math.round(blocksX * (dh / dw)));
  const off = document.createElement('canvas');
  off.width = blocksX;
  off.height = blocksY;
  const octx = off.getContext('2d');
  if (!octx) {
    drawImageCoverTop(ctx, img, dx, dy, dw, dh, 0.22);
    return;
  }
  drawImageCoverTop(octx as unknown as CanvasRenderingContext2D, img, 0, 0, blocksX, blocksY, 0.22);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(off, dx, dy, dw, dh);
  ctx.restore();
}

function drawZoomCroppedPoster(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  intensity: number,
  anchorX: number,
  anchorY: number
): void {
  const zoomFactor = 2.0 + (intensity / 100) * 2.6;
  const sw = Math.max(36, img.width / zoomFactor);
  const sh = Math.min(img.height, sw * (dh / dw));
  const sx = Math.max(0, Math.min(img.width - sw, img.width * anchorX - sw / 2));
  const sy = Math.max(0, Math.min(img.height - sh, img.height * anchorY - sh / 2));
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawSilhouettePoster(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  intensity: number
): void {
  const off = document.createElement('canvas');
  off.width = Math.round(dw);
  off.height = Math.round(dh);
  const octx = off.getContext('2d');
  if (!octx) {
    drawImageCoverTop(ctx, img, dx, dy, dw, dh, 0.16);
    return;
  }
  drawImageCoverTop(octx as unknown as CanvasRenderingContext2D, img, 0, 0, off.width, off.height, 0.16);

  try {
    const imgData = octx.getImageData(0, 0, off.width, off.height);
    const data = imgData.data;
    const threshold = Math.round(95 + (intensity / 100) * 85);
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      if (lum > threshold) {
        data[i] = 230;
        data[i + 1] = 0;
        data[i + 2] = 102;
      } else {
        data[i] = 14;
        data[i + 1] = 17;
        data[i + 2] = 24;
      }
    }
    octx.putImageData(imgData, 0, 0);
    ctx.drawImage(off, dx, dy, dw, dh);
  } catch {
    drawImageCoverTop(ctx, img, dx, dy, dw, dh, 0.16);
    ctx.fillStyle = 'rgba(16, 19, 24, 0.85)';
    ctx.fillRect(dx, dy, dw, dh);
  }
}

async function renderPosterGuessSlide(
  config: PosterGuessPuzzleConfig,
  role: PuzzleSlideRole
): Promise<RenderedImageResult> {
  const isAnswer = role === 'answer';
  const isStory = config.aspect === 'story_9x16';
  const isSquare = config.aspect === 'square_1x1';
  const { canvas, ctx, width, height } = createStudioCanvas(config.aspect);

  const resolvedStyle = await paintStudioBackground(ctx, width, height, config.theme, {
    useTextureImage: true,
    accentHex: isAnswer ? 'rgba(52, 211, 153, 0.72)' : undefined,
    style: config.style,
  });
  const palette = STUDIO_THEME_PALETTES[resolvedStyle.theme] ?? STUDIO_THEME_PALETTES.crimson;
  const displayFont = getDisplayFontForPreset(resolvedStyle.fontPreset);
  const bodyFont = getBodyFontForPreset(resolvedStyle.fontPreset);
  const accentHex = resolvedStyle.accentHex || palette.accentHex;
  const cardRadius = Math.max(10, resolvedStyle.cardRadius + 4);

  const headerBottomY = await drawStudioBrandHeader(
    ctx,
    width,
    config.brand.customLogoUrl,
    isSquare,
    resolvedStyle
  );

  const badgeText = isAnswer
    ? 'الإجابة الصحيحة ✓'
    : `تحدي تخمين البوستر · ${config.difficultyLabel || 'متوسط'}`;
  const badgeY = headerBottomY + (isSquare ? 18 : 26);
  drawSlideBadge(ctx, badgeText, width / 2, badgeY, isAnswer, accentHex, displayFont);

  ctx.textBaseline = 'middle';
  ctx.font = `800 ${isStory ? 44 : isSquare ? 34 : 38}px ${displayFont}`;
  ctx.fillStyle = '#FFFFFF';
  const headingText = isAnswer
    ? getDisplayTitle(config.anime).primary
    : config.promptQuestion || 'هل يمكنك تخمين اسم هذا الأنمي؟';
  fillTextCenteredExact(
    ctx,
    truncateTextToWidth(ctx, headingText, width - 110),
    width / 2,
    badgeY + (isSquare ? 54 : 62),
    width - 110
  );

  const posterImg = await loadImageSmart(config.anime.coverImage);
  const frameTop = badgeY + (isSquare ? 96 : 108);
  const bottomLimit = resolvedStyle.showFooter ? height - 138 : height - 58;

  const boxH = isStory ? 760 : isSquare ? 450 : 620;
  const boxW = Math.min(width - 150, Math.round(boxH * 0.72));
  const boxX = (width - boxW) / 2;
  const boxY = frameTop;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 14;
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, cardRadius);
  ctx.fillStyle = '#1E222B';
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, cardRadius);
  ctx.clip();
  if (posterImg) {
    if (isAnswer) {
      drawImageCoverTop(ctx, posterImg, boxX, boxY, boxW, boxH, 0.16);
    } else if (config.distortionMode === 'pixelate') {
      drawPixelatedPoster(ctx, posterImg, boxX, boxY, boxW, boxH, config.intensity);
    } else if (config.distortionMode === 'zoom_crop') {
      drawZoomCroppedPoster(
        ctx,
        posterImg,
        boxX,
        boxY,
        boxW,
        boxH,
        config.intensity,
        config.cropAnchorX,
        config.cropAnchorY
      );
    } else if (config.distortionMode === 'silhouette') {
      drawSilhouettePoster(ctx, posterImg, boxX, boxY, boxW, boxH, config.intensity);
    } else {
      drawBlurredPoster(ctx, posterImg, boxX, boxY, boxW, boxH, config.intensity);
    }
  } else {
    ctx.fillStyle = '#1E222B';
    ctx.fillRect(boxX, boxY, boxW, boxH);
  }
  ctx.restore();

  ctx.strokeStyle = isAnswer ? 'rgba(52, 211, 153, 0.8)' : hexToRgba(palette.secondaryHex, 0.65);
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, cardRadius);
  ctx.stroke();

  if (!isAnswer) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(boxX + boxW / 2, boxY + boxH / 2, 46, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(16, 19, 24, 0.78)';
    ctx.fill();
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    ctx.font = `900 48px ${STUDIO_MONO_FONT_FAMILY}`;
    ctx.fillStyle = '#FFFFFF';
    fillTextCenteredExact(ctx, '؟', boxX + boxW / 2, boxY + boxH / 2 + 2);
  }

  const lowerY = boxY + boxH + 34;
  if (lowerY < bottomLimit - 60) {
    if (isAnswer) {
      const english = config.anime.title.english || config.anime.title.romaji;
      if (english) {
        ctx.font = `600 23px ${STUDIO_MONO_FONT_FAMILY}`;
        ctx.fillStyle = '#F2D27A';
        fillTextCenteredExact(
          ctx,
          isolateLtr(truncateTextToWidth(ctx, english, width - 140)),
          width / 2,
          lowerY + 12,
          width - 140
        );
      }
      ctx.font = `600 24px ${bodyFont}`;
      ctx.fillStyle = '#D4D2CD';
      fillTextCenteredExact(
        ctx,
        truncateTextToWidth(
          ctx,
          `${getAnimeMetaSummary(config.anime)}  ·  ${config.seasonLabelAr}`,
          width - 120
        ),
        width / 2,
        lowerY + 56,
        width - 120
      );
    } else if (config.showHintsOnQuestion && config.hintLines.length > 0) {
      const boxHintW = width - 144;
      const boxHintH = Math.min(180, bottomLimit - lowerY - 12);
      if (boxHintH >= 84) {
        ctx.save();
        drawRoundedRect(ctx, 72, lowerY, boxHintW, boxHintH, Math.max(10, cardRadius - 4));
        ctx.fillStyle = palette.cardBg;
        ctx.fill();
        ctx.strokeStyle = palette.borderTint;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();

        const shownHints = config.hintLines.slice(0, isSquare ? 2 : 3);
        const step = Math.floor((boxHintH - 22) / shownHints.length);
        shownHints.forEach((hint, idx) => {
          ctx.font = `600 ${isSquare ? 20 : 22}px ${bodyFont}`;
          ctx.fillStyle = idx === 0 ? '#F2D27A' : '#E5E7EB';
          fillTextCenteredExact(
            ctx,
            truncateTextToWidth(ctx, hint, boxHintW - 44),
            width / 2,
            lowerY + 26 + idx * step,
            boxHintW - 44
          );
        });
      }
    } else {
      ctx.font = `700 25px ${displayFont}`;
      ctx.fillStyle = palette.badgeTextHex || '#FF8AB5';
      fillTextCenteredExact(
        ctx,
        'اكتب إجابتك في التعليقات ومرّر للشريحة التالية!',
        width / 2,
        lowerY + 28,
        width - 120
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

async function renderClueRiddleSlide(
  config: ClueRiddlePuzzleConfig,
  role: PuzzleSlideRole
): Promise<RenderedImageResult> {
  const isAnswer = role === 'answer';
  const isStory = config.aspect === 'story_9x16';
  const isSquare = config.aspect === 'square_1x1';
  const { canvas, ctx, width, height } = createStudioCanvas(config.aspect);

  const resolvedStyle = await paintStudioBackground(ctx, width, height, config.theme, {
    useTextureImage: true,
    accentHex: isAnswer ? 'rgba(52, 211, 153, 0.72)' : undefined,
    style: config.style,
  });
  const palette = STUDIO_THEME_PALETTES[resolvedStyle.theme] ?? STUDIO_THEME_PALETTES.crimson;
  const displayFont = getDisplayFontForPreset(resolvedStyle.fontPreset);
  const bodyFont = getBodyFontForPreset(resolvedStyle.fontPreset);
  const accentHex = resolvedStyle.accentHex || palette.accentHex;
  const cardRadius = Math.max(10, resolvedStyle.cardRadius + 2);

  const headerBottomY = await drawStudioBrandHeader(
    ctx,
    width,
    config.brand.customLogoUrl,
    isSquare,
    resolvedStyle
  );

  const badgeY = headerBottomY + (isSquare ? 18 : 26);
  drawSlideBadge(
    ctx,
    isAnswer ? 'الحل الصحيح ✓' : `لغز الرموز والتلميحات · ${config.difficultyLabel || 'متوسط'}`,
    width / 2,
    badgeY,
    isAnswer,
    accentHex,
    displayFont
  );

  ctx.textBaseline = 'middle';
  ctx.font = `800 ${isStory ? 44 : isSquare ? 34 : 38}px ${displayFont}`;
  ctx.fillStyle = '#FFFFFF';
  fillTextCenteredExact(
    ctx,
    isAnswer
      ? getDisplayTitle(config.anime).primary
      : truncateTextToWidth(ctx, config.promptQuestion || 'خمن الأنمي من الرموز والتلميحات', width - 100),
    width / 2,
    badgeY + (isSquare ? 54 : 62),
    width - 100
  );

  let cursorY = badgeY + (isSquare ? 104 : 118);
  const padX = 72;
  const contentW = width - padX * 2;

  if (isAnswer) {
    const posterImg = await loadImageSmart(config.anime.coverImage);
    const posterH = isStory ? 660 : isSquare ? 430 : 540;
    const posterW = Math.round(posterH * 0.71);
    const px = (width - posterW) / 2;

    ctx.save();
    drawRoundedRect(ctx, px, cursorY, posterW, posterH, cardRadius);
    ctx.clip();
    if (posterImg) {
      drawImageCoverTop(ctx, posterImg, px, cursorY, posterW, posterH, 0.16);
    } else {
      ctx.fillStyle = '#1E222B';
      ctx.fillRect(px, cursorY, posterW, posterH);
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(52, 211, 153, 0.8)';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, px, cursorY, posterW, posterH, cardRadius);
    ctx.stroke();

    cursorY += posterH + 42;
    const english = config.anime.title.english || config.anime.title.romaji;
    if (english) {
      ctx.font = `600 22px ${STUDIO_MONO_FONT_FAMILY}`;
      ctx.fillStyle = '#F2D27A';
      fillTextCenteredExact(
        ctx,
        isolateLtr(truncateTextToWidth(ctx, english, contentW)),
        width / 2,
        cursorY,
        contentW
      );
      cursorY += 36;
    }

    ctx.font = `600 24px ${bodyFont}`;
    ctx.fillStyle = '#D4D2CD';
    fillTextCenteredExact(
      ctx,
      truncateTextToWidth(ctx, `${config.emojis.join('  ')}   ·   ${getAnimeMetaSummary(config.anime)}`, contentW),
      width / 2,
      cursorY + 6,
      contentW
    );
  } else {
    const emojiBoxH = isStory ? 190 : 155;
    ctx.save();
    drawRoundedRect(ctx, padX, cursorY, contentW, emojiBoxH, cardRadius + 4);
    ctx.fillStyle = palette.cardBg;
    ctx.fill();
    ctx.strokeStyle = palette.borderTint;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    const emojis = config.emojis.length > 0 ? config.emojis.slice(0, 6) : ['⚔️', '🔥', '📺'];
    ctx.font = `700 ${isStory ? 84 : 72}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    fillTextCenteredExact(ctx, emojis.join('   '), width / 2, cursorY + emojiBoxH / 2 + 6, contentW - 40);

    cursorY += emojiBoxH + 26;

    const bullets = config.clueBullets.slice(0, 3);
    if (bullets.length > 0) {
      const bH = isSquare ? 64 : 74;
      for (const bullet of bullets) {
        ctx.save();
        drawRoundedRect(ctx, padX, cursorY, contentW, bH, Math.max(10, cardRadius - 4));
        ctx.fillStyle = palette.cardBg;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 1.25;
        ctx.stroke();
        ctx.restore();

        ctx.font = `700 ${isSquare ? 22 : 24}px ${bodyFont}`;
        ctx.fillStyle = '#F2D27A';
        fillTextCenteredExact(
          ctx,
          truncateTextToWidth(ctx, bullet, contentW - 44),
          width / 2,
          cursorY + bH / 2,
          contentW - 44
        );
        cursorY += bH + 14;
      }
    }

    const remainingH = (resolvedStyle.showFooter ? height - 142 : height - 60) - cursorY;
    if (config.redactedSynopsis.trim() && remainingH >= 130) {
      const synBoxH = Math.min(isStory ? 340 : 250, remainingH - 12);
      ctx.save();
      drawRoundedRect(ctx, padX, cursorY + 6, contentW, synBoxH, cardRadius);
      ctx.fillStyle = hexToRgba(accentHex, 0.12);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(accentHex, 0.45);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      ctx.font = `700 19px ${displayFont}`;
      ctx.fillStyle = palette.badgeTextHex || '#FF8AB5';
      fillTextRightExact(ctx, 'تلميح القصة:', padX + contentW - 26, cursorY + 38, contentW - 52);

      ctx.font = `500 ${isSquare ? 21 : 23}px ${bodyFont}`;
      ctx.fillStyle = '#F5F5F5';
      const lines = wrapTextLines(ctx, config.redactedSynopsis, contentW - 52, isSquare ? 3 : 4);
      let sy = cursorY + 78;
      for (const line of lines) {
        fillTextRightExact(ctx, line, padX + contentW - 26, sy, contentW - 52);
        sy += 38;
      }
    }
  }

  drawStudioFooter(ctx, width, height, {
    handle: config.brand.socialHandle,
    platforms: config.brand.socialPlatforms,
    style: resolvedStyle,
  });

  return canvasToPngResult(canvas);
}

async function renderOddOneOutSlide(
  config: OddOneOutPuzzleConfig,
  role: PuzzleSlideRole
): Promise<RenderedImageResult> {
  const isAnswer = role === 'answer';
  const isStory = config.aspect === 'story_9x16';
  const isSquare = config.aspect === 'square_1x1';
  const { canvas, ctx, width, height } = createStudioCanvas(config.aspect);

  const resolvedStyle = await paintStudioBackground(ctx, width, height, config.theme, {
    useTextureImage: true,
    accentHex: isAnswer ? 'rgba(52, 211, 153, 0.72)' : undefined,
    style: config.style,
  });
  const palette = STUDIO_THEME_PALETTES[resolvedStyle.theme] ?? STUDIO_THEME_PALETTES.crimson;
  const displayFont = getDisplayFontForPreset(resolvedStyle.fontPreset);
  const bodyFont = getBodyFontForPreset(resolvedStyle.fontPreset);
  const accentHex = resolvedStyle.accentHex || palette.accentHex;
  const cardRadius = Math.max(10, resolvedStyle.cardRadius);

  const headerBottomY = await drawStudioBrandHeader(
    ctx,
    width,
    config.brand.customLogoUrl,
    isSquare,
    resolvedStyle
  );

  const badgeY = headerBottomY + (isSquare ? 18 : 24);
  drawSlideBadge(
    ctx,
    isAnswer ? `الإجابة: رقم ${config.oddIndex + 1} هو المختلف ✓` : 'تحدي استخرج المختلف',
    width / 2,
    badgeY,
    isAnswer,
    accentHex,
    displayFont
  );

  ctx.textBaseline = 'middle';
  ctx.font = `800 ${isStory ? 42 : isSquare ? 32 : 36}px ${displayFont}`;
  ctx.fillStyle = '#FFFFFF';
  fillTextCenteredExact(
    ctx,
    truncateTextToWidth(ctx, config.promptQuestion || 'استخرج الأنمي المختلف بين الأربعة!', width - 100),
    width / 2,
    badgeY + (isSquare ? 50 : 58),
    width - 100
  );

  if (!isAnswer && config.hintText.trim()) {
    ctx.font = `600 20px ${bodyFont}`;
    ctx.fillStyle = '#F2D27A';
    fillTextCenteredExact(
      ctx,
      truncateTextToWidth(ctx, config.hintText, width - 110),
      width / 2,
      badgeY + (isSquare ? 88 : 98),
      width - 110
    );
  }

  const posters = await Promise.all(config.items.map((item) => loadImageSmart(item.coverImage)));

  const gridTop = badgeY + (isSquare ? 116 : 132);
  const gridBottom = isAnswer
    ? height - (resolvedStyle.showFooter ? 245 : 175)
    : height - (resolvedStyle.showFooter ? 134 : 64);
  const padX = 76;
  const gap = 22;
  const availW = width - padX * 2;
  const availH = Math.max(240, gridBottom - gridTop);

  const maxCellW = (availW - gap) / 2;
  const maxCellH = (availH - gap) / 2;
  const ratio = 0.72;
  let cellW = maxCellW;
  let cellH = cellW / ratio;
  if (cellH > maxCellH) {
    cellH = maxCellH;
    cellW = cellH * ratio;
  }

  const totalW = cellW * 2 + gap;
  const totalH = cellH * 2 + gap;
  const startX = (width - totalW) / 2;
  const startY = gridTop + Math.max(0, (availH - totalH) / 2);

  config.items.forEach((item, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const cx = startX + (1 - col) * (cellW + gap);
    const cy = startY + row * (cellH + gap);
    const isOdd = index === config.oddIndex;

    ctx.save();
    drawRoundedRect(ctx, cx, cy, cellW, cellH, cardRadius);
    ctx.clip();
    const img = posters[index];
    if (img) {
      drawImageCoverTop(ctx, img, cx, cy, cellW, cellH, 0.16);
    } else {
      ctx.fillStyle = '#1E222B';
      ctx.fillRect(cx, cy, cellW, cellH);
    }

    if (isAnswer && !isOdd) {
      ctx.fillStyle = 'rgba(16, 19, 24, 0.68)';
      ctx.fillRect(cx, cy, cellW, cellH);
    }

    if (config.showTitlesOnQuestion || isAnswer) {
      const scrimH = Math.round(cellH * 0.42);
      const grad = ctx.createLinearGradient(0, cy + cellH - scrimH, 0, cy + cellH);
      grad.addColorStop(0, 'rgba(16, 19, 24, 0)');
      grad.addColorStop(0.55, 'rgba(16, 19, 24, 0.84)');
      grad.addColorStop(1, 'rgba(16, 19, 24, 0.96)');
      ctx.fillStyle = grad;
      ctx.fillRect(cx, cy + cellH - scrimH, cellW, scrimH);

      const { primary } = getDisplayTitle(item);
      ctx.font = `700 ${isSquare ? 18 : 21}px ${displayFont}`;
      ctx.fillStyle = isAnswer && !isOdd ? '#9297A2' : '#FFFFFF';
      fillTextCenteredExact(ctx, truncateTextToWidth(ctx, primary, cellW - 22), cx + cellW / 2, cy + cellH - 26, cellW - 22);
    }
    ctx.restore();

    ctx.strokeStyle = isAnswer
      ? isOdd
        ? '#34D399'
        : 'rgba(255, 255, 255, 0.12)'
      : hexToRgba(palette.secondaryHex, 0.5);
    ctx.lineWidth = isAnswer && isOdd ? 5 : 2;
    drawRoundedRect(ctx, cx, cy, cellW, cellH, cardRadius);
    ctx.stroke();

    ctx.save();
    drawRoundedRect(ctx, cx + 12, cy + 12, 42, 42, 12);
    ctx.fillStyle = isAnswer && isOdd ? '#10B981' : accentHex;
    ctx.fill();
    ctx.restore();

    ctx.font = `800 22px ${STUDIO_MONO_FONT_FAMILY}`;
    ctx.fillStyle = '#FFFFFF';
    fillTextCenteredExact(ctx, String(index + 1), cx + 33, cy + 34);

    if (isAnswer && isOdd) {
      drawSlideBadge(ctx, 'المختلف ✓', cx + cellW / 2, cy + 33, true, accentHex, displayFont);
    }
  });

  if (isAnswer) {
    const expY = resolvedStyle.showFooter ? height - 226 : height - 150;
    ctx.save();
    drawRoundedRect(ctx, 64, expY, width - 128, 96, cardRadius);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    ctx.font = `600 21px ${bodyFont}`;
    ctx.fillStyle = '#FFFFFF';
    const reasonLines = wrapTextLines(ctx, config.answerReason, width - 168, 2);
    const startLineY = expY + (reasonLines.length === 2 ? 32 : 48);
    reasonLines.forEach((rl, i) => {
      fillTextCenteredExact(ctx, rl, width / 2, startLineY + i * 32, width - 168);
    });
  }

  drawStudioFooter(ctx, width, height, {
    handle: config.brand.socialHandle,
    platforms: config.brand.socialPlatforms,
    style: resolvedStyle,
  });

  return canvasToPngResult(canvas);
}

async function renderBingo3x3Slide(
  config: Bingo3x3PuzzleConfig,
  role: PuzzleSlideRole
): Promise<RenderedImageResult> {
  const isAnswer = role === 'answer';
  const isStory = config.aspect === 'story_9x16';
  const isSquare = config.aspect === 'square_1x1';
  const { canvas, ctx, width, height } = createStudioCanvas(config.aspect);

  const resolvedStyle = await paintStudioBackground(ctx, width, height, config.theme, {
    useTextureImage: true,
    style: config.style,
  });
  const palette = STUDIO_THEME_PALETTES[resolvedStyle.theme] ?? STUDIO_THEME_PALETTES.crimson;
  const displayFont = getDisplayFontForPreset(resolvedStyle.fontPreset);
  const bodyFont = getBodyFontForPreset(resolvedStyle.fontPreset);
  const accentHex = resolvedStyle.accentHex || palette.accentHex;
  const cardRadius = Math.max(8, resolvedStyle.cardRadius - 2);

  const headerBottomY = await drawStudioBrandHeader(
    ctx,
    width,
    config.brand.customLogoUrl,
    isSquare,
    resolvedStyle
  );

  ctx.textBaseline = 'middle';
  ctx.font = `800 ${isStory ? 44 : isSquare ? 34 : 38}px ${displayFont}`;
  ctx.fillStyle = '#FFFFFF';
  fillTextCenteredExact(
    ctx,
    truncateTextToWidth(ctx, config.title || 'تحدي لوحة 3×3', width - 100),
    width / 2,
    headerBottomY + (isSquare ? 24 : 30),
    width - 100
  );

  ctx.font = `600 ${isSquare ? 20 : 23}px ${bodyFont}`;
  ctx.fillStyle = isAnswer ? '#6EE7B7' : '#F2D27A';
  fillTextCenteredExact(
    ctx,
    isAnswer
      ? 'اختيارات صفحة أوتاكو في القمة من اللوحة ✓'
      : truncateTextToWidth(
          ctx,
          config.subtitle || 'احفظ 3 أعمال فقط والباقي يُحذف!',
          width - 100
        ),
    width / 2,
    headerBottomY + (isSquare ? 64 : 74),
    width - 100
  );

  const items = config.items.slice(0, 9);
  const posters = await Promise.all(items.map((item) => loadImageSmart(item.coverImage)));
  const pickSet = new Set(config.highlightedIndices);

  const gridTop = headerBottomY + (isSquare ? 98 : 112);
  const gridBottom = resolvedStyle.showFooter ? height - 134 : height - 60;
  const padX = 76;
  const gap = 16;
  const availW = width - padX * 2;
  const availH = Math.max(240, gridBottom - gridTop);

  const maxCellW = (availW - gap * 2) / 3;
  const maxCellH = (availH - gap * 2) / 3;
  const ratio = 0.74;
  let cellW = maxCellW;
  let cellH = cellW / ratio;
  if (cellH > maxCellH) {
    cellH = maxCellH;
    cellW = cellH * ratio;
  }

  const totalW = cellW * 3 + gap * 2;
  const totalH = cellH * 3 + gap * 2;
  const startX = (width - totalW) / 2;
  const startY = gridTop + Math.max(0, (availH - totalH) / 2);

  items.forEach((item, index) => {
    const col = index % 3;
    const row = Math.floor(index / 3);
    const cx = startX + (2 - col) * (cellW + gap);
    const cy = startY + row * (cellH + gap);
    const isPicked = isAnswer && pickSet.has(index);

    ctx.save();
    drawRoundedRect(ctx, cx, cy, cellW, cellH, cardRadius);
    ctx.clip();
    const img = posters[index];
    if (img) {
      drawImageCoverTop(ctx, img, cx, cy, cellW, cellH, 0.16);
    } else {
      ctx.fillStyle = '#1E222B';
      ctx.fillRect(cx, cy, cellW, cellH);
    }

    if (isAnswer && !isPicked) {
      ctx.fillStyle = 'rgba(16, 19, 24, 0.62)';
      ctx.fillRect(cx, cy, cellW, cellH);
    }

    if (config.showTitles) {
      const scrimH = Math.round(cellH * 0.44);
      const grad = ctx.createLinearGradient(0, cy + cellH - scrimH, 0, cy + cellH);
      grad.addColorStop(0, 'rgba(16, 19, 24, 0)');
      grad.addColorStop(0.55, 'rgba(16, 19, 24, 0.82)');
      grad.addColorStop(1, 'rgba(16, 19, 24, 0.96)');
      ctx.fillStyle = grad;
      ctx.fillRect(cx, cy + cellH - scrimH, cellW, scrimH);

      const { primary } = getDisplayTitle(item);
      ctx.font = `700 ${isSquare ? 15 : 17}px ${displayFont}`;
      ctx.fillStyle = isAnswer && !isPicked ? '#9297A2' : '#FFFFFF';
      fillTextCenteredExact(
        ctx,
        truncateTextToWidth(ctx, primary, cellW - 16),
        cx + cellW / 2,
        cy + cellH - 18,
        cellW - 16
      );
    }
    ctx.restore();

    ctx.strokeStyle = isPicked ? '#34D399' : palette.borderTint;
    ctx.lineWidth = isPicked ? 4 : 1.5;
    drawRoundedRect(ctx, cx, cy, cellW, cellH, cardRadius);
    ctx.stroke();

    if (config.showNumbers || isPicked) {
      ctx.save();
      drawRoundedRect(ctx, cx + 8, cy + 8, 32, 32, 9);
      ctx.fillStyle = isPicked ? '#10B981' : accentHex;
      ctx.fill();
      ctx.restore();

      ctx.font = `800 16px ${STUDIO_MONO_FONT_FAMILY}`;
      ctx.fillStyle = '#FFFFFF';
      fillTextCenteredExact(
        ctx,
        isPicked ? '✓' : String(index + 1),
        cx + 24,
        cy + 25
      );
    }
  });

  drawStudioFooter(ctx, width, height, {
    handle: config.brand.socialHandle,
    platforms: config.brand.socialPlatforms,
    style: resolvedStyle,
  });

  return canvasToPngResult(canvas);
}

async function renderThisOrThatSlide(
  config: ThisOrThatPuzzleConfig,
  role: PuzzleSlideRole
): Promise<RenderedImageResult> {
  const isAnswer = role === 'answer';
  const isStory = config.aspect === 'story_9x16';
  const isSquare = config.aspect === 'square_1x1';
  const { canvas, ctx, width, height } = createStudioCanvas(config.aspect);

  const resolvedStyle = await paintStudioBackground(ctx, width, height, config.theme, {
    useTextureImage: true,
    style: config.style,
  });
  const palette = STUDIO_THEME_PALETTES[resolvedStyle.theme] ?? STUDIO_THEME_PALETTES.crimson;
  const displayFont = getDisplayFontForPreset(resolvedStyle.fontPreset);
  const bodyFont = getBodyFontForPreset(resolvedStyle.fontPreset);
  const accentHex = resolvedStyle.accentHex || palette.accentHex;
  const cardRadius = Math.max(10, resolvedStyle.cardRadius);

  const headerBottomY = await drawStudioBrandHeader(
    ctx,
    width,
    config.brand.customLogoUrl,
    isSquare,
    resolvedStyle
  );

  ctx.textBaseline = 'middle';
  ctx.font = `800 ${isStory ? 44 : isSquare ? 34 : 38}px ${displayFont}`;
  ctx.fillStyle = '#FFFFFF';
  fillTextCenteredExact(
    ctx,
    truncateTextToWidth(ctx, config.title || 'تحدي: هذا أو ذاك؟', width - 100),
    width / 2,
    headerBottomY + (isSquare ? 24 : 30),
    width - 100
  );

  ctx.font = `600 ${isSquare ? 20 : 23}px ${bodyFont}`;
  ctx.fillStyle = isAnswer ? '#6EE7B7' : '#F2D27A';
  fillTextCenteredExact(
    ctx,
    isAnswer
      ? 'اختياراتنا في كل جولة ✓'
      : truncateTextToWidth(ctx, config.subtitle || 'اختر أنميك المفضل في كل جولة!', width - 100),
    width / 2,
    headerBottomY + (isSquare ? 62 : 72),
    width - 100
  );

  const matchups = config.matchups.slice(0, 4);
  const allImgs = await Promise.all(
    matchups.flatMap((m) => [loadImageSmart(m.animeA.coverImage), loadImageSmart(m.animeB.coverImage)])
  );

  const topY = headerBottomY + (isSquare ? 96 : 112);
  const bottomY = resolvedStyle.showFooter ? height - 134 : height - 60;
  const padX = 56;
  const availW = width - padX * 2;
  const availH = bottomY - topY;
  const gapY = matchups.length >= 4 ? 14 : 20;
  const rowH = (availH - gapY * Math.max(0, matchups.length - 1)) / Math.max(1, matchups.length);

  matchups.forEach((m, idx) => {
    const ry = topY + idx * (rowH + gapY);
    const halfW = (availW - 76) / 2;
    const imgA = allImgs[idx * 2];
    const imgB = allImgs[idx * 2 + 1];

    const drawHalf = (
      item: AnimeItem,
      img: HTMLImageElement | null,
      hx: number,
      accent: string,
      picked: boolean,
      dimmed: boolean
    ) => {
      ctx.save();
      drawRoundedRect(ctx, hx, ry, halfW, rowH, cardRadius);
      ctx.fillStyle = picked ? 'rgba(16, 185, 129, 0.16)' : palette.cardBg;
      ctx.fill();
      ctx.strokeStyle = picked ? '#34D399' : accent;
      ctx.lineWidth = picked ? 3 : 1.5;
      ctx.stroke();
      ctx.restore();

      const thumbH = rowH - 18;
      const thumbW = Math.round(thumbH * 0.72);
      const tx = hx + halfW - thumbW - 9;
      const ty = ry + 9;

      ctx.save();
      drawRoundedRect(ctx, tx, ty, thumbW, thumbH, 10);
      ctx.clip();
      if (img) {
        drawImageCoverTop(ctx, img, tx, ty, thumbW, thumbH, 0.16);
      } else {
        ctx.fillStyle = '#252A35';
        ctx.fillRect(tx, ty, thumbW, thumbH);
      }
      if (dimmed) {
        ctx.fillStyle = 'rgba(16, 19, 24, 0.55)';
        ctx.fillRect(tx, ty, thumbW, thumbH);
      }
      ctx.restore();

      const textRight = tx - 14;
      const textMaxW = Math.max(60, textRight - (hx + 12));
      const { primary } = getDisplayTitle(item);
      ctx.font = `700 ${isSquare ? 18 : 21}px ${displayFont}`;
      ctx.fillStyle = dimmed ? '#9297A2' : '#FFFFFF';
      const lines = wrapTextLines(ctx, primary, textMaxW, 2);
      const baseLY = ry + rowH / 2 - (lines.length === 2 ? 12 : 0);
      lines.forEach((l, li) => {
        fillTextRightExact(ctx, l, textRight, baseLY + li * 26, textMaxW);
      });
    };

    const pickA = isAnswer && m.creatorPick === 'A';
    const pickB = isAnswer && m.creatorPick === 'B';
    const dimA = isAnswer && m.creatorPick === 'B';
    const dimB = isAnswer && m.creatorPick === 'A';

    drawHalf(m.animeA, imgA, width - padX - halfW, hexToRgba(accentHex, 0.55), pickA, dimA);
    drawHalf(m.animeB, imgB, padX, hexToRgba(palette.secondaryHex, 0.55), pickB, dimB);

    const cy = ry + rowH / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(width / 2, cy, 26, 0, Math.PI * 2);
    ctx.fillStyle = '#101318';
    ctx.fill();
    ctx.strokeStyle = '#F2D27A';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    ctx.font = `800 18px ${STUDIO_MONO_FONT_FAMILY}`;
    ctx.fillStyle = palette.badgeTextHex || '#FF8AB5';
    fillTextCenteredExact(ctx, `${idx + 1}`, width / 2, cy + 1);
  });

  drawStudioFooter(ctx, width, height, {
    handle: config.brand.socialHandle,
    platforms: config.brand.socialPlatforms,
    style: resolvedStyle,
  });

  return canvasToPngResult(canvas);
}

async function renderTournamentBracketSlide(
  config: TournamentBracketPuzzleConfig,
  role: PuzzleSlideRole
): Promise<RenderedImageResult> {
  const isAnswer = role === 'answer';
  const isStory = config.aspect === 'story_9x16';
  const isSquare = config.aspect === 'square_1x1';
  const { canvas, ctx, width, height } = createStudioCanvas(config.aspect);

  const resolvedStyle = await paintStudioBackground(ctx, width, height, config.theme, {
    useTextureImage: true,
    accentHex: isAnswer ? 'rgba(52, 211, 153, 0.78)' : undefined,
    style: config.style,
  });
  const palette = STUDIO_THEME_PALETTES[resolvedStyle.theme] ?? STUDIO_THEME_PALETTES.crimson;
  const displayFont = getDisplayFontForPreset(resolvedStyle.fontPreset);
  const bodyFont = getBodyFontForPreset(resolvedStyle.fontPreset);
  const accentHex = resolvedStyle.accentHex || palette.accentHex;
  const cardRadius = Math.max(8, Math.min(18, resolvedStyle.cardRadius));

  const headerBottomY = await drawStudioBrandHeader(
    ctx,
    width,
    config.brand.customLogoUrl,
    isSquare,
    resolvedStyle
  );

  const badgeY = headerBottomY + (isSquare ? 16 : 22);
  drawSlideBadge(
    ctx,
    isAnswer ? 'شجرة البطولة + البطل المتوّج 🏆' : `بطولة خروج المغلوب · ${config.size} أنمي`,
    width / 2,
    badgeY,
    isAnswer,
    accentHex,
    displayFont
  );

  ctx.textBaseline = 'middle';
  ctx.font = `800 ${isStory ? 42 : isSquare ? 32 : 36}px ${displayFont}`;
  ctx.fillStyle = '#FFFFFF';
  fillTextCenteredExact(
    ctx,
    truncateTextToWidth(ctx, config.title || 'بطولة الأنمي الكبرى', width - 100),
    width / 2,
    badgeY + (isSquare ? 48 : 56),
    width - 100
  );

  ctx.font = `600 ${isSquare ? 18 : 20}px ${bodyFont}`;
  ctx.fillStyle = '#F2D27A';
  fillTextCenteredExact(
    ctx,
    truncateTextToWidth(
      ctx,
      isAnswer
        ? `البطل: ${config.items[config.championSlot] ? getDisplayTitle(config.items[config.championSlot]).primary : ''}`
        : config.subtitle || 'من يتأهل للنهائي ويفوز باللقب؟',
      width - 100
    ),
    width / 2,
    badgeY + (isSquare ? 82 : 94),
    width - 100
  );

  const count = config.size;
  const items = config.items.slice(0, count);
  const imgs = await Promise.all(items.map((it) => loadImageSmart(it.coverImage)));

  const topY = badgeY + (isSquare ? 110 : 126);
  const bottomY = resolvedStyle.showFooter ? height - 132 : height - 56;
  const availH = Math.max(420, bottomY - topY);
  const padX = 36;
  const availW = width - padX * 2;
  const halfItems = count / 2; // 4 for 8-team, 8 for 16-team

  const centerColW = isStory ? 196 : 186;
  const seedCardW = count === 16 ? 192 : 244;
  const innerNodeW = count === 16 ? 104 : 138;
  const wingW = (availW - centerColW - 24) / 2;

  const drawMiniNode = (
    slotIdx: number | null,
    x: number,
    y: number,
    w: number,
    h: number,
    highlighted: boolean,
    withPoster: boolean
  ) => {
    const item = slotIdx !== null && slotIdx >= 0 ? items[slotIdx] : undefined;
    const img = slotIdx !== null && slotIdx >= 0 ? imgs[slotIdx] : undefined;

    ctx.save();
    drawRoundedRect(ctx, x, y, w, h, Math.min(cardRadius, 12));
    ctx.fillStyle = highlighted ? 'rgba(16, 185, 129, 0.22)' : palette.cardBg;
    ctx.fill();
    ctx.strokeStyle = highlighted
      ? '#34D399'
      : item
        ? hexToRgba(palette.secondaryHex, 0.42)
        : 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = highlighted ? 2.5 : 1.25;
    ctx.stroke();
    ctx.restore();

    if (!item || (slotIdx === null)) {
      ctx.font = `800 18px ${STUDIO_MONO_FONT_FAMILY}`;
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      fillTextCenteredExact(ctx, '؟', x + w / 2, y + h / 2 + 1);
      return;
    }

    if (withPoster && h >= 44) {
      const thumbH = h - 10;
      const thumbW = Math.round(thumbH * 0.72);
      const tx = x + w - thumbW - 5;
      const ty = y + 5;
      ctx.save();
      drawRoundedRect(ctx, tx, ty, thumbW, thumbH, 6);
      ctx.clip();
      if (img) {
        drawImageCoverTop(ctx, img, tx, ty, thumbW, thumbH, 0.16);
      } else {
        ctx.fillStyle = '#242935';
        ctx.fillRect(tx, ty, thumbW, thumbH);
      }
      ctx.restore();

      const maxTW = Math.max(40, tx - x - 12);
      ctx.font = `700 ${count === 16 ? 13 : 16}px ${displayFont}`;
      ctx.fillStyle = '#FFFFFF';
      fillTextRightExact(
        ctx,
        truncateTextToWidth(ctx, getDisplayTitle(item).primary, maxTW),
        tx - 7,
        y + h / 2 + 1,
        maxTW
      );
    } else {
      ctx.font = `700 ${count === 16 ? 12 : 14}px ${displayFont}`;
      ctx.fillStyle = highlighted ? '#A7F3D0' : '#FFFFFF';
      fillTextCenteredExact(
        ctx,
        truncateTextToWidth(ctx, getDisplayTitle(item).primary, w - 12),
        x + w / 2,
        y + h / 2 + 1,
        w - 10
      );
    }
  };

  const drawConnector = (x1: number, y1: number, x2: number, y2: number, active: boolean) => {
    const midX = (x1 + x2) / 2;
    ctx.save();
    ctx.strokeStyle = active ? '#34D399' : 'rgba(212, 175, 55, 0.28)';
    ctx.lineWidth = active ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(midX, y1);
    ctx.lineTo(midX, y2);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  };

  const renderWing = (isRightWing: boolean) => {
    const slotOffset = isRightWing ? halfItems : 0;
    const r1Gap = count === 16 ? 10 : 18;
    const r1H = Math.min(count === 16 ? 78 : 118, (availH - r1Gap * (halfItems - 1)) / halfItems);
    const totalR1H = halfItems * r1H + (halfItems - 1) * r1Gap;
    const startR1Y = topY + (availH - totalR1H) / 2;

    const r1X = isRightWing ? width - padX - seedCardW : padX;
    const r1Centers: number[] = [];

    for (let i = 0; i < halfItems; i++) {
      const slot = slotOffset + i;
      const cy = startR1Y + i * (r1H + r1Gap);
      r1Centers.push(cy + r1H / 2);
      const isWinner = isAnswer && config.round1Winners.includes(slot);
      drawMiniNode(slot, r1X, cy, seedCardW, r1H, isWinner, true);
    }

    // Round 2 column (Quarterfinals for 16, Semifinals for 8)
    const r2Count = halfItems / 2; // 2 for 8-team, 4 for 16-team
    const r2Offset = isRightWing ? r2Count : 0;
    const r2H = Math.min(64, r1H * 0.9);
    const stepX = (wingW - seedCardW) / (count === 16 ? 2 : 1.05);
    const r2X = isRightWing
      ? r1X - innerNodeW - Math.max(12, stepX - innerNodeW)
      : r1X + seedCardW + Math.max(12, stepX - innerNodeW);

    const r2Centers: number[] = [];
    for (let i = 0; i < r2Count; i++) {
      const midY = (r1Centers[i * 2] + r1Centers[i * 2 + 1]) / 2;
      r2Centers.push(midY);
      const winSlot = isAnswer ? (config.round1Winners[r2Offset + i] ?? null) : null;
      const advancesR2 = isAnswer && winSlot !== null && config.round2Winners.includes(winSlot);
      drawMiniNode(winSlot, r2X, midY - r2H / 2, innerNodeW, r2H, advancesR2, false);

      const xFrom = isRightWing ? r1X : r1X + seedCardW;
      const xTo = isRightWing ? r2X + innerNodeW : r2X;
      drawConnector(xFrom, r1Centers[i * 2], xTo, midY, isAnswer && config.round1Winners[r2Offset + i] === slotOffset + i * 2);
      drawConnector(xFrom, r1Centers[i * 2 + 1], xTo, midY, isAnswer && config.round1Winners[r2Offset + i] === slotOffset + i * 2 + 1);
    }

    if (count === 16) {
      // Extra SF column for 16-team bracket
      const r3Count = 2;
      const r3Offset = isRightWing ? 2 : 0;
      const r3X = isRightWing
        ? r2X - innerNodeW - 14
        : r2X + innerNodeW + 14;
      const r3Centers: number[] = [];
      for (let i = 0; i < r3Count; i++) {
        const midY = (r2Centers[i * 2] + r2Centers[i * 2 + 1]) / 2;
        r3Centers.push(midY);
        const winSlot = isAnswer ? (config.round2Winners[r3Offset + i] ?? null) : null;
        const advancesR3 = isAnswer && winSlot !== null && config.round3Winners.includes(winSlot);
        drawMiniNode(winSlot, r3X, midY - 26, innerNodeW, 52, advancesR3, false);

        const xFrom = isRightWing ? r2X : r2X + innerNodeW;
        const xTo = isRightWing ? r3X + innerNodeW : r3X;
        drawConnector(xFrom, r2Centers[i * 2], xTo, midY, isAnswer && winSlot === config.round1Winners[r2Offset + i * 2]);
        drawConnector(xFrom, r2Centers[i * 2 + 1], xTo, midY, isAnswer && winSlot === config.round1Winners[r2Offset + i * 2 + 1]);
      }

      // Wing finalist -> center trophy
      const finalY = (r3Centers[0] + r3Centers[1]) / 2;
      const winFinalist = isAnswer ? (config.round3Winners[isRightWing ? 1 : 0] ?? null) : null;
      const edgeX = isRightWing ? r3X : r3X + innerNodeW;
      const centerX = isRightWing ? width / 2 + centerColW / 2 - 8 : width / 2 - centerColW / 2 + 8;
      drawConnector(edgeX, r3Centers[0], centerX, finalY, isAnswer && winFinalist !== null);
      drawConnector(edgeX, r3Centers[1], centerX, finalY, isAnswer && winFinalist !== null);
    } else {
      const centerY = topY + availH / 2;
      const finalistSlot = isAnswer ? (config.round2Winners[isRightWing ? 1 : 0] ?? null) : null;
      const edgeX = isRightWing ? r2X : r2X + innerNodeW;
      const centerEdge = isRightWing ? width / 2 + centerColW / 2 - 6 : width / 2 - centerColW / 2 + 6;
      drawConnector(edgeX, r2Centers[0], centerEdge, centerY, isAnswer && finalistSlot !== null && finalistSlot === config.round1Winners[r2Offset]);
      drawConnector(edgeX, r2Centers[1], centerEdge, centerY, isAnswer && finalistSlot !== null && finalistSlot === config.round1Winners[r2Offset + 1]);
    }
  };

  renderWing(false);
  renderWing(true);

  // Center Trophy / Champion Node
  const champBoxW = centerColW - 12;
  const champBoxH = isStory ? 280 : 250;
  const champX = (width - champBoxW) / 2;
  const champY = topY + (availH - champBoxH) / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
  ctx.shadowBlur = 26;
  drawRoundedRect(ctx, champX, champY, champBoxW, champBoxH, cardRadius + 4);
  ctx.fillStyle = isAnswer ? 'rgba(16, 185, 129, 0.22)' : palette.cardBg;
  ctx.fill();
  ctx.strokeStyle = isAnswer ? '#34D399' : '#F2D27A';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  if (isAnswer && items[config.championSlot]) {
    const champ = items[config.championSlot];
    const cImg = imgs[config.championSlot];
    const pW = champBoxW - 34;
    const pH = champBoxH - 92;
    const px = champX + 17;
    const py = champY + 42;

    ctx.font = `800 17px ${displayFont}`;
    ctx.fillStyle = '#F2D27A';
    fillTextCenteredExact(ctx, '🏆 البطل', width / 2, champY + 22);

    ctx.save();
    drawRoundedRect(ctx, px, py, pW, pH, 10);
    ctx.clip();
    if (cImg) {
      drawImageCoverTop(ctx, cImg, px, py, pW, pH, 0.16);
    } else {
      ctx.fillStyle = '#1E222B';
      ctx.fillRect(px, py, pW, pH);
    }
    ctx.restore();

    ctx.font = `800 17px ${displayFont}`;
    ctx.fillStyle = '#FFFFFF';
    fillTextCenteredExact(
      ctx,
      truncateTextToWidth(ctx, getDisplayTitle(champ).primary, champBoxW - 20),
      width / 2,
      champY + champBoxH - 22,
      champBoxW - 18
    );
  } else {
    ctx.font = `700 58px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    fillTextCenteredExact(ctx, '🏆', width / 2, champY + champBoxH * 0.42);
    ctx.font = `800 22px ${displayFont}`;
    ctx.fillStyle = '#F2D27A';
    fillTextCenteredExact(ctx, 'البطل؟', width / 2, champY + champBoxH * 0.72);
  }

  drawStudioFooter(ctx, width, height, {
    handle: config.brand.socialHandle,
    platforms: config.brand.socialPlatforms,
    style: resolvedStyle,
  });

  return canvasToPngResult(canvas);
}

async function renderTriviaQuizSlide(
  config: TriviaQuizPuzzleConfig,
  role: PuzzleSlideRole
): Promise<RenderedImageResult> {
  const isAnswer = role === 'answer';
  const isStory = config.aspect === 'story_9x16';
  const isSquare = config.aspect === 'square_1x1';
  const { canvas, ctx, width, height } = createStudioCanvas(config.aspect);

  const resolvedStyle = await paintStudioBackground(ctx, width, height, config.theme, {
    useTextureImage: true,
    accentHex: isAnswer ? 'rgba(52, 211, 153, 0.75)' : undefined,
    style: config.style,
  });
  const palette = STUDIO_THEME_PALETTES[resolvedStyle.theme] ?? STUDIO_THEME_PALETTES.crimson;
  const displayFont = getDisplayFontForPreset(resolvedStyle.fontPreset);
  const bodyFont = getBodyFontForPreset(resolvedStyle.fontPreset);
  const accentHex = resolvedStyle.accentHex || palette.accentHex;
  const cardRadius = Math.max(10, resolvedStyle.cardRadius);

  const headerBottomY = await drawStudioBrandHeader(
    ctx,
    width,
    config.brand.customLogoUrl,
    isSquare,
    resolvedStyle
  );

  const badgeY = headerBottomY + (isSquare ? 18 : 26);
  const modeLabel = config.mode === 'true_false' ? 'صح أم خطأ' : 'اختيار من متعدد';
  drawSlideBadge(
    ctx,
    isAnswer ? 'الإجابة والشرح ✓' : `اختبار معلومات الأنمي · ${modeLabel}`,
    width / 2,
    badgeY,
    isAnswer,
    accentHex,
    displayFont
  );

  const padX = 64;
  const contentW = width - padX * 2;
  let cursorY = badgeY + (isSquare ? 46 : 56);

  const showPoster = Boolean(config.anime?.coverImage) && (isAnswer || config.showPosterOnQuestion);
  const posterImg = showPoster && config.anime ? await loadImageSmart(config.anime.coverImage) : null;

  // Question Panel (with optional poster inset)
  const qBoxH = isStory ? 310 : isSquare ? 220 : 265;
  ctx.save();
  drawRoundedRect(ctx, padX, cursorY, contentW, qBoxH, cardRadius + 4);
  ctx.fillStyle = palette.cardBg;
  ctx.fill();
  ctx.strokeStyle = isAnswer ? 'rgba(52, 211, 153, 0.5)' : palette.borderTint;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  let qTextRight = padX + contentW - 28;
  let qTextMaxW = contentW - 56;

  if (posterImg) {
    const pH = qBoxH - 32;
    const pW = Math.round(pH * 0.72);
    const pX = padX + 18;
    const pY = cursorY + 16;

    ctx.save();
    drawRoundedRect(ctx, pX, pY, pW, pH, 12);
    ctx.clip();
    drawImageCoverTop(ctx, posterImg, pX, pY, pW, pH, 0.16);
    ctx.restore();

    ctx.strokeStyle = hexToRgba(palette.secondaryHex, 0.5);
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, pX, pY, pW, pH, 12);
    ctx.stroke();

    qTextMaxW = contentW - pW - 72;
    qTextRight = padX + contentW - 28;
  }

  ctx.textBaseline = 'middle';
  ctx.font = `700 20px ${displayFont}`;
  ctx.fillStyle = '#F2D27A';
  if (posterImg) {
    fillTextRightExact(
      ctx,
      `مستوى السؤال: ${config.difficultyLabel || 'متوسط'}`,
      qTextRight,
      cursorY + 34,
      qTextMaxW
    );
  } else {
    fillTextCenteredExact(
      ctx,
      `مستوى السؤال: ${config.difficultyLabel || 'متوسط'}`,
      width / 2,
      cursorY + 34,
      qTextMaxW
    );
  }

  ctx.font = `800 ${isSquare ? 28 : 34}px ${displayFont}`;
  ctx.fillStyle = '#FFFFFF';
  const qLines = wrapTextLines(ctx, config.question, qTextMaxW, 4);
  const qStep = isSquare ? 38 : 44;
  const qStartY = cursorY + Math.max(84, (qBoxH + 24 - qLines.length * qStep) / 2);
  qLines.forEach((line, idx) => {
    if (posterImg) {
      fillTextRightExact(ctx, line, qTextRight, qStartY + idx * qStep, qTextMaxW);
    } else {
      fillTextCenteredExact(ctx, line, width / 2, qStartY + idx * qStep, qTextMaxW);
    }
  });

  cursorY += qBoxH + 26;
  const bottomLimit = resolvedStyle.showFooter ? height - 134 : height - 56;
  const expReserveH = isAnswer && config.explanation.trim() ? 136 : 0;
  const optionsAreaH = Math.max(180, bottomLimit - cursorY - expReserveH - 16);

  if (config.mode === 'true_false') {
    const opts = config.options.slice(0, 2);
    const gap = 24;
    const cardW = (contentW - gap) / 2;
    const cardH = Math.min(isStory ? 280 : 230, optionsAreaH);
    const cardY = cursorY + (optionsAreaH - cardH) / 2;

    opts.forEach((optLabel, idx) => {
      // RTL: True (0) on right, False (1) on left
      const cx = idx === 0 ? width - padX - cardW : padX;
      const isCorrect = idx === config.correctIndex;
      const isWinnerShown = isAnswer && isCorrect;
      const isDimmed = isAnswer && !isCorrect;

      const baseAccent = idx === 0 ? '#10B981' : '#F43F5E';

      ctx.save();
      drawRoundedRect(ctx, cx, cardY, cardW, cardH, cardRadius + 4);
      ctx.fillStyle = isWinnerShown
        ? 'rgba(16, 185, 129, 0.24)'
        : isDimmed
          ? 'rgba(20, 23, 30, 0.7)'
          : hexToRgba(baseAccent, 0.14);
      ctx.fill();
      ctx.strokeStyle = isWinnerShown
        ? '#34D399'
        : isDimmed
          ? 'rgba(255,255,255,0.1)'
          : hexToRgba(baseAccent, 0.65);
      ctx.lineWidth = isWinnerShown ? 4 : 2;
      ctx.stroke();
      ctx.restore();

      ctx.font = `900 ${isSquare ? 40 : 48}px ${displayFont}`;
      ctx.fillStyle = isDimmed ? '#6B7280' : isWinnerShown ? '#6EE7B7' : '#FFFFFF';
      fillTextCenteredExact(ctx, optLabel, cx + cardW / 2, cardY + cardH / 2, cardW - 36);
    });
  } else {
    const opts = config.options.slice(0, 4);
    const letters = ['A', 'B', 'C', 'D'];
    const gapY = 14;
    const rowH = Math.min(isStory ? 124 : 96, (optionsAreaH - gapY * Math.max(0, opts.length - 1)) / Math.max(1, opts.length));
    const totalH = opts.length * rowH + Math.max(0, opts.length - 1) * gapY;
    const startOY = cursorY + (optionsAreaH - totalH) / 2;

    opts.forEach((optText, idx) => {
      const oy = startOY + idx * (rowH + gapY);
      const isCorrect = idx === config.correctIndex;
      const isWinner = isAnswer && isCorrect;
      const isDimmed = isAnswer && !isCorrect;

      ctx.save();
      drawRoundedRect(ctx, padX, oy, contentW, rowH, cardRadius);
      ctx.fillStyle = isWinner
        ? 'rgba(16, 185, 129, 0.22)'
        : isDimmed
          ? 'rgba(20, 23, 30, 0.65)'
          : palette.cardBg;
      ctx.fill();
      ctx.strokeStyle = isWinner
        ? '#34D399'
        : isDimmed
          ? 'rgba(255,255,255,0.08)'
          : palette.borderTint;
      ctx.lineWidth = isWinner ? 3 : 1.5;
      ctx.stroke();
      ctx.restore();

      // Letter badge on RTL right
      const lSize = Math.min(54, rowH - 20);
      const lX = padX + contentW - lSize - 16;
      const lY = oy + (rowH - lSize) / 2;
      ctx.save();
      drawRoundedRect(ctx, lX, lY, lSize, lSize, 12);
      ctx.fillStyle = isWinner ? '#10B981' : isDimmed ? 'rgba(255,255,255,0.08)' : accentHex;
      ctx.fill();
      ctx.restore();

      ctx.font = `800 22px ${STUDIO_MONO_FONT_FAMILY}`;
      ctx.fillStyle = '#FFFFFF';
      fillTextCenteredExact(ctx, letters[idx] || String(idx + 1), lX + lSize / 2, lY + lSize / 2 + 1);

      const textRight = lX - 18;
      const textMaxW = textRight - (padX + 20);
      ctx.font = `700 ${isSquare ? 22 : 25}px ${bodyFont}`;
      ctx.fillStyle = isDimmed ? '#9297A2' : '#FFFFFF';
      fillTextRightExact(
        ctx,
        truncateTextToWidth(ctx, optText, textMaxW),
        textRight,
        oy + rowH / 2 + 1,
        textMaxW
      );
    });
  }

  if (isAnswer && config.explanation.trim()) {
    const expH = 122;
    const expY = bottomLimit - expH;
    ctx.save();
    drawRoundedRect(ctx, padX, expY, contentW, expH, cardRadius);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
    ctx.lineWidth = 1.75;
    ctx.stroke();
    ctx.restore();

    ctx.font = `700 21px ${bodyFont}`;
    ctx.fillStyle = '#FFFFFF';
    const expLines = wrapTextLines(ctx, config.explanation, contentW - 48, 3);
    const startEY = expY + (expLines.length === 1 ? 61 : expLines.length === 2 ? 44 : 28);
    expLines.forEach((el, i) => {
      fillTextCenteredExact(ctx, el, width / 2, startEY + i * 32, contentW - 48);
    });
  }

  drawStudioFooter(ctx, width, height, {
    handle: config.brand.socialHandle,
    platforms: config.brand.socialPlatforms,
    style: resolvedStyle,
  });

  return canvasToPngResult(canvas);
}

export async function renderPuzzleSlideCanvas(
  config: PuzzleRenderConfig,
  role: PuzzleSlideRole
): Promise<RenderedImageResult> {
  await ensureStudioFontsLoaded();
  if (config.kind === 'poster_guess') {
    return renderPosterGuessSlide(config, role);
  }
  if (config.kind === 'clue_riddle') {
    return renderClueRiddleSlide(config, role);
  }
  if (config.kind === 'odd_one_out') {
    return renderOddOneOutSlide(config, role);
  }
  if (config.kind === 'bingo_3x3') {
    return renderBingo3x3Slide(config, role);
  }
  if (config.kind === 'tournament_bracket') {
    return renderTournamentBracketSlide(config, role);
  }
  if (config.kind === 'trivia_quiz') {
    return renderTriviaQuizSlide(config, role);
  }
  return renderThisOrThatSlide(config, role);
}

export async function renderPairedPuzzleCanvases(
  config: PuzzleRenderConfig
): Promise<PairedPuzzleRenderResult> {
  const [question, answer] = await Promise.all([
    renderPuzzleSlideCanvas(config, 'question'),
    renderPuzzleSlideCanvas(config, 'answer'),
  ]);
  return { question, answer };
}
