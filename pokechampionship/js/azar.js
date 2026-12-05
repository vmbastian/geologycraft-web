// Generador aleatorio con semilla. Misma semilla, mismos resultados en cualquier navegador.

function hash(str) {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0; i < str.length; i++) {
    const k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  return (h1 ^ h2 ^ h3 ^ h4) >>> 0;
}

export class Azar {
  constructor(semilla) {
    if (semilla === undefined || semilla === null) semilla = Math.floor(Math.random() * 2 ** 32);
    this.s = typeof semilla === "number" ? semilla >>> 0 : hash(String(semilla));
  }
  random() {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  randint(a, b) { return a + Math.floor(this.random() * (b - a + 1)); }
  choice(arr) { return arr[Math.floor(this.random() * arr.length)]; }
  choices(arr, pesos) {
    const total = pesos.reduce((s, x) => s + x, 0);
    let r = this.random() * total;
    for (let i = 0; i < arr.length; i++) { r -= pesos[i]; if (r < 0) return arr[i]; }
    return arr[arr.length - 1];
  }
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  sample(arr, k) { return this.shuffle([...arr]).slice(0, k); }
}

// Generador que depende solo de las claves (copa del día, etc.)
export function derivar(...claves) { return new Azar(claves.join("|")); }
