import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import type { PortfolioData } from './src/types/portfolio.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface AiGatewayConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
}

function isSafeGatewayBaseUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.startsWith('169.254.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return null;
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

function getAiGatewayConfig(): AiGatewayConfig | null {
  const apiKey = (process.env.AI_GATEWAY_API_KEY || '').trim();
  const rawBaseUrl = (process.env.AI_GATEWAY_BASE_URL || '').trim();
  const model = (process.env.AI_GATEWAY_MODEL || 'gemini-3.5-flash-lite').trim();
  if (!apiKey || !rawBaseUrl || !model) {
    return null;
  }
  const safeBaseUrl = isSafeGatewayBaseUrl(rawBaseUrl);
  if (!safeBaseUrl) {
    console.warn('Ignoring invalid or restricted AI_GATEWAY_BASE_URL.');
    return null;
  }
  return {
    apiKey,
    baseUrl: safeBaseUrl,
    model,
  };
}

function getGroqConfig(): AiGatewayConfig | null {
  const apiKey = (process.env.GROQ_API_KEY || process.env.groq_api_key || '').trim();
  const model = (process.env.GROQ_MODEL || 'llama-3.3-70b-versatile').trim();
  if (!apiKey) {
    return null;
  }
  return {
    apiKey,
    baseUrl: 'https://api.groq.com/openai/v1',
    model,
  };
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.gemini_api_key ||
    process.env.GOOGLE_API_KEY ||
    ''
  ).trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function queryOpenAiCompatibleChat(
  providerConfig: AiGatewayConfig,
  providerLabel: string,
  systemInstruction: string,
  history: { role: 'user' | 'model'; text: string }[],
  question: string
): Promise<string> {
  const endpoint = providerConfig.baseUrl.endsWith('/chat/completions')
    ? providerConfig.baseUrl
    : `${providerConfig.baseUrl}/chat/completions`;

  const messages = [
    { role: 'system', content: systemInstruction },
    ...history.map((turn) => ({
      role: turn.role === 'model' ? 'assistant' : 'user',
      content: turn.text.slice(0, 2000),
    })),
    { role: 'user', content: question },
  ];

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${providerConfig.apiKey}`,
    },
    body: JSON.stringify({
      model: providerConfig.model,
      messages,
      stream: false,
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(
      `${providerLabel} responded with ${response.status}${errorText ? `: ${errorText.slice(0, 200)}` : ''}`
    );
  }

  const data = (await response.json()) as {
    choices?: Array<{
      message?: { content?: string | Array<{ text?: string }> };
      text?: string;
    }>;
  };

  const firstChoice = data.choices?.[0];
  const rawContent = firstChoice?.message?.content;
  if (typeof rawContent === 'string') {
    return rawContent.trim();
  }
  if (Array.isArray(rawContent)) {
    return rawContent
      .map((part) => part?.text ?? '')
      .join('')
      .trim();
  }
  if (typeof firstChoice?.text === 'string') {
    return firstChoice.text.trim();
  }
  return '';
}

function buildGroundedSystemInstruction(portfolio: PortfolioData): string {
  const customDescription = (portfolio.profile?.aiDescription || '').trim().slice(0, 500);
  const customInstructions = (portfolio.profile?.aiInstructions || '').trim().slice(0, 1500);
  const sanitizedPortfolio: PortfolioData = {
    ...portfolio,
    profile: {
      ...portfolio.profile,
      avatarUrl: portfolio.profile?.avatarUrl ? '[configured]' : '',
    },
    projects: (portfolio.projects || []).map((proj) => ({
      ...proj,
      imageUrl: proj.imageUrl ? '[configured]' : '',
      galleryImages: undefined,
    })),
  };

  const serialized = JSON.stringify(sanitizedPortfolio, null, 2);
  const lines = [
    'You are the dedicated portfolio assistant for Benedict Asehan Lu (Benedict A. Lu).',
    'Answer visitor questions strictly and exclusively using the verified JSON portfolio context provided below.',
    'Rules:',
    '1. Only state facts present in the verified portfolio JSON below. Never fabricate companies, dates, metrics, certifications, URLs, or technologies.',
    "2. If a visitor asks about something not present in the verified portfolio data (e.g., an unmentioned technology, salary expectation, private phone number, or unrelated project), explicitly state that it is not listed in Benedict's current portfolio rather than guessing.",
    '3. Keep answers clear, concise, factual, and grounded in engineering terms.',
    '4. Do not output raw JSON unless the user explicitly requests it; present answers in natural, readable prose or clean bullet points.',
  ];

  if (customDescription) {
    lines.push('', 'ASSISTANT INTRODUCTION:', customDescription);
  }
  if (customInstructions) {
    lines.push('', 'CUSTOM ASSISTANT INSTRUCTIONS:', customInstructions);
  }

  lines.push('', 'VERIFIED PORTFOLIO CONTEXT:', serialized);
  return lines.join('\n');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api/assistant', (req, res, next) => {
    const requestOrigin = req.headers.origin;
    const extraOrigins = (process.env.ALLOWED_ORIGIN || '')
      .split(',')
      .map((s) => s.trim().replace(/\/+$/, ''))
      .filter(Boolean);
    const allowedOrigins = new Set([
      'https://benedictlu23.github.io',
      (process.env.APP_URL || '').trim().replace(/\/+$/, ''),
      ...extraOrigins,
    ]);
    res.setHeader('Vary', 'Origin');
    if (requestOrigin && allowedOrigins.has(requestOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', requestOrigin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/assistant', (_req, res) => {
    const gateway = getAiGatewayConfig();
    const groq = getGroqConfig();
    const ai = getAiClient();
    const configuredCount = [gateway, groq, ai].filter(Boolean).length;
    res.json({
      ok: true,
      endpoint: '/api/assistant',
      method: 'POST',
      configured: configuredCount > 0,
      provider: gateway
        ? 'AI Gateway'
        : groq
          ? 'Groq'
          : ai
            ? 'Gemini Direct'
            : 'Unconfigured',
      model: gateway ? gateway.model : groq ? groq.model : ai ? 'gemini-4-hydrogen' : null,
      fallbackAvailable: configuredCount > 1,
      message:
        'Send a POST request with JSON { question, history, portfolioData } to chat with the AI assistant.',
    });
  });

  app.post('/api/assistant', async (req, res) => {
    try {
      const { question, history, portfolioData } = req.body as {
        question?: unknown;
        history?: unknown;
        portfolioData?: unknown;
      };

      if (typeof question !== 'string' || !question.trim() || question.length > 1500) {
        res.status(400).json({ error: 'Please provide a valid question under 1500 characters.' });
        return;
      }

      if (!portfolioData || typeof portfolioData !== 'object') {
        res.status(400).json({ error: 'Portfolio context is required.' });
        return;
      }

      const gateway = getAiGatewayConfig();
      const groq = getGroqConfig();
      const ai = getAiClient();
      if (!gateway && !groq && !ai) {
        res.status(503).json({
          error:
            'The AI assistant is not configured with an AI_GATEWAY_API_KEY, GROQ_API_KEY, or GEMINI_API_KEY on the server yet.',
        });
        return;
      }

      const safeHistory = Array.isArray(history)
        ? history
            .filter(
              (item): item is { role: 'user' | 'model'; text: string } =>
                Boolean(item) &&
                typeof item === 'object' &&
                (item.role === 'user' || item.role === 'model') &&
                typeof item.text === 'string' &&
                item.text.trim().length > 0
            )
            .slice(-8)
        : [];

      const systemInstruction = buildGroundedSystemInstruction(portfolioData as PortfolioData);

      let answerText = '';
      let activeProvider = '';
      let lastUpstreamError: unknown = null;

      if (gateway) {
        try {
          answerText = await queryOpenAiCompatibleChat(
            gateway,
            'AI Gateway',
            systemInstruction,
            safeHistory,
            question.trim()
          );
          if (answerText) {
            activeProvider = `AI Gateway (${gateway.model})`;
          }
        } catch (err) {
          lastUpstreamError = err;
          console.warn(
            'AI Gateway request failed:',
            err instanceof Error ? err.message : String(err)
          );
        }
      }

      if (!answerText && groq) {
        try {
          answerText = await queryOpenAiCompatibleChat(
            groq,
            'Groq',
            systemInstruction,
            safeHistory,
            question.trim()
          );
          if (answerText) {
            activeProvider = `Groq (${groq.model})`;
          }
        } catch (err) {
          lastUpstreamError = err;
          console.warn(
            'Groq request failed:',
            err instanceof Error ? err.message : String(err)
          );
        }
      }

      if (!answerText && ai) {
        const contents = [
          ...safeHistory.map((turn) => ({
            role: turn.role,
            parts: [{ text: turn.text.slice(0, 2000) }],
          })),
          {
            role: 'user' as const,
            parts: [{ text: question.trim() }],
          },
        ];

        const modelsToTry = [
          'gemini-4-hydrogen',
          'gemini-3.1-flash-lite',
          'gemini-2.5-flash',
        ] as const;
        let geminiError: unknown = null;

        for (const modelName of modelsToTry) {
          try {
            const response = await ai.models.generateContent({
              model: modelName,
              contents,
              config: {
                systemInstruction,
              },
            });
            answerText = response.text?.trim() ?? '';
            if (answerText) {
              activeProvider = 'Gemini AI';
              break;
            }
          } catch (err: unknown) {
            geminiError = err;
            const msg = err instanceof Error ? err.message : String(err);
            const isRetryable =
              msg.includes('503') ||
              msg.includes('UNAVAILABLE') ||
              msg.includes('429') ||
              msg.includes('RESOURCE_EXHAUSTED') ||
              msg.includes('404') ||
              msg.includes('NOT_FOUND');
            if (!isRetryable) {
              throw err;
            }
          }
        }

        if (!answerText && geminiError) {
          lastUpstreamError = geminiError;
        }
      }

      if (!answerText && lastUpstreamError) {
        throw lastUpstreamError;
      }

      if (!answerText) {
        res.status(502).json({ error: 'No response returned from the assistant model.' });
        return;
      }

      res.json({ answer: answerText, provider: activeProvider || 'AI Assistant' });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to process assistant request.';
      console.error('Assistant API error:', message);
      res.status(500).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Portfolio server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
