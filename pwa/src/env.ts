const raw = import.meta.env;
const str = (v: string | undefined): string => (v ?? '').trim();

export const env = {
  firebase: {
    apiKey: str(raw.VITE_FIREBASE_API_KEY),
    authDomain: str(raw.VITE_FIREBASE_AUTH_DOMAIN),
    projectId: str(raw.VITE_FIREBASE_PROJECT_ID),
    storageBucket: str(raw.VITE_FIREBASE_STORAGE_BUCKET),
    messagingSenderId: str(raw.VITE_FIREBASE_MESSAGING_SENDER_ID),
    appId: str(raw.VITE_FIREBASE_APP_ID),
  },
  useEmulator: str(raw.VITE_USE_EMULATOR) === 'true',
} as const;
