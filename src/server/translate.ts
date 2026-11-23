import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export type TranslateTarget = 'title' | 'synopsis' | 'both';

export interface TranslateAnimeInput {
  target: TranslateTarget;
  title?: string | null;
  nativeTitle?: string | null;
  description?: string | null;
  genres?: string[];
}

export interface TranslateAnimeResult {
  arabicTitle?: string;
  arabicSynopsis?: string;
}

export class TranslateServiceError extends Error {
  status: number;

  constructor(message: string, status = 500) {
    super(message);
    this.name = 'TranslateServiceError';
    this.status = status;
  }
}

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;
const translationCache = new Map<string, TranslateAnimeResult>();

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new TranslateServiceError(
      'مفتاح Gemini API غير مُعد على الخادم. يرجى إضافته في Settings > Secrets.',
      503
    );
  }
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

function stripResidualHtml(text: string): string {
  return text
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function isQuotaOrRateLimitError(err: unknown): boolean {
  const lower = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    lower.includes('resource_exhausted') ||
    lower.includes('429') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  );
}

function isHighDemandOrUnavailableError(err: unknown): boolean {
  const lower = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded')
  );
}

function isTransientOrFallbackableError(err: unknown): boolean {
  const lower = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    isQuotaOrRateLimitError(err) ||
    isHighDemandOrUnavailableError(err) ||
    lower.includes('500') ||
    lower.includes('404') ||
    lower.includes('not_found') ||
    lower.includes('timeout') ||
    lower.includes('fetch')
  );
}

function mapGeminiError(err: unknown): TranslateServiceError {
  if (err instanceof TranslateServiceError) return err;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  console.error('[translate] Gemini API error:', msg);

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('403') ||
    lower.includes('api key not valid')
  ) {
    return new TranslateServiceError(
      'تعذر التحقق من مفتاح Gemini API. يرجى التحقق من المفتاح في لوحة Settings > Secrets.',
      403
    );
  }
  if (isHighDemandOrUnavailableError(err)) {
    return new TranslateServiceError(
      'تشهد خدمة الترجمة ضغطًا مؤقتًا حاليًا (503). يرجى إعادة المحاولة بعد ثوانٍ قليلة.',
      503
    );
  }
  if (isQuotaOrRateLimitError(err)) {
    return new TranslateServiceError(
      'تم استنفاد حد الاستخدام المتاح حاليًا لمفتاح Gemini API. حاول مجددًا بعد لحظات أو اختر مفتاحًا بحصة أعلى من Settings > Secrets.',
      429
    );
  }
  return new TranslateServiceError(
    'تعذر إتمام الترجمة التلقائية حاليًا. يرجى المحاولة مرة أخرى.',
    502
  );
}

async function callTranslationModel(
  ai: GoogleGenAI,
  model: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite',
  prompt: string,
  properties: Record<string, { type: Type; description: string }>
): Promise<string> {
  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      systemInstruction:
        'Translate anime metadata accurately into Modern Standard Arabic tailored for anime fans. Return only the requested JSON object without commentary or quotes around titles.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties,
      },
      ...(model === 'gemini-4-hydrogen'
        ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
        : {}),
    },
  });

  return (response.text ?? '{}').trim();
}

