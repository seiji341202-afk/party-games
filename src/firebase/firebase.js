import { initializeApp } from 'firebase/app';
import { getDatabase } from 'firebase/database';

const firebaseConfig = {
  apiKey: 'AIzaSyAvn-j8I8WVK6K7TW87_Os_1ZSnNzjwP5M',
  authDomain: 'mini-games-mobile-hub.firebaseapp.com',
  databaseURL: 'https://mini-games-mobile-hub-default-rtdb.asia-southeast1.firebasedatabase.app/',
  projectId: 'mini-games-mobile-hub',
  storageBucket: 'mini-games-mobile-hub.firebasestorage.app',
  messagingSenderId: '376452289647',
  appId: '1:376452289647:web:7bb5f7813f7dec8d17e99a',
};

const app = initializeApp(firebaseConfig);

export const db = getDatabase(app);