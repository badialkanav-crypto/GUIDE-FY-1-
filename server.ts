import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import mammoth from 'mammoth';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import WordExtractor from 'word-extractor';
import {
  analyzeResumeWithGemini,
  careerChatWithGemini,
  formatGeminiError,
  generateCareerGuidanceWithGemini,
} from './server/geminiService.ts';
import type { CareerProfileInput } from './src/types/guidefy.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.txt']);
const INLINE_MULTIMODAL_MIME: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB cap
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(
        new Error(
          'Unsupported file format. Please upload PDF, DOC, DOCX, JPG, JPEG, PNG, or TXT.'
        )
      );
      return;
    }
    cb(null, true);
  },
});

function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

async function extractTextFromDocx(buffer: Buffer): Promise<string> {
  try {
    const result = await mammoth.extractRawText({ buffer });
    const text = (result.value || '').trim();
    if (text.length >= 20) {
      return text;
    }
  } catch {
    // Some .docx files are actually legacy .doc or RTF renamed to .docx — try fallback
  }
  return extractTextFromLegacyDoc(buffer);
}

async function extractTextFromLegacyDoc(buffer: Buffer): Promise<string> {
  try {
    const extractor = new WordExtractor();
    const extracted = await extractor.extract(buffer);
    const body = extracted.getBody() || '';
    const headers = extracted.getHeaders() || '';
    const combined = `${headers}\n${body}`.trim();
    if (combined.length >= 20) {
      return combined;
    }
  } catch {
    // Fallback below if the .doc file is actually UTF-8/RTF/HTML saved with .doc extension
  }

  const fallbackText = buffer
    .toString('utf8')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[^\x20-\x7E\n\r\t]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (fallbackText.length < 25) {
    throw new Error(
      'Could not extract readable text from this Word document. Please ensure it is not password-protected or try saving it as a PDF.'
    );
  }
  return fallbackText;
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'GUIDE-FY API' });
  });

  // 1. AI Resume Analyzer Endpoint (supports multipart file upload OR JSON pasted text)
  const optionalResumeUpload = (req: Request, res: Response, next: NextFunction) => {
    const contentType = req.headers['content-type'] || '';
    if (contentType.includes('multipart/form-data')) {
      upload.single('resumeFile')(req, res, next);
      return;
    }
    next();
  };

  app.post(
    '/api/resume/analyze',
    optionalResumeUpload,
    async (req: Request, res: Response) => {
      try {
        const uploadedFile = req.file;
        const bodyFileName = sanitizeString(req.body?.fileName, 140);
        const bodyFileBase64 =
          typeof req.body?.fileBase64 === 'string' ? req.body.fileBase64.trim() : '';
        const pastedText = sanitizeString(req.body?.resumeText, 40000);
        const targetRole = sanitizeString(req.body?.targetRole, 140);

        let fileBuffer: Buffer | null = null;
        let safeFileName = '';

        if (uploadedFile) {
          fileBuffer = uploadedFile.buffer;
          safeFileName = path.basename(uploadedFile.originalname || 'resume').slice(0, 140);
        } else if (bodyFileBase64 && bodyFileName) {
          const ext = path.extname(bodyFileName).toLowerCase();
          if (!ALLOWED_EXTENSIONS.has(ext)) {
            res.status(400).json({
              error:
                'Unsupported file format. Please upload PDF, DOC, DOCX, JPG, JPEG, PNG, or TXT.',
            });
            return;
          }
          const cleanedBase64 = bodyFileBase64.includes(',')
            ? bodyFileBase64.split(',').pop() || ''
            : bodyFileBase64;
          fileBuffer = Buffer.from(cleanedBase64, 'base64');
          if (fileBuffer.length > 10 * 1024 * 1024) {
            res.status(400).json({ error: 'File size exceeds the 10 MB limit.' });
            return;
          }
          safeFileName = path.basename(bodyFileName).slice(0, 140);
        }

        if (!fileBuffer && pastedText.length < 40) {
          res.status(400).json({
            error:
              'Please upload a resume file (PDF, DOC, DOCX, JPG, PNG) or paste at least 40 characters of resume content.',
          });
          return;
        }

        if (fileBuffer) {
          const ext = path.extname(safeFileName).toLowerCase();

          if (INLINE_MULTIMODAL_MIME[ext]) {
            const result = await analyzeResumeWithGemini({
              fileName: safeFileName,
              targetRole,
              inlineFile: {
                mimeType: INLINE_MULTIMODAL_MIME[ext],
                base64Data: fileBuffer.toString('base64'),
              },
            });
            res.json(result);
            return;
          }

          let extractedText = '';
          if (ext === '.docx') {
            extractedText = await extractTextFromDocx(fileBuffer);
          } else if (ext === '.doc') {
            extractedText = await extractTextFromLegacyDoc(fileBuffer);
          } else if (ext === '.txt') {
            extractedText = fileBuffer.toString('utf8').trim();
          }

          if (extractedText.length < 30) {
            res.status(400).json({
              error:
                'The uploaded document appears empty or unreadable. If it is a scanned document, upload it as PDF, JPG, or PNG so visual OCR can read it.',
            });
            return;
          }

          const result = await analyzeResumeWithGemini({
            fileName: safeFileName,
            targetRole,
            extractedText,
          });
          res.json(result);
          return;
        }

        const result = await analyzeResumeWithGemini({
          fileName: 'Pasted Resume Text',
          targetRole,
          extractedText: pastedText,
        });
        res.json(result);
      } catch (err) {
        console.error('Resume analysis error:', err);
        const formatted = formatGeminiError(err);
        res.status(formatted.status).json({ error: formatted.message });
      }
    }
  );

  // 2. Universal AI Career Guidance Endpoint + Real Grounded YouTube Videos
  app.post('/api/career/guide', async (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const profile: CareerProfileInput = {
        fullName: sanitizeString(body.fullName, 100),
        interests: sanitizeString(body.interests, 600),
        education: sanitizeString(body.education, 200),
        specialization: sanitizeString(body.specialization, 200),
        technicalSkills: sanitizeString(body.technicalSkills, 800),
        nonTechnicalSkills: sanitizeString(body.nonTechnicalSkills, 600),
        careerGoals: sanitizeString(body.careerGoals, 600),
        exploreOutsideField: Boolean(body.exploreOutsideField),
      };

      if (!profile.fullName || !profile.education || !profile.specialization || !profile.interests) {
        res.status(400).json({
          error:
            'Please provide your Full Name, Current Educational Qualification, Specialization/Branch, and Areas of Interest.',
        });
        return;
      }

      const guidance = await generateCareerGuidanceWithGemini(profile);
      res.json(guidance);
    } catch (err) {
      console.error('Career guidance error:', err);
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. AI Career Mentor Chatbot Endpoint
  app.post('/api/chat', async (req: Request, res: Response) => {
    try {
      const rawMessages = req.body?.messages;
      const contextSummary = sanitizeString(req.body?.contextSummary, 3000);

      if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
        res.status(400).json({ error: 'Please send at least one message.' });
        return;
      }

      const sanitizedMessages = rawMessages
        .slice(-16)
        .map((m: Record<string, unknown>) => ({
          role: (m.role === 'model' ? 'model' : 'user') as 'user' | 'model',
          text: sanitizeString(m.text, 4000),
        }))
        .filter((m) => m.text.length > 0);

      if (sanitizedMessages.length === 0) {
        res.status(400).json({ error: 'Message text cannot be empty.' });
        return;
      }

      const result = await careerChatWithGemini({
        messages: sanitizedMessages,
        contextSummary,
      });
      res.json(result);
    } catch (err) {
      console.error('Career chat error:', err);
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Ensure unknown /api/* routes always return JSON, never SPA HTML
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Multer & Express Error Middleware
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ error: 'File size exceeds the 10 MB limit.' });
        return;
      }
      res.status(400).json({ error: err.message });
      return;
    }
    res.status(400).json({ error: err.message || 'Bad request' });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GUIDE-FY server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start GUIDE-FY server:', err);
  process.exit(1);
});