export async function translateAnimeMetadataToArabic(
  input: TranslateAnimeInput
): Promise<TranslateAnimeResult> {
  const cleanTitle = input.title?.trim() ?? '';
  const cleanNative = input.nativeTitle?.trim() ?? '';
  const cleanDescription = stripResidualHtml(input.description ?? '');
  const genresText = (input.genres ?? []).slice(0, 6).join(', ');

  if (input.target === 'title' && !cleanTitle) {
    throw new TranslateServiceError('لا يوجد اسم مصدر لترجمته.', 400);
  }
  if (input.target === 'synopsis' && !cleanDescription) {
    throw new TranslateServiceError('لا تتوفر نبذة قصة مصدرية لترجمتها.', 400);
  }
  if (input.target === 'both' && !cleanTitle && !cleanDescription) {
    throw new TranslateServiceError('لا توجد بيانات مصدرية لترجمتها.', 400);
  }

  const cacheKey = `${input.target}::${cleanTitle}::${cleanDescription.slice(0, 500)}`;
  const cached = translationCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const ai = getGeminiClient();

  const properties: Record<string, { type: Type; description: string }> = {};
  const promptLines: string[] = [
    'أنت محرر ومترجم متخصص في الأنمي لمنصة «OtakuFlQma – أوتاكو في القمة».',
    'المطلوب ترجمة البيانات التالية إلى عربية فصحى سلسة وجذابة ومناسبة لبوسترات الأنمي، مع احترام الأسماء والعبارات الشهيرة دون تحريف وبأسلوب تحريري احترافي موجز.',
  ];

  if (genresText) {
    promptLines.push(`التصنيفات: ${genresText}`);
  }

  const wantTitle = (input.target === 'title' || input.target === 'both') && Boolean(cleanTitle);
  const wantSynopsis =
    (input.target === 'synopsis' || input.target === 'both') && Boolean(cleanDescription);

  if (wantTitle) {
    properties.arabicTitle = {
      type: Type.STRING,
      description:
        'Arabic localized anime title, concise, natural, without surrounding quotes or extra notes.',
    };
    promptLines.push(`الاسم الأصلي (إنجليزي/روماجي): ${cleanTitle.slice(0, 300)}`);
    if (cleanNative) {
      promptLines.push(`الاسم الياباني المرجعي: ${cleanNative.slice(0, 200)}`);
    }
  }

  if (wantSynopsis) {
    properties.arabicSynopsis = {
      type: Type.STRING,
      description:
        'Clean, engaging Arabic synopsis translation under 1100 characters, preserving story tone and avoiding source notes or spoilers.',
    };
    promptLines.push(`النبذة الأصلية:\n${cleanDescription.slice(0, 3000)}`);
  }

  const prompt = promptLines.join('\n\n');

  const attempts: Array<{
    model: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';
    delayMs: number;
  }> = [
    { model: 'gemini-4-hydrogen', delayMs: 0 },
    { model: 'gemini-3.1-flash-lite', delayMs: 800 },
    { model: 'gemini-3.1-flash-lite', delayMs: 1800 },
    { model: 'gemini-4-hydrogen', delayMs: 2600 },
  ];

  let rawJson: string | null = null;
  let lastError: unknown = null;

  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await new Promise((r) => setTimeout(r, attempt.delayMs));
    }
    try {
      rawJson = await callTranslationModel(ai, attempt.model, prompt, properties);
      break;
    } catch (err) {
      lastError = err;
      if (!isTransientOrFallbackableError(err)) {
        throw mapGeminiError(err);
      }
    }
  }

  if (rawJson === null) {
    throw mapGeminiError(lastError);
  }

  try {
    const parsed = JSON.parse(rawJson) as {
      arabicTitle?: unknown;
      arabicSynopsis?: unknown;
    };

    const result: TranslateAnimeResult = {};
    if (wantTitle && typeof parsed.arabicTitle === 'string' && parsed.arabicTitle.trim()) {
      result.arabicTitle = parsed.arabicTitle.trim().slice(0, 200);
    }
    if (wantSynopsis && typeof parsed.arabicSynopsis === 'string' && parsed.arabicSynopsis.trim()) {
      result.arabicSynopsis = parsed.arabicSynopsis.trim().slice(0, 1200);
    }

    if ((wantTitle && !result.arabicTitle) || (wantSynopsis && !result.arabicSynopsis)) {
      throw new TranslateServiceError('لم تُعد خدمة الترجمة نصًا صالحًا، يرجى المحاولة مرة أخرى.', 502);
    }

    translationCache.set(cacheKey, result);
    return result;
  } catch (err) {
    throw mapGeminiError(err);
  }
}
