// Regole di una giornata al bar, senza grafica.
import { RECIPES } from './bar.js';

export const CHOP_TIME = 1.5, CLEAN_TIP = 1;
const DASH_SPEED = 9, DASH_TIME = 0.16, DASH_WAIT = 0.6, RADIUS = 0.32;
const WALK = 2.3; // velocità dei clienti
const DRINK_TIME = 4.5, EAT_TIME = 7;
const FLOOR = '.~';
const SOURCES = { F: ['sardine', 'raw'], B: ['bread', 'raw'], G: ['bowl', 'empty'] };
const TOPPINGS = { R: 'strawberry', H: 'honey' };
// Banchi che lavorano da soli: stato -> [stato dopo, secondi]. Niente brucia e niente trabocca.
const TIMED = { K: { empty: ['full', 2.5] }, S: { raw: ['cooked', 6] } };

const isPlate = (i) => i?.type === 'plate';
const canChop = (i) => i?.type === 'sardine' && i.state === 'raw';

// Quale ricetta è questo oggetto, se è pronto da servire.
export function dishOf(item) {
  const got = isPlate(item) && [...item.contents].sort().join();
  return Object.keys(RECIPES).find((k) => {
    const { bowl, needs } = RECIPES[k];
    return bowl ? item?.type === 'bowl' && item.state === bowl : got !== false && [...needs].sort().join() === got;
  }) ?? null;
}

export class Game {
  constructor(plan, random = Math.random) {
    this.plan = plan;
    this.random = random;
    this.tiles = [];
    this.w = plan.map[0].length;
    this.h = plan.map.length;
    plan.map.forEach((row, z) => [...row].forEach((kind, x) => {
      if (kind === '1') {
        this.chef = { x, z, dx: 0, dz: 1, held: null, moving: false, chopping: false, cleaning: false, dash: 0, dashWait: 0 };
        kind = '.';
      }
      this.tiles.push({ kind, x, z, item: null, progress: 0, dirty: [] });
    }));
    this.barZ = this.tiles.find((t) => t.kind === 'D').z;
    // Dove si può accomodare un cliente: al bancone o a un tavolino.
    this.spots = this.tiles.flatMap((t) => {
      if (t.kind === 'D') return [{ tile: t, table: false, side: 0, x: t.x, z: t.z - 0.95, dx: 0, dz: 1, aisle: t.z - 2 }];
      if (t.kind === 'A') return [-1, 1].map((side) => ({ tile: t, table: true, side, x: t.x + side * 0.78, z: t.z, dx: -side, dz: 0, aisle: t.z + 1 }));
      return [];
    });
    this.time = plan.time;
    this.coins = 0;
    this.happy = 0;
    this.missed = 0;
    this.customers = [];
    this.nextCustomer = 1;
    this.customerId = 0;
    this.closed = false;
    this.over = false;
    this.events = [];
  }

  tile(x, z) { return x < 0 || z < 0 || x >= this.w || z >= this.h ? null : this.tiles[z * this.w + x]; }
  solid(x, z) { const t = this.tile(x, z); return !t || !FLOOR.includes(t.kind); }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  waitingAt(tile) { return this.customers.filter((c) => c.spot.tile === tile && c.state === 'waiting'); }

