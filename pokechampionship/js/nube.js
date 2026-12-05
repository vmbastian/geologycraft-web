// Conexión con Firebase. Inicio de sesión con Google, colección en la nube y ranking de la Copa del día.
// Si no hay configuración, todo esto queda apagado y el juego sigue funcionando sin cuentas.
import { firebaseConfig } from "./firebase-config.js";

const V = "13.4.0";
let fb = null;

export const nubeActiva = () => !!firebaseConfig;
export const usuario = () => (fb ? fb.auth.currentUser : null);

export async function iniciarNube(alCambiarUsuario) {
  if (!firebaseConfig) return false;
  const base = `https://www.gstatic.com/firebasejs/${V}`;
  const [A0, A, F] = await Promise.all([import(`${base}/firebase-app.js`), import(`${base}/firebase-auth.js`), import(`${base}/firebase-firestore.js`)]);
  const app = A0.initializeApp(firebaseConfig);
  fb = { auth: A.getAuth(app), db: F.getFirestore(app), A, F };
  A.onAuthStateChanged(fb.auth, (u) => alCambiarUsuario(u));
  return true;
}

export async function entrar() {
  const proveedor = new fb.A.GoogleAuthProvider();
  await fb.A.signInWithPopup(fb.auth, proveedor);
}
export async function salir() { await fb.A.signOut(fb.auth); }

// ----- Colección -----
export async function bajarColeccion() {
  const u = usuario(); if (!u) return null;
  const s = await fb.F.getDoc(fb.F.doc(fb.db, "usuarios", u.uid));
  return s.exists() ? s.data().coleccion || null : null;
}
export async function subirColeccion(col) {
  const u = usuario(); if (!u) return;
  await fb.F.setDoc(fb.F.doc(fb.db, "usuarios", u.uid),
    { nombre: (u.displayName || "Entrenador").slice(0, 40), coleccion: col, actualizado: fb.F.serverTimestamp() }, { merge: true });
}

// ----- Copa del día -----
// Cada cuenta puede registrar un solo resultado por día (las reglas no permiten editarlo después).
export async function enviarCopaDia(fecha, { equipo, puntaje, ronda, dif, campeon }) {
  const u = usuario(); if (!u) return false;
  const ref = fb.F.doc(fb.db, "copaDia", fecha, "resultados", u.uid);
  if ((await fb.F.getDoc(ref)).exists()) return false;
  await fb.F.setDoc(ref, { nombre: (u.displayName || "Entrenador").slice(0, 40), foto: u.photoURL || "",
    equipo: String(equipo).slice(0, 30), puntaje, ronda, dif, campeon: !!campeon, ts: fb.F.serverTimestamp() });
  return true;
}
export async function rankingCopaDia(fecha, n = 25) {
  const F = fb.F;
  const q = F.query(F.collection(fb.db, "copaDia", fecha, "resultados"), F.orderBy("puntaje", "desc"), F.limit(n));
  return (await F.getDocs(q)).docs.map((d) => ({ uid: d.id, ...d.data() }));
}
