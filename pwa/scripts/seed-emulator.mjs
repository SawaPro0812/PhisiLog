// 開発用エミュレータに許可リストを入れる。エミュレータ起動中に npm run seed
process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8181';
const { initializeApp } = await import('firebase-admin/app');
const { getFirestore } = await import('firebase-admin/firestore');
initializeApp({ projectId: 'demo-phisilog' });
await getFirestore()
  .doc('config/app')
  .set({ allowedEmails: ['me@example.com', 'friend@example.com'] });
console.log('許可リストを入れました: me@example.com, friend@example.com');