  // Il banco davanti al barista, tollerante sugli angoli.
  target() {
    const c = this.chef;
    let best = null, bestScore = 0.45;
    const cx = Math.round(c.x), cz = Math.round(c.z);
    for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) {
      const t = this.tile(x, z);
      if (!t || (FLOOR + 'o').includes(t.kind)) continue;
      if (t.kind === 'A' && !t.dirty.length && !this.waitingAt(t).length) continue;
      const ox = x - c.x, oz = z - c.z, d = Math.hypot(ox, oz);
      if (d > 1.35) continue;
      const s = (ox * c.dx + oz * c.dz) / d - (d - 0.8) * 0.5;
      if (s > bestScore) { bestScore = s; best = t; }
    }
    return best;
  }

  update(dt, mx = 0, mz = 0) {
    if (this.over) return;
    this.move(dt, mx, mz);
    this.work(dt);
    this.updateCustomers(dt);
    this.time = Math.max(0, this.time - dt);
    if (!this.time && !this.closed) { this.closed = true; this.emit('closing'); }
    // Si chiude con calma: chi è già dentro finisce.
    if (this.closed && !this.customers.length) { this.over = true; this.emit('over'); }
  }

  move(dt, mx, mz) {
    const c = this.chef, len = Math.hypot(mx, mz);
    c.moving = len > 0.15;
    c.dash = Math.max(0, c.dash - dt);
    c.dashWait = Math.max(0, c.dashWait - dt);
    if (c.moving) { c.dx = mx / len; c.dz = mz / len; c.chopping = c.cleaning = false; }
    let v = c.moving ? this.plan.speed * Math.min(1, len) : 0;
    if (c.dash > 0) v = DASH_SPEED;
    if (!v) return;
    c.x += c.dx * v * dt;
    c.z += c.dz * v * dt;
    const cx = Math.round(c.x), cz = Math.round(c.z);
    // Prima i lati, poi gli angoli: così si scivola lungo i banconi.
    for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      if (!this.solid(cx + ox, cz + oz)) continue;
      const nx = Math.max(cx + ox - 0.5, Math.min(c.x, cx + ox + 0.5));
      const nz = Math.max(cz + oz - 0.5, Math.min(c.z, cz + oz + 0.5));
      const px = c.x - nx, pz = c.z - nz, d = Math.hypot(px, pz);
      if (d > 0 && d < RADIUS) { c.x = nx + px / d * RADIUS; c.z = nz + pz / d * RADIUS; }
    }
  }

  work(dt) {
    const c = this.chef;
    if (c.chopping) {
      const t = this.target();
      if (t?.kind !== 'C' || !canChop(t.item)) c.chopping = false;
      else {
        const before = t.progress;
        t.progress += dt / CHOP_TIME;
        if (Math.floor(before * 7) !== Math.floor(t.progress * 7)) this.emit('chop', { tile: t });
        if (t.progress >= 1) { t.item.state = 'chopped'; t.progress = 0; c.chopping = false; this.emit('ready', { tile: t }); }
      }
    }
    if (c.cleaning) {
      const t = this.target();
      if (t?.kind !== 'A' || !t.dirty.length) c.cleaning = false;
      else if ((t.progress += dt / this.plan.cleanTime) >= 1) {
        t.dirty = []; t.progress = 0; c.cleaning = false;
        this.coins += CLEAN_TIP;
        this.emit('cleaned', { tile: t, points: CLEAN_TIP });
      }
    }
    for (const t of this.tiles) {
      const step = t.item && TIMED[t.kind]?.[t.item.state];
      if (!step) continue;
      t.progress += dt / step[1];
      if (t.progress >= 1) { [t.item.state] = step; t.progress = 0; this.emit('ready', { tile: t }); }
    }
  }

  // I clienti entrano dalla porta a sinistra ed escono da quella a destra.
  updateCustomers(dt) {
    this.nextCustomer -= dt;
    // A bar vuoto il prossimo non si fa attendere troppo.
    if (this.customerId && !this.customers.length) this.nextCustomer = Math.min(this.nextCustomer, 2.5);
    if (this.nextCustomer <= 0 && !this.closed) {
      const free = this.spots.filter((s) => !this.customers.some((c) => c.spot === s && c.state !== 'leaving')
        && !s.tile.dirty.some((d) => d.side === s.side));
      if (free.length) { this.addCustomer(free[Math.floor(this.random() * free.length)]); this.nextCustomer = this.plan.every; }
    }
    for (const c of this.customers) {
      if (c.state === 'eating') { c.eat -= dt; if (c.eat <= 0) this.leave(c, true); continue; }
      if (c.state === 'waiting') {
        c.left -= dt;
        if (c.left <= 0) { this.missed++; this.leave(c, false); this.emit('expired', { customer: c }); }
        continue;
      }
      const [gx, gz] = c.path[0], ox = gx - c.x, oz = gz - c.z, d = Math.hypot(ox, oz), step = WALK * dt;
      if (d > 0.001) { c.dx = ox / d; c.dz = oz / d; }
      if (d > step) { c.x += c.dx * step; c.z += c.dz * step; continue; }
      [c.x, c.z] = c.path.shift();
      if (c.path.length) continue;
      if (c.state === 'leaving') c.state = 'gone';
      else { c.state = 'waiting'; c.dx = c.spot.dx; c.dz = c.spot.dz; this.emit('order', { customer: c }); }
    }
    this.customers = this.customers.filter((c) => c.state !== 'gone');
  }

  // Al bancone si beve; ai tavolini si mangia (finché non c'è la cucina, latte anche lì).
  addCustomer(spot) {
    const { drinks, foods, patience } = this.plan, pick = (list) => list[Math.floor(this.random() * list.length)];
    const wants = [pick(spot.table && foods.length ? foods : drinks)];
    if (spot.table && foods.length && this.random() < 0.2) wants.push(pick(drinks));
    this.customers.push({
      id: ++this.customerId, spot, wants, got: [], happy: true, state: 'entering',
      x: 0, z: -0.3, dx: 0, dz: 1, left: patience, total: patience,
      path: [[0, spot.aisle], [spot.x, spot.aisle], [spot.x, spot.z]],
    });
    this.emit('enter');
  }

  leave(c, happy) {
    const { spot } = c, door = this.w - 1;
    c.state = 'leaving';
    c.happy = happy;
    c.path = [[spot.x, spot.aisle], [door, spot.aisle], [door, -0.3]];
    if (spot.table && c.got.length) { spot.tile.dirty.push({ side: spot.side, items: c.got }); this.emit('dirty'); }
    if (happy) this.emit('thanks', { customer: c });
  }

  serve(c, item) {
    const dish = dishOf(item), i = dish ? c.wants.indexOf(dish) : -1;
    if (i < 0) return false;
    c.wants.splice(i, 1);
    c.got.push(item);
    // Prezzo pieno per metà dell'attesa, poi scende piano fino alla metà.
    const points = Math.round(RECIPES[dish].points * Math.min(1, 0.5 + c.left / c.total)) + this.plan.bonus;
    this.coins += points;
    this.emit('served', { points, customer: c });
    if (!c.wants.length) { this.happy++; c.state = 'eating'; c.eat = c.eatTime = c.spot.table ? EAT_TIME : DRINK_TIME; }
    return true;
  }

  // Tasto principale: prendi / posa / servi.
  grab() {
    const c = this.chef, t = this.target();
    if (this.over || !t) return;
    c.chopping = c.cleaning = false;
    if (t.kind === 'D' || t.kind === 'A') { // qui si serve soltanto: niente si appoggia
      if (!c.held) return;
      const waiting = this.waitingAt(t);
      if (!waiting.length) return this.emit('nobody');
      if (!waiting.some((w) => this.serve(w, c.held))) return this.emit('wrong');
      c.held = null;
      return;
    }
    if (t.kind === 'X') {
      if (isPlate(c.held) && c.held.contents.length) c.held.contents = [];
      else if (c.held) c.held = null;
      else return;
      return this.emit('trash');
    }
    if (TOPPINGS[t.kind]) {
      if (!c.held) return;
      if (c.held.type !== 'bowl' || c.held.state !== 'full') return this.emit('no');
      c.held.state = TOPPINGS[t.kind];
      return this.emit('topping', { tile: t });
    }
    // Un piatto in mano prende l'ingrediente, e viceversa.
    if (isPlate(c.held) && t.item && this.addTo(c.held, t.item)) { t.item = null; t.progress = 0; return this.emit('pick'); }
    if (isPlate(c.held) && !t.item && 'FB'.includes(t.kind)) {
      const [type, state] = SOURCES[t.kind];
      return this.emit(this.addTo(c.held, { type, state }) ? 'pick' : 'no');
    }
    if (isPlate(t.item) && c.held && this.addTo(t.item, c.held)) { c.held = null; return this.emit('drop'); }
    if (c.held) {
      if (t.item || !this.accepts(t, c.held)) return this.emit('no');
      t.item = c.held;
      t.progress = 0;
      c.held = null;
      return this.emit('drop');
    }
    if (t.item) { c.held = t.item; t.item = null; t.progress = 0; }
    else if (SOURCES[t.kind]) c.held = { type: SOURCES[t.kind][0], state: SOURCES[t.kind][1] };
    else if (t.kind === 'P') c.held = { type: 'plate', contents: [] };
    else return;
    this.emit('pick');
  }

  // Tasto secondario: taglia o pulisce se ce n'è bisogno, altrimenti scatta.
  action() {
    const c = this.chef, t = this.target();
    if (this.over) return;
    if (t?.kind === 'C' && canChop(t.item) && !c.held) { c.chopping = true; return; }
    if (t?.kind === 'A' && t.dirty.length) { c.cleaning = true; return; }
    if (c.dashWait <= 0) { c.dash = DASH_TIME; c.dashWait = DASH_WAIT; c.chopping = false; this.emit('dash'); }
  }

  accepts(t, item) {
    if (t.kind === 'S') return item.type === 'sardine' && item.state === 'raw';
    if (t.kind === 'K') return item.type === 'bowl' && item.state === 'empty';
    if (t.kind === 'C') return item.type === 'sardine';
    return t.kind === '#';
  }

  // Nel piatto entra solo ciò che può ancora diventare una ricetta.
  addTo(plate, item) {
    if (isPlate(item) || item.type === 'bowl') return false;
    const key = `${item.type}-${item.state}`, next = [...plate.contents, key];
    if (plate.contents.includes(key) || !Object.values(RECIPES).some((r) => r.needs && next.every((n) => r.needs.includes(n)))) return false;
    plate.contents = next;
    return true;
  }
}
