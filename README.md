This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Mobile app

The Expo React Native app lives in `mobile/` and targets iOS and Android.
Before starting it, copy `mobile/.env.example` to `mobile/.env` without
overwriting an existing config and set
`EXPO_PUBLIC_BACKEND_URL` and `EXPO_PUBLIC_WEB_API_URL` to addresses reachable
from your simulator or phone. The backend URL uses port `4000`; the web API
URL uses port `3000`. For a physical device, use your computer's LAN IP instead
of `localhost`, and use TLS certificates that include that IP and are trusted
by the device. Configure the backend to bind to the network interface before
starting it:

```bash
cd ../backend
HOST=0.0.0.0 npm run dev
```

```bash
cp -n mobile/.env.example mobile/.env
npm --prefix mobile install
npm run mobile
```

Press `i` or `a` in Expo CLI to open an iOS simulator or Android emulator. The
mobile app reuses SocialSync authentication, profile, dashboard, posts,
media-upload, publish, and AI analysis APIs. Facebook/Instagram accounts must
already be connected through SocialSync.
The native splash configuration takes effect in a standalone/release build;
Expo Go displays its own launch screen instead.

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
