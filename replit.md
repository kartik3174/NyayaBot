# NyayaMitra AI – Multilingual Legal Voice Assistant

## Overview

Full-stack AI-powered legal assistant web application. Helps Indian citizens understand their legal rights, file complaints, and get step-by-step legal guidance in multiple Indian languages.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite (artifacts/nyayamitra)
- **API framework**: Express 5 (artifacts/api-server)
- **Database**: PostgreSQL + Drizzle ORM
- **AI**: OpenAI via Replit AI Integrations (gpt-5.2)
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (ESM bundle)

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── nyayamitra/     # React+Vite frontend (NyayaMitra AI app)
│   └── api-server/     # Express API server
├── lib/
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   ├── db/                 # Drizzle ORM schema + DB connection
│   ├── integrations-openai-ai-server/  # OpenAI server-side integration
│   └── integrations-openai-ai-react/   # OpenAI React hooks
├── scripts/
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Features

- **Multilingual Support**: English, Hindi, Tamil, Telugu, Bengali
- **AI Legal Assistant**: Powered by GPT-5.2 via Replit AI Integrations
- **Chat Interface**: ChatGPT-style with streaming SSE responses
- **Voice Input**: Voice recording with real voice AI responses
- **Legal Query System**: Direct legal question with structured response (risk level, steps, authority)
- **Case Management**: File and track complaints (FIR, Cybercrime, Consumer, etc.)
- **Emergency Detection**: High-risk queries trigger emergency helplines
- **Dark Premium Theme**: Dark background with gold and green accents

## API Endpoints

- `GET /api/healthz` — Health check
- `POST /api/legal/ask` — Ask a legal question (structured AI response)
- `POST /api/legal/translate` — Translate text between Indian languages
- `GET /api/cases` — List all cases
- `POST /api/cases` — File a new complaint
- `GET /api/cases/:id` — Get case details
- `PATCH /api/cases/:id` — Update case status
- `GET /api/openai/conversations` — List chat conversations
- `POST /api/openai/conversations` — Create new conversation
- `GET /api/openai/conversations/:id` — Get conversation with messages
- `DELETE /api/openai/conversations/:id` — Delete conversation
- `GET /api/openai/conversations/:id/messages` — List messages
- `POST /api/openai/conversations/:id/messages` — Send message (SSE streaming)
- `POST /api/openai/conversations/:id/voice-messages` — Send voice message (SSE streaming)

## Database Tables

- `conversations` — Chat conversation sessions
- `messages` — Individual chat messages per conversation
- `cases` — Legal complaint cases filed by users

## Environment Variables

- `AI_INTEGRATIONS_OPENAI_BASE_URL` — Auto-set by Replit AI Integration
- `AI_INTEGRATIONS_OPENAI_API_KEY` — Auto-set by Replit AI Integration
- `DATABASE_URL` — Auto-set by Replit PostgreSQL
- `PORT` — Auto-set by Replit workflow system

## Development

```bash
# Install dependencies
pnpm install

# Run codegen after API spec changes
pnpm --filter @workspace/api-spec run codegen

# Push DB schema changes
pnpm --filter @workspace/db run push

# Build API server
pnpm --filter @workspace/api-server run build
```
