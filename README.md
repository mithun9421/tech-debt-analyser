# TechDebtDetector

AI-powered technical debt scanner for GitHub repos and local codebases. Built with Next.js 15, Tailwind CSS, shadcn/ui, and Claude AI.

![TechDebtDetector](https://img.shields.io/badge/Next.js-15-black) ![Claude AI](https://img.shields.io/badge/Claude-AI-blue) ![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)

## Features

- **GitHub Integration**: Scan any public GitHub repository by URL
- **ZIP Upload**: Drag & drop local project archives for analysis
- **AI-Powered Analysis**: Uses Claude Sonnet/Haiku to detect technical debt
- **Comprehensive Detection**:
  - Code duplication
  - Code smells (god methods, magic numbers, unused vars)
  - Complexity analysis (cyclomatic complexity, nesting depth)
  - Security vulnerabilities (hardcoded secrets, injection risks)
  - Outdated dependencies
- **Debt Score**: 0-100 score with visual breakdown
- **Export**: Download results as JSON or CSV
- **Dark Mode**: Full dark/light theme support
- **History**: Track all past scans

## Quick Start

### Prerequisites

- Node.js 18+
- A GitHub OAuth App ([create one](https://github.com/settings/developers))
- An Anthropic API key ([get one](https://console.anthropic.com/settings/keys))
- A PostgreSQL database (Vercel Postgres recommended)

### Setup

1. **Clone and install:**
   ```bash
   git clone <your-repo-url>
   cd techdebt-detector
   npm install
   ```

2. **Configure environment:**
   ```bash
   cp .env.example .env.local
   ```
   Fill in your values in `.env.local`:
   - `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` - From your GitHub OAuth App
   - `AUTH_SECRET` - Generate with `openssl rand -base64 32`
   - `ANTHROPIC_API_KEY` - Your Anthropic API key
   - `POSTGRES_URL` - Your PostgreSQL connection string

3. **Set up the database:**
   ```bash
   npm run db:push
   ```

4. **Run the dev server:**
   ```bash
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000)

### GitHub OAuth App Settings

When creating your GitHub OAuth App:
- **Homepage URL**: `http://localhost:3000`
- **Authorization callback URL**: `http://localhost:3000/api/auth/callback/github`

## Deploy to Vercel

1. Push to GitHub and import in Vercel
2. Add a Vercel Postgres database from the Storage tab
3. Set environment variables:
   - `GITHUB_CLIENT_ID`
   - `GITHUB_CLIENT_SECRET`
   - `AUTH_SECRET`
   - `ANTHROPIC_API_KEY`
4. Update your GitHub OAuth App callback URL to `https://your-app.vercel.app/api/auth/callback/github`

## Architecture

```
src/
├── app/
│   ├── api/
│   │   ├── auth/[...nextauth]/  # NextAuth handlers
│   │   ├── scan/                 # POST: Start a new scan
│   │   ├── results/[id]/         # GET: Poll scan results
│   │   ├── history/              # GET: User scan history
│   │   └── export/[id]/          # GET: Download report
│   ├── dashboard/[id]/           # Scan results page
│   ├── history/                  # Scan history page
│   ├── scan/                     # New scan form
│   └── page.tsx                  # Landing page
├── components/
│   ├── ui/                       # shadcn/ui components
│   ├── navbar.tsx                # Navigation bar
│   ├── repo-input.tsx            # GitHub URL / ZIP upload form
│   ├── scan-progress.tsx         # Real-time scan progress
│   ├── results-table.tsx         # Sortable/filterable issues table
│   ├── metrics-chart.tsx         # Pie chart + metrics cards
│   └── debt-score-ring.tsx       # Visual debt score ring
└── lib/
    ├── auth.ts                   # NextAuth v5 config
    ├── db/                       # Drizzle ORM schema + client
    ├── scanner/                  # AI scanner engine
    │   ├── index.ts              # Clone, scan, cleanup
    │   └── agent-prompt.ts       # Claude prompt template
    ├── schemas.ts                # Zod validation schemas
    ├── store.ts                  # Zustand state management
    ├── types.ts                  # TypeScript types
    └── utils.ts                  # Utilities
```

## Tech Stack

| Category | Technology |
|----------|-----------|
| Framework | Next.js 15 (App Router) |
| UI | React 19, Tailwind CSS, shadcn/ui |
| Auth | NextAuth v5 (GitHub OAuth) |
| Database | Drizzle ORM + Vercel Postgres |
| AI | Anthropic Claude (Sonnet/Haiku) |
| Charts | Recharts |
| State | Zustand |
| Validation | Zod |

## Configuration

### Scan Depth
- **Quick**: Samples up to 20 files, focuses on config files and top-level code
- **Full**: Analyzes up to 100 files, comprehensive checks

### AI Models
- **Sonnet**: More thorough analysis, recommended for important scans
- **Haiku**: Faster and cheaper, good for quick checks

## Security

- All scans run server-side in isolated temp directories
- Repository URLs are validated against injection attacks
- API routes are protected with NextAuth session checks
- Rate limiting: 10 scans per user per hour
- API keys are server-only (never exposed to client)
- Cloned repos are cleaned up after scan completion

## License

MIT
