import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import type { PortfolioData } from './src/types/portfolio.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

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

function buildGroundedSystemInstruction(portfolio: PortfolioData): string {
  const serialized = JSON.stringify(portfolio, null, 2);
  return [
    'You are the dedicated portfolio assistant for Benedict Asehan Lu (Benedict A. Lu).',
    'Answer visitor questions strictly and exclusively using the verified JSON portfolio context provided below.',
    'Rules:',
    '1. Only state facts present in the verified portfolio JSON below. Never fabricate companies, dates, metrics, certifications, URLs, or technologies.',
    '2. If a visitor asks about something not present in the verified portfolio data (e.g., an unmentioned technology, salary expectation, private phone number, or unrelated project), explicitly state that it is not listed in Benedict\'s current portfolio rather than guessing.',
    '3. Keep answers clear, concise, factual, and grounded in engineering terms.',
    '4. Do not output raw JSON unless the user explicitly requests it; present answers in natural, readable prose or clean bullet points.',
    '',
    'VERIFIED PORTFOLIO CONTEXT:',
    serialized,
  ].join('\n');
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
      res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/assistant', (_req, res) => {
    res.json({
      ok: true,
      endpoint: '/api/assistant',
      method: 'POST',
      configured: Boolean(getAiClient()),
      message:
        'Send a POST request with JSON { question, history, portfolioData } to chat with the Gemini AI assistant.',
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

      const ai = getAiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'The AI assistant is not configured with a Gemini API key on the server yet. Set GEMINI_API_KEY in your server environment variables.',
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
      let answerText = '';
      let lastError: unknown = null;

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
          if (answerText) break;
        } catch (err: unknown) {
          lastError = err;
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

      if (!answerText) {
        if (lastError) {
          throw lastError;
        }
        res.status(502).json({ error: 'No response returned from the assistant model.' });
        return;
      }

      res.json({ answer: answerText });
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
