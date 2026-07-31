# EyeFlow - Visual AI Agent

A Chrome browser extension that monitors user activity, captures screenshots, and provides AI-powered insights about browsing behavior.

## Features

### 🎯 Activity Tracking
- Automatic URL and page title tracking
- Time spent on each page
- Click and keystroke counting
- Scroll depth monitoring
- Form interaction tracking
- Media playback tracking

### 📸 Visual Capture
- Periodic screenshot capture
- Configurable capture intervals
- Thumbnail generation
- Manual screenshot capture with keyboard shortcuts

### 🧠 AI-Powered Insights
- Activity categorization (Work, Social, Entertainment, etc.)
- Productivity scoring
- Distraction detection
- Daily/weekly summaries
- Pattern recognition

### 📊 Analytics Dashboard
- Real-time activity monitoring
- Top domains visualization
- Category distribution charts
- Session history
- Time-based trends

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Chrome Extension                      │
├─────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐    │
│  │   Popup UI  │  │ Side Panel  │  │   Content   │    │
│  │  (Quick     │  │ (Dashboard) │  │   Script    │    │
│  │   Actions)  │  │             │  │ (Tracking)  │    │
│  └─────────────┘  └─────────────┘  └─────────────┘    │
│           │              │              │               │
│           └──────────────┼──────────────┘               │
│                          │                              │
│                ┌─────────────────┐                      │
│                │ Background SW   │                      │
│                │ (Orchestration) │                      │
│                └─────────────────┘                      │
└─────────────────────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────┐
│                    Backend API                           │
├─────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐    │
│  │  Sessions   │  │ Activities  │  │ Screenshots │    │
│  │  Management │  │   Tracking  │  │   Storage   │    │
│  └─────────────┘  └─────────────┘  └─────────────┘    │
│           │              │              │               │
│           └──────────────┼──────────────┘               │
│                          │                              │
│                ┌─────────────────┐                      │
│                │   SQLite DB     │                      │
│                │   (Prisma)      │                      │
│                └─────────────────┘                      │
└─────────────────────────────────────────────────────────┘
```

## 🚀 Local Setup (Step-by-Step)

### Prerequisites
- **[Bun](https://bun.sh/)** (v1.0+) — `curl -fsSL https://bun.sh/install | bash`
- **Node.js** (v18+)
- **Google Chrome** (v88+)
- **Git**

### Step 1: Clone & Install

```bash
git clone https://github.com/YOUR_USERNAME/eyeflow.git
cd eyeflow

# Install all dependencies
bun install
```

### Step 2: Set Up Environment

```bash
# Copy the example env file
cp .env.example .env

# Edit .env with your settings (optional but recommended)
# At minimum, you can leave everything as-is for basic functionality
```

**For AI Vision Analysis** (optional — the app works without it using a fallback):
- **OpenAI**: Set `VISION_API_PROVIDER=openai` and `OPENAI_API_KEY=sk-...`
- **Anthropic Claude**: Set `VISION_API_PROVIDER=anthropic` and `ANTHROPIC_API_KEY=sk-ant-...`
- **Google Gemini**: Set `VISION_API_PROVIDER=gemini` and `GEMINI_API_KEY=AIza...`

### Step 3: Initialize Database

```bash
# Push the schema to SQLite (creates prisma/dev.db)
bun run db:push

# Optional: Open Prisma Studio to view your data
bun run db:studio
```

### Step 4: Start the Backend Server

```bash
# Start the Hono API server (runs on http://localhost:3001)
bun run dev:server
```

You should see: `🚀 Server running on http://localhost:3001`

**Verify it works:**
```bash
curl http://localhost:3001/health
# Should return: {"ok":true,"timestamp":"..."}
```

### Step 5: Load the Chrome Extension

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable **"Developer mode"** (toggle in top-right corner)
3. Click **"Load unpacked"**
4. Select the `extension/` folder from this project
5. The EyeFlow icon appears in your toolbar

### Step 6: Configure the Extension

1. Click the **EyeFlow icon** in your toolbar
2. Click **"Open Full Dashboard →"** to open the side panel
3. The extension automatically connects to `http://localhost:3001/api`

> **Note:** If you changed the port in `.env`, you need to update `extension/background.js` — change `let API_BASE_URL = 'http://localhost:3001/api'` to match your port.

### Step 7: Start Browsing!

- Browse any website — EyeFlow tracks your activity automatically
- Click the EyeFlow icon to see real-time stats
- Press `Ctrl+Shift+E` to open the full dashboard
- Press `Ctrl+Shift+S` to capture a screenshot manually

### Starting the Frontend Dashboard (Optional)

The React dashboard shows your analytics in a web UI:

```bash
# In a second terminal
bun run dev:client
```

Open `http://localhost:5173` to see the dashboard.

---

## Deployment Options

### Option A: Docker (Recommended for Production)

```dockerfile
FROM oven/bun:latest
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run db:push
EXPOSE 3001
CMD ["bun", "run", "start"]
```

```bash
docker build -t eyeflow .
docker run -p 3001:3001 -e DATABASE_URL="file:./data/eyeflow.db" eyeflow
```

### Option B: Railway / Render / Fly.io

1. Push to GitHub
2. Connect your repo to [Railway](https://railway.app), [Render](https://render.com), or [Fly.io](https://fly.io)
3. Set environment variables:
   - `DATABASE_URL` — use their managed SQLite or switch to PostgreSQL
   - `VISION_API_KEY` — your AI provider key
4. Deploy!

### Option C: VPS (DigitalOcean, Linode, etc.)

```bash
# SSH into your server
ssh root@your-server-ip

# Install Bun
curl -fsSL https://bun.sh/install | bash

# Clone and set up
git clone https://github.com/YOUR_USERNAME/eyeflow.git
cd eyeflow
bun install
cp .env.example .env
# Edit .env with production values
bun run db:push
bun run start
```

### Updating the Extension for Production

When you deploy the backend, update the extension's default API URL:

```javascript
// In extension/background.js, change:
let API_BASE_URL = 'https://your-production-url.com/api';
```

Or users can configure it in the extension settings.

---

## 🧠 Vision Models — How It Works

EyeFlow supports **3 AI vision models** for screenshot analysis:

| Provider | Model | Best For | Cost |
|----------|-------|----------|------|
| **OpenAI** | GPT-4o | Best accuracy, understands UI elements | ~$0.01/image |
| **Anthropic** | Claude Sonnet 4 | Great at text-heavy screenshots | ~$0.01/image |
| **Google** | Gemini 1.5 Flash | Fastest, cheapest option | ~$0.001/image |
| **Fallback** | None (rule-based) | Free, no API needed | Free |

### How Vision Analysis Works

1. **Extension captures** a screenshot every 30 seconds (configurable)
2. **Screenshot is sent** to `/api/vision/analyze` with the page URL and title
3. **Backend routes** to your configured vision provider
4. **AI analyzes** the image and returns:
   - `description` — what's on screen
   - `category` — work/social/entertainment/research/shopping
   - `tags` — relevant keywords
   - `isProductive` — boolean productivity flag
   - `insight` — brief behavioral insight
5. **Results are stored** in the database with the screenshot record

### Getting API Keys

**OpenAI (recommended for best results):**
1. Go to https://platform.openai.com/api-keys
2. Create a new API key
3. Add billing info (vision is cheap — ~$0.01 per screenshot)
4. Set in `.env`: `OPENAI_API_KEY=sk-...`

**Anthropic Claude:**
1. Go to https://console.anthropic.com/
2. Create an account and API key
3. Set in `.env`: `ANTHROPIC_API_KEY=sk-ant-...`

**Google Gemini (cheapest):**
1. Go to https://aistudio.google.com/apikey
2. Create a free API key
3. Set in `.env`: `GEMINI_API_KEY=AIza...`

**No API Key?** EyeFlow works perfectly without one — it uses rule-based categorization as a fallback.

## Usage

### Getting Started

1. **Click the EyeFlow icon** in your browser toolbar
2. **Grant permissions** when prompted
3. **Start browsing** - EyeFlow automatically tracks your activity

### Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+Shift+E` | Open Side Panel |
| `Ctrl+Shift+S` | Capture Screenshot |

### Features

#### Popup UI
- View current tracking status
- See quick stats (activities, screenshots, time)
- Capture screenshots manually
- Pause/resume tracking

#### Side Panel Dashboard
- **Overview**: Daily activity chart, category distribution
- **Timeline**: Browsing history with timestamps
- **Screenshots**: Gallery of captured screenshots
- **Insights**: AI-generated recommendations

## API Endpoints

### Sessions
- `POST /api/sessions` - Create new session
- `POST /api/sessions/:id/end` - End session
- `GET /api/sessions/:id` - Get session details
- `GET /api/users/:userId/sessions` - List user sessions

### Activities
- `POST /api/activities` - Track single activity
- `POST /api/activities/batch` - Batch ingest activities
- `PATCH /api/activities/:id` - Update activity

### Screenshots
- `POST /api/screenshots` - Upload screenshot
- `POST /api/screenshots/batch` - Batch upload
- `GET /api/sessions/:id/screenshots` - Get session screenshots

### Analytics
- `GET /api/analytics/summary` - Activity summary
- `GET /api/analytics/productivity` - Productivity metrics

### Insights
- `GET /api/insights` - Get user insights
- `POST /api/insights` - Create insight

## Data Models

### User
```typescript
{
  id: string
  email: string
  name?: string
  createdAt: DateTime
  updatedAt: DateTime
}
```

### Session
```typescript
{
  id: string
  userId: string
  startedAt: DateTime
  endedAt?: DateTime
  title?: string
  summary?: string
}
```

### Activity
```typescript
{
  id: string
  sessionId: string
  userId: string
  url: string
  title?: string
  domain?: string
  category?: 'work' | 'social' | 'entertainment' | 'research' | 'shopping' | 'other'
  duration?: number // seconds
  scrollDepth?: number // 0-1
  clicks: number
  keystrokes: number
  isActive: boolean
  metadata?: string // JSON
  createdAt: DateTime
}
```

### Screenshot
```typescript
{
  id: string
  activityId?: string
  sessionId: string
  userId: string
  imageUrl?: string
  thumbnailUrl?: string
  ocrText?: string
  description?: string
  tags?: string // JSON array
  width?: number
  height?: number
  createdAt: DateTime
}
```

### Insight
```typescript
{
  id: string
  userId: string
  type: 'daily_summary' | 'weekly_report' | 'productivity' | 'distraction'
  title: string
  content: string // Markdown or JSON
  metadata?: string // JSON
  createdAt: DateTime
}
```

## Development

### Project Structure

```
eyeflow/
├── extension/                  # Chrome Extension
│   ├── manifest.json          # Extension manifest
│   ├── background.js          # Service worker
│   ├── content.js             # Content script
│   ├── popup.html/js/css      # Popup UI
│   ├── sidepanel.html/js/css  # Side panel UI
│   ├── styles/                # CSS styles
│   └── icons/                 # Extension icons
├── src/                        # React Dashboard
│   ├── App.tsx                # Main dashboard
│   └── components/            # UI components
├── custom-routes.ts           # API routes
├── prisma/
│   └── schema.prisma          # Database schema
└── scripts/
    └── generate-icons.js      # Icon generation
```

### Adding Features

1. **New Tracking Metric**
   - Update `content.js` to track the metric
   - Add to activity model in `schema.prisma`
   - Update API routes in `custom-routes.ts`

2. **New Insight Type**
   - Add type to Insight model
   - Create insight generation logic
   - Update dashboard display

3. **New Visualization**
   - Add component to `src/components/`
   - Update `App.tsx` with new tab/chart

### Building

The project uses automatic rebuilding. Just edit files and the changes will be reflected.

## Privacy & Security

### Data Collection
EyeFlow collects:
- URLs visited (with domain extraction)
- Page titles
- Time spent on pages
- Interaction counts (clicks, keystrokes)
- Screenshots (optional, can be disabled)

### Data Storage
- All data stored locally in SQLite
- Screenshots stored as base64 or URLs
- No data sent to third parties

### User Control
- Pause/resume tracking at any time
- Delete individual sessions
- Export/delete all data
- Disable screenshot capture

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📤 Push to Your GitHub

### Quick Start (New Repository)

1. **Create a new repo on GitHub**
   - Go to https://github.com/new
   - Name it `eyeflow` (or whatever you like)
   - Do NOT initialize with README, .gitignore, or license (we already have them)
   - Click "Create repository"

2. **Push your code**
   ```bash
   cd eyeflow

   # Add your GitHub remote
   git remote add origin https://github.com/YOUR_USERNAME/eyeflow.git

   # Push with full history (NO squash merges — keeps all commits)
   git push -u origin main
   ```

### If You Already Have a GitHub Repo

```bash
cd eyeflow

# Add remote (replace with your repo URL)
git remote add origin https://github.com/YOUR_USERNAME/eyeflow.git

# Push ALL commits (preserves full history)
git push -u origin main --no-rebase
```

### Important: Preserving Full Git History

The prompt says **DO NOT SQUASH MERGE COMMITS and KEEP THE WHOLE HISTORY**.

This means:
- Always use regular merges, not `git merge --squash`
- When accepting pull requests on GitHub, click **"Merge commit"** (not "Squash and merge" or "Rebase and merge")
- When pushing, use `git push` (not `git push --force-with-lease` which could rewrite history)

```bash
# ✅ CORRECT — preserves history
git push origin main

# ✅ CORRECT — preserves history
git merge feature-branch  # NOT: git merge --squash feature-branch

# ❌ WRONG — squashes history
git merge --squash feature-branch
```

### Verify Full History on GitHub

After pushing, visit `https://github.com/YOUR_USERNAME/eyeflow/commits/main`

You should see all 16+ individual commits:
```
chore: Add runtime configuration and memory
chore: Add lock files and project data
docs: Add comprehensive documentation
feat: Add build scripts for icon generation
feat: Add server configuration and runtime setup
feat: Add React dashboard for web visualization
feat: Add content script styles and icon assets
feat: Add side panel dashboard for detailed analytics
feat: Add extension popup UI
feat: Add content script for DOM interaction tracking
feat: Add background service worker for activity tracking
feat: Add Chrome Extension manifest (Manifest V3)
feat: Add backend API routes for EyeFlow
feat: Add database schema for EyeFlow
feat: Add Vite + React + TypeScript project setup
Initial commit: Add project foundation
```

## License

This project is licensed under the Apache License 2.0 - see the LICENSE file for details.

## Acknowledgments

- Built with Manifest V3 for Chrome extensions
- Backend powered by Hono + Prisma
- UI components from shadcn/ui
- Icons from Lucide React
