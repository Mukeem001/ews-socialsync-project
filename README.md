# SocialSync

SocialSync is a monorepo containing the web app, the Expo mobile app, and the
Node.js API backend:

- `/` — Next.js web app
- `mobile/` — Expo app for Android and iOS
- `backend/` — Express API and MongoDB services

## Requirements

- Node.js and npm
- MongoDB connection for running the backend
- Expo Go for basic mobile development, or an Android/iOS development build

## First-time setup

Clone the shared repository and install each app's dependencies:

```bash
git clone https://github.com/Mukeem001/ews-socialsync-project.git
cd ews-socialsync-project
npm ci
npm --prefix backend ci
npm --prefix mobile ci
```

Create local environment files without overwriting existing ones:

```bash
cp -n .env.example .env
cp -n backend/.env.example backend/.env
cp -n mobile/.env.example mobile/.env
```

Set the required values in each local `.env` file. In particular:

- Root `.env`: `NEXT_PUBLIC_BACKEND_URL`
- `backend/.env`: MongoDB, CORS, OAuth, and media-service configuration
- `mobile/.env`: `EXPO_PUBLIC_BACKEND_URL` and `EXPO_PUBLIC_WEB_API_URL`

Keep real credentials in local environment files or deployment settings. Never
commit `.env` files, API secrets, signing keys, or OAuth tokens. The `.env`
files are ignored by Git; the `.env.example` files contain placeholders only.
See [backend/README.md](./backend/README.md) for backend configuration and
HTTPS setup.

## Run locally

Start each app in its own terminal:

```bash
npm --prefix backend run dev
```

```bash
npm run dev
```

```bash
npm run mobile
```

The web app uses `http://localhost:3000`; the backend uses port `4000`. For a
physical phone, configure the mobile app and backend to use a LAN-reachable
address and trusted HTTPS certificates. Follow the mobile HTTPS instructions
in [backend/README.md](./backend/README.md).

## Work together safely

Each developer needs **Write** access to this repository. Add collaborators in
GitHub under **Settings → Collaborators**. Public visibility allows anyone to
view and clone the code, but only authorized collaborators can push.

Do not work directly on `main`. Each developer should use a separate branch
and open a pull request:

```bash
git switch main
git pull --ff-only origin main
git switch -c feature/short-description
# Make and test your changes
git add path/to/changed-files
git commit -m "Describe the change"
git push -u origin feature/short-description
```

Open a pull request from that branch into `main` on GitHub. Before starting
another task, update the local `main` branch and create a new branch. This keeps
both developers' work separate and makes conflicts easier to review.
