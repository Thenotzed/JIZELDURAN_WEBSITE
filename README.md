# Class Grade Portal

A simple web prototype where students sign in to view their grades and a teacher posts/updates them in real time, powered by **React + Vite** and **Firebase (Auth, Firestore, Hosting)**.

## Quick Setup (5 Minutes)

### 1. Create a Firebase Project
1. Go to [console.firebase.google.com](https://console.firebase.google.com/) and create a new project.
2. **Enable Authentication**: Go to **Build → Authentication → Sign-in method** and enable **Email/Password**.
3. **Create Firestore Database**: Go to **Build → Firestore Database → Create database** (start in production mode).
4. **Register a Web App**: Go to **Project Settings → Your apps → Web (`</>`)** and copy the config values.

### 2. Add Your Config Locally
Copy `.env.example` to `.env.local` and paste your Firebase Web App values:

```bash
cp .env.example .env.local
```

### 3. Deploy Firestore Security Rules
Install/run Firebase CLI and deploy `firestore.rules` (or paste the contents of `firestore.rules` into **Firestore Database → Rules** in the Firebase Console):

```bash
npx firebase-tools@latest login
npx firebase-tools@latest use --add
npx firebase-tools@latest deploy --only firestore:rules
```

### 4. Run Locally
```bash
npm install
npm run dev
```

### 5. Set Your Mom's Account as Teacher
1. Open the app and have your mom **Create an account** (it starts as `student` for security).
2. In the Firebase Console, open **Firestore Database → `users` → her document** and change `role` from `"student"` to `"teacher"`.
3. The app updates automatically to show the **Teacher Dashboard**!

### 6. Deploy Live (Optional)
```bash
npm run build
npx firebase-tools@latest deploy --only hosting
```
