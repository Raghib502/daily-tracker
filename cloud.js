// Firebase sign-in and storage. Your settings belong in firebase-config.js, not here.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { getFirestore, collection, doc, setDoc, getDocsFromServer, query, orderBy, where, limit } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const config = window.FIREBASE_CONFIG || {};
let auth = null;

const friendly = e => {
  if (e && e.code === 'permission-denied') return { code: 'invalid_argument', userMessage: 'The database refused this account. If access is invite-only, ask the site owner to add your email. Owner: check that the new rules are published.' };
  if (e && e.code === 'resource-exhausted') return { code: 'quota_exceeded', userMessage: 'The free daily limit has been reached. Try again after it resets.' };
  if (e && e.code === 'not-found') return { code: 'unavailable', userMessage: 'No Firestore database was found. Create one in the Firebase console.' };
  return { code: 'unavailable' };
};
const guard = async work => { try { return await work(); } catch (e) { console.error(e); throw friendly(e); } };

// The same small interface the app uses for storage, backed by Firestore.
function adapter(ref) {
  const wrap = parts => ({
    orderBy: field => wrap([...parts, orderBy(field)]),
    where: (field, op, value) => wrap([...parts, where(field, op, value)]),
    limit: n => wrap([...parts, limit(n)]),
    // Always ask the server: an empty offline cache must never look like an empty database.
    get: () => guard(() => getDocsFromServer(query(ref, ...parts)))
  });
  return Object.assign(wrap([]), {
    doc: id => ({ set: data => guard(() => setDoc(doc(ref, id), data)) }),
    changedSince: time => guard(() => getDocsFromServer(query(ref, where('u', '>', time))))
  });
}

function signInScreen(auth) {
  const main = document.getElementById('main');
  main.innerHTML = '<div class="card stack" style="max-width:420px;margin:12vh auto"><h1>Daily Activity Tracker</h1><p class="muted">Sign in to open your own records on any device. Each account has separate data.</p><button type="button" class="primary" id="signin">Sign in with Google</button><p class="bad" id="signin-error" role="alert"></p></div>';
  document.getElementById('signin').onclick = async () => {
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' }); // always let people choose their own account
      await signInWithPopup(auth, provider);
    }
    catch (e) {
      const why = {
        'auth/unauthorized-domain': 'Add ' + location.hostname + ' under Authentication, Settings, Authorized domains in Firebase.',
        'auth/popup-blocked': 'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.',
        'auth/operation-not-allowed': 'Turn on the Google provider in Firebase Authentication.',
        'auth/popup-closed-by-user': 'The sign-in window was closed before you finished.'
      };
      document.getElementById('signin-error').textContent = why[e.code] || 'Sign-in failed (' + e.code + ').';
    }
  };
}

window.TrackerCloud = {
  user: () => {
    const u = auth && auth.currentUser;
    return u ? { email: u.email || '', name: u.displayName || '', photo: u.photoURL || '', created: (u.metadata && u.metadata.creationTime) || '' } : null;
  },
  email: () => (auth && auth.currentUser && auth.currentUser.email) || '',
  signOut: async () => { await signOut(auth); location.reload(); },
  ready() {
    if (!config.apiKey || config.apiKey.startsWith('PASTE')) {
      return Promise.reject({ userMessage: 'Setup is not finished. Paste your Firebase settings into firebase-config.js.' });
    }
    const app = initializeApp(config);
    auth = getAuth(app);
    const store = getFirestore(app);
    return new Promise(resolve => {
      let signedIn = null;
      onAuthStateChanged(auth, user => {
        if (signedIn) {
          // Signed out or switched account (possibly in another tab): reload so no data carries over.
          if (!user || user.uid !== signedIn) {
            document.getElementById('app-root').hidden = true;
            location.reload();
          }
          return;
        }
        if (!user) { signInScreen(auth); return; }
        signedIn = user.uid;
        document.getElementById('main').innerHTML = '<p class="empty">Loading your records…</p>';
        const col = adapter(collection(store, 'users', user.uid, 'records'));
        resolve({ db: { collection: () => col }, id: user.uid });
      });
    });
  }
};
