# SocialSync — Master Project Documentation

**Project:** SocialSync
**Type:** SaaS Social Media Management & Automation Platform
**Status:** Development in Progress
**Version:** 1.0

---

# Project Start Commands

Run these commands from the SocialSync project folder.

## First-time setup

```bash
npm install
cp -n .env.example .env
ollama pull gemma3:4b
```

`cp -n` keeps an existing `.env` file unchanged. Check that it contains the
Ollama settings from `.env.example`:

```env
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=gemma3:4b
```

## Start the website with HTTPS and Ollama

Use separate Terminal windows/tabs:

**Terminal 1 — start Ollama** (skip `ollama serve` if Ollama is already running):

```bash
ollama serve
```

**Terminal 2 — start SocialSync with local HTTPS:**

```bash
npm run dev -- --experimental-https
```

Open [https://localhost:3000](https://localhost:3000). Next.js may show a
certificate warning the first time.

Ollama's local endpoint remains `http://127.0.0.1:11434`; HTTPS above is for
the SocialSync website, not Ollama. Ollama is not started with HTTPS by this
command. To expose Ollama over HTTPS, a separately configured HTTPS reverse
proxy is required.

This repository does not include a command to start the backend configured
at `https://localhost:4000`; start that backend separately if your setup uses it.

## Start the mobile app (optional)

Set the reachable backend address in `mobile/.env`, then run:

```bash
npm --prefix mobile install
npm run mobile
```

Press `i` for the iOS simulator or `a` for the Android emulator in Expo CLI.
For a physical phone, use your computer's LAN IP instead of `localhost`.

---

# 1. हम क्या बना रहे हैं?

हम SocialSync नाम की एक ऐसी SaaS वेबसाइट बना रहे हैं, जहाँ कोई भी user अपने अलग-अलग Social Media accounts connect कर सकेगा और एक ही जगह से अपने posts manage कर सकेगा।

मुख्य उद्देश्य है कि user को Instagram, Facebook, LinkedIn और Threads पर अलग-अलग जाकर post न करना पड़े।

एक ही जगह से:
- Image और Video Upload करना।
- AI से Image और Video का Analysis करवाना।
- Automatic Title और Description Generate करना।
- Caption और Hashtags Generate करना।
- एक साथ कई Social Media Platforms पर Post करना।
- Posts Schedule करना।
- Analytics देखना।
- पुराने Posts की History देखना।

**महत्वपूर्ण:** Publishing के लिए official platform APIs का इस्तेमाल होगा। AI द्वारा generate किया गया content user की approval के बाद ही publish होगा।

# 2. हमारी Technology

| Technology | काम |
|---|---|
| Next.js | Website और Frontend |
| TypeScript | Programming Language |
| Tailwind CSS | Website Design |
| Lucide React | Icons |
| Supabase | Database और Authentication |
| Supabase Storage | Images और Videos Storage |
| Ollama | Local AI Models |
| FFmpeg | Video Processing |
| Whisper | Audio Transcription |
| Redis + BullMQ | Background Jobs और Scheduling |
| Meta Graph API | Facebook और Instagram Integration |
| Threads API | Threads Integration |
| LinkedIn API | LinkedIn Integration |

# 3. Website के मुख्य Pages

## A. Public Pages

| Page | URL | काम |
|---|---|---|
| Home | `/` (बाद में dashboard अलग होगा) | Landing Page |
| Pricing | `/pricing` | Plans और Pricing |
| Login | `/login` | User Login |
| Signup | `/signup` | User Registration |
| Help | `/help` | Help Center |
| Privacy | `/privacy` | Privacy Policy |
| Terms | `/terms` | Terms & Conditions |
| Data Deletion | `/data-deletion` | Account/Data Deletion |

## B. User Dashboard

| Page | URL | काम |
|---|---|---|
| Overview | `/dashboard` (planned) | Dashboard Overview |
| Create Post | `/create-post` | Post Create करना |
| AI Content Studio | `/ai-studio` | AI Content Generation |
| Calendar | `/calendar` | Content Calendar |
| My Posts | `/my-posts` | सभी Posts |
| History | `/history` | Published Posts History |
| Analytics | `/analytics` | Social Media Analytics |
| Social Accounts | `/social-accounts` | Accounts Connect करना |
| Media Library | `/media-library` | Uploaded Media |
| Scheduled Posts | `/scheduled-posts` | Scheduled Posts |
| Notifications | `/notifications` | Notifications |
| Settings | `/settings` | Account Settings |
| Billing | `/billing` | Subscription और Billing |
| Support | `/support` | Customer Support |

## C. Admin Dashboard

| Page | URL |
|---|---|
| Admin Overview | `/admin` |
| Users | `/admin/users` |
| Subscriptions | `/admin/subscriptions` |
| Integrations | `/admin/integrations` |
| Publishing Logs | `/admin/logs` |
| AI Usage | `/admin/ai-usage` |
| Reports | `/admin/reports` |
| Admin Settings | `/admin/settings` |

# 4. Project Folder Structure

हमारा Next.js project इस तरह organize होगा:

```text
socialsync/
│
├── public/
│   ├── images/
│   └── icons/
│
├── src/
│   │
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── globals.css
│   │   │
│   │   ├── page.tsx
│   │   ├── login/page.tsx
│   │   ├── signup/page.tsx
│   │   │
│   │   ├── dashboard/
│   │   │   └── page.tsx
│   │   │
│   │   ├── create-post/
│   │   │   └── page.tsx
│   │   │
│   │   ├── ai-studio/
│   │   │   └── page.tsx
│   │   │
│   │   ├── calendar/
│   │   │   └── page.tsx
│   │   │
│   │   ├── my-posts/
│   │   │   └── page.tsx
│   │   │
│   │   ├── history/
│   │   │   └── page.tsx
│   │   │
│   │   ├── analytics/
│   │   │   └── page.tsx
│   │   │
│   │   ├── social-accounts/
│   │   │   └── page.tsx
│   │   │
│   │   ├── media-library/
│   │   │   └── page.tsx
│   │   │
│   │   ├── scheduled-posts/
│   │   │   └── page.tsx
│   │   │
│   │   └── settings/
│   │       └── page.tsx
│   │
│   ├── components/
│   │   ├── layout/
│   │   │   ├── Sidebar.tsx
│   │   │   ├── Header.tsx
│   │   │   └── DashboardLayout.tsx
│   │   │
│   │   ├── dashboard/
│   │   │   ├── StatsCards.tsx
│   │   │   └── RecentPosts.tsx
│   │   │
│   │   ├── posts/
│   │   │   ├── MediaUploader.tsx
│   │   │   ├── PlatformSelector.tsx
│   │   │   └── CaptionEditor.tsx
│   │   │
│   │   └── ui/
│   │
│   ├── lib/
│   │   ├── supabase/
│   │   ├── ai/
│   │   ├── social/
│   │   └── utils/
│   │
│   ├── hooks/
│   │
│   └── types/
│
├── .env.local
├── package.json
├── tsconfig.json
├── DOCUMENTATION.md
└── README.md
```

यह हमारा planned structure है। अभी सभी files और folders बनाने की जरूरत नहीं है। जरूरत के अनुसार बनाएँगे।

# 5. कौन-सी File में क्या रखना है?

| File / Folder | इसमें क्या होगा |
|---|---|
| `src/app/page.tsx` | अभी का मुख्य Dashboard |
| `src/app/layout.tsx` | पूरे Website का Root Layout |
| `src/app/globals.css` | Global CSS और Design |
| `src/app/create-post/page.tsx` | Create Post Page |
| `src/app/ai-studio/page.tsx` | AI Studio Page |
| `src/components/layout/Sidebar.tsx` | Sidebar Navigation |
| `src/components/layout/Header.tsx` | Dashboard Header |
| `src/components/layout/DashboardLayout.tsx` | Sidebar और Header का Common Layout |
| `src/components/posts/MediaUploader.tsx` | Image और Video Upload |
| `src/components/posts/PlatformSelector.tsx` | Social Platform Selection |
| `src/components/posts/CaptionEditor.tsx` | Caption Editing |
| `src/lib/supabase/` | Supabase Configuration |
| `src/lib/ai/` | AI Processing Functions |
| `src/lib/social/` | Social Media API Integration |
| `src/types/` | TypeScript Types |
| `.env.local` | Secret API Keys और Environment Variables |

# 6. Sidebar Navigation

Sidebar में ये options होंगे:

1. Overview
2. Create Post
3. AI Content Studio
4. Calendar
5. My Posts
6. History
7. Analytics
8. Social Accounts
9. Media Library

बाद में Scheduled Posts, Settings, Billing और Support भी जोड़े जाएँगे।

हर option पर click करने से उसका अलग page खुलेगा।

Sidebar और Header को common components बनाया जाएगा ताकि हर dashboard page पर एक जैसा layout रहे।

# 7. Create Post कैसे काम करेगा?

User Create Post page पर जाएगा।

1. Image या Video Upload करेगा।
2. Instagram, Facebook, LinkedIn या Threads Select करेगा।
3. AI media का analysis करेगा।
4. AI Title, Description, Caption और Hashtags Generate करेगा।
5. User AI-generated content को Edit कर सकेगा।
6. User Preview देखेगा।
7. User Publish Now या Schedule Post चुनेगा।
8. हर selected platform पर अलग publishing job बनेगी।
9. Publishing result History में save होगा।

हर platform के media format, size, duration और API requirements के अनुसार validation होगा।

# 8. AI System

हमारा AI System इन कामों के लिए होगा:

- Image Recognition
- Video Analysis
- Video से Frames Extract करना
- Audio Transcription
- Language Detection
- Automatic Title Generation
- Description Generation
- Caption Generation
- Hashtag Generation
- Optional Translation
- Content Category Detection

AI ऐसा content generate नहीं करेगा जो uploaded media में मौजूद नहीं है।

शुरुआत में Ollama और Local AI Models इस्तेमाल होंगे ताकि बाहरी AI API पर खर्च कम रखा जा सके।

Create Post पर JPEG या MP4 चुनने के बाद Ollama से title, description, hashtags और platform-specific captions generate होते हैं। Mobile app अब authenticated Express endpoint `/api/ai/analyze-media` को call करती है; backend Ollama से caption बनवाता है। Production में backend `OLLAMA_BASE_URL` के जरिए Cloudflare Access-protected Tunnel से Mac के Ollama तक पहुंचेगा। Service-token credentials केवल backend/Render environment में रखें, APK में नहीं। `mobile/.env` का `EXPO_PUBLIC_BACKEND_URL` Render backend को point kare; ise badalne ke baad APK rebuild karein. Local web development ka Next.js AI route ab bhi root `.env` ke `OLLAMA_BASE_URL` aur `OLLAMA_MODEL` (default `gemma3:4b`) use karta hai.

# 9. Database Planning

Supabase PostgreSQL में मुख्य tables:

| Table | काम |
|---|---|
| profiles | User Profile |
| social_accounts | Connected Accounts |
| posts | Main Post Information |
| post_platforms | Platform-wise Publishing Status |
| media_files | Uploaded Media |
| media_analysis | AI Analysis Results |
| scheduled_jobs | Scheduled Publishing |
| analytics | Analytics Data |
| audit_logs | Important Activity Logs |

हर user का data सुरक्षित और अलग रहेगा। इसके लिए Supabase Row Level Security (RLS) लागू होगी।

# 10. Security

- Secure Login और Signup
- OAuth Authentication
- OAuth State Validation
- Social Tokens का Encryption
- Token Expiry और Refresh Handling
- Database RLS
- User-wise Data Isolation
- API Secrets केवल Server पर
- HTTPS
- Account Disconnect
- Data Deletion
- Publishing Logs

किसी भी platform का password सीधे collect नहीं किया जाएगा। Official OAuth connection इस्तेमाल होगा।

# 11. Development Roadmap

| Step | काम | Status |
|---|---|---|
| 1 | Mac पर Development Setup | Completed |
| 2 | Next.js Project Creation | Completed |
| 3 | Dashboard UI | Started |
| 4 | Sidebar Navigation | In Progress |
| 5 | All Dashboard Pages | Pending |
| 6 | Common Dashboard Layout | Pending |
| 7 | Supabase Setup | Pending |
| 8 | Login और Signup | Pending |
| 9 | Social Account OAuth | Pending |
| 10 | Media Upload System | Pending |
| 11 | AI Analysis System | Pending |
| 12 | AI Caption Generation | Pending |
| 13 | Create Post System | Pending |
| 14 | Publishing Engine | Pending |
| 15 | Post Scheduling | Pending |
| 16 | History और Analytics | Pending |
| 17 | Security और Testing | Pending |
| 18 | Deployment | Pending |

# 12. Current Development Status

हमने अभी तक:

- Mac पर Node.js, Git, FFmpeg, Ollama और VS Code Setup किया है।
- Next.js + TypeScript + Tailwind Project बनाया है।
- `lucide-react` Install किया है।
- Dashboard का शुरुआती UI बनाया है।
- Create Post का शुरुआती UI बनाया है।
- Image और Video Preview का Code जोड़ा है।
- Platform Selection और Caption Input जोड़ा है।
- Sidebar Navigation पर काम शुरू किया है।

अभी Authentication, Database, AI Processing और Real Social Media Publishing तैयार नहीं हैं।

# 13. Development Rules

1. पहले UI पूरा करेंगे, उसके बाद Backend जोड़ेंगे।
2. हर feature को छोटे steps में बनाएँगे।
3. एक step पूरा होने पर test करेंगे।
4. Existing design बिना जरूरत नहीं बदलेंगे।
5. हर page का अपना route होगा।
6. Common components को अलग files में रखेंगे।
7. API Keys को कभी भी frontend में नहीं रखेंगे।
8. Real publishing से पहले platform API permissions और approvals verify करेंगे।
9. हर completed step को इस documentation में update करेंगे।

---

**Final Goal:** SocialSync एक complete SaaS platform होगा जहाँ users अपने Social Media accounts connect करके AI-assisted content creation, multi-platform publishing, scheduling और analytics एक ही dashboard से manage कर सकेंगे।
