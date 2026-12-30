// Regole del gioco, senza grafica.
import { RECIPES } from './levels.js';

export const CHOP_TIME = 1.5, CLEAN_TIME = 1.2, CLEAN_TIP = 5;
const SPEED = 3.7, DASH_SPEED = 9, DASH_TIME = 0.16, DASH_WAIT = 0.6, RADIUS = 0.32;
const WALK = 2.6; // velocità dei clienti
const EAT_TIME = 5.5, SNACK_TIME = 2.5; // al tavolino, oppure in piedi se è tutto pieno
const FLOOR = '.~';
const SOURCES = { F: ['sardine', 'raw'], B: ['bread', 'raw'], G: ['bowl', 'empty'] };
// Banchi che lavorano da soli: stato -> [stato dopo, secondi].
const TIMED = {
  K: { empty: ['full', 2.5] },
  S: { raw: ['cooked', 6], cooked: ['burnt', 7] },
};

const isPlate = (i) => i?.type === 'plate';
const canChop = (i) => i?.type === 'sardine' && i.state === 'raw';

// Quale ricetta è questo oggetto, se è pronto da servire.
export function dishOf(item) {
  if (item?.type === 'bowl') return item.state === 'full' ? 'latte' : null;
  if (!isPlate(item)) return null;
  const got = [...item.contents].sort().join();
  return Object.keys(RECIPES).find((k) => RECIPES[k].needs && [...RECIPES[k].needs].sort().join() === got) ?? null;
}

export class Game {
  constructor(level, random = Math.random) {
    this.level = level;
    this.random = random;
    this.tiles = [];
    this.w = level.map[0].length;
    this.h = level.map.length;
    level.map.forEach((row, z) => [...row].forEach((kind, x) => {
      if (kind === '1') { this.chef = { x, z, dx: 0, dz: 1, held: null, moving: false, chopping: false, cleaning: false, dash: 0, dashWait: 0 }; kind = '.'; }
      this.tiles.push({ kind, x, z, item: null, progress: 0, dirty: [] });
    }));
    this.time = level.time;
    this.score = 0;
    this.delivered = 0;
    this.failed = 0;
    this.stools = this.tiles.filter((t) => t.kind === 'A').flatMap((t) => [-1, 1].map((side) => ({ x: t.x + side * 0.78, z: t.z, side, table: t })));
    this.barZ = this.tiles.find((t) => t.kind === 'D').z;
    this.customers = [];
    this.nextCustomer = 0.5;
    this.customerId = 0;
    this.over = false;
    this.events = [];
  }

  tile(x, z) { return x < 0 || z < 0 || x >= this.w || z >= this.h ? null : this.tiles[z * this.w + x]; }
  solid(x, z) { const t = this.tile(x, z); return !t || !FLOOR.includes(t.kind); }
  emit(type, data = {}) { this.events.push({ type, ...data }); }

  // Il banco davanti allo chef, tollerante sugli angoli.
  target() {
    const c = this.chef;
    let best = null, bestScore = 0.45;
    const cx = Math.round(c.x), cz = Math.round(c.z);
    for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) {
      const t = this.tile(x, z);
      if (!t || FLOOR.includes(t.kind) || (t.kind === 'A' && !t.dirty.length)) continue;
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
    this.time -= dt;
    if (this.time <= 0) { this.time = 0; this.over = true; this.emit('over'); }
  }

  move(dt, mx, mz) {
    const c = this.chef, len = Math.hypot(mx, mz);
    c.moving = len > 0.15;
    c.dash = Math.max(0, c.dash - dt);
    c.dashWait = Math.max(0, c.dashWait - dt);
    if (c.moving) { c.dx = mx / len; c.dz = mz / len; c.chopping = c.cleaning = false; }
    let v = c.moving ? SPEED * Math.min(1, len) : 0;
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
      if (t?.kind !== 'A') c.cleaning = false;
      else if ((t.progress += dt / CLEAN_TIME) >= 1) {
        t.dirty = []; t.progress = 0; c.cleaning = false;
        this.score += CLEAN_TIP;
        this.emit('cleaned', { tile: t, points: CLEAN_TIP });
      }
    }
    for (const t of this.tiles) {
      const step = t.item && TIMED[t.kind]?.[t.item.state];
      if (!step) continue;
      t.progress += dt / step[1];
      if (t.progress >= 1) {
        [t.item.state] = step;
        t.progress = 0;
        this.emit(t.item.state === 'burnt' ? 'burnt' : 'ready', { tile: t });
      }
    }
  }

  // I clienti entrano dalla porta a sinistra, aspettano al bancone ed escono da quella a destra.
  updateCustomers(dt) {
    this.nextCustomer -= dt;
    const free = this.tiles.filter((t) => t.kind === 'D' && !this.customers.some((c) => c.seat === t && c.atBar));
    const empty = !this.customers.some((c) => c.state !== 'leaving');
    if (free.length && (this.nextCustomer <= 0 || (empty && this.customerId && this.nextCustomer > 1.5))) {
      if (this.nextCustomer > 0) this.nextCustomer = 1.5; // bar vuoto: il prossimo arriva prima
      else { this.addCustomer(free[Math.floor(this.random() * free.length)]); this.nextCustomer = this.level.every; }
    }
    for (const c of this.customers) {
      if (c.state === 'eating') { c.eat -= dt; if (c.eat <= 0) this.leave(c, true); continue; }
      if (c.state === 'waiting') {
        c.left -= dt;
        if (c.left <= 0 && c.state === 'waiting') {
          this.score = Math.max(0, this.score - 10);
          this.failed++;
          this.leave(c, false);
          this.emit('expired', { customer: c });
        }
        continue;
      }
      const [gx, gz] = c.path[0], ox = gx - c.x, oz = gz - c.z, d = Math.hypot(ox, oz), step = WALK * dt;
      if (d > 0.001) { c.dx = ox / d; c.dz = oz / d; }
      if (d > step) { c.x += c.dx * step; c.z += c.dz * step; continue; }
      [c.x, c.z] = c.path.shift();
      if (c.path.length) continue;
      if (c.state === 'leaving') c.state = 'gone';
      else if (c.state === 'carrying') { c.state = 'eating'; c.eat = c.eatTime = EAT_TIME; c.dx = -c.stool.side; c.dz = 0; }
      else { c.state = 'waiting'; c.dx = 0; c.dz = 1; this.emit('order', { customer: c }); }
    }
    this.customers = this.customers.filter((c) => c.state !== 'gone');
  }

  addCustomer(seat) {
    const list = this.level.recipes, pick = () => list[Math.floor(this.random() * list.length)];
    const wants = [this.customerId ? pick() : list[0]]; // il primo chiede la cosa più facile
    if (this.customerId && this.random() < this.level.double) wants.push(pick());
    this.customers.push({
      id: ++this.customerId, seat, wants, got: [], atBar: true, stool: null, happy: true, state: 'entering',
      x: 0, z: -0.3, dx: 0, dz: 1,
      path: [[0, seat.z - 2], [seat.x, seat.z - 2], [seat.x, seat.z - 0.95]], left: this.level.patience, total: this.level.patience,
    });
    this.emit('enter');
  }

  // Servito: porta il cibo a un posto libero e pulito, se c'è.
  settle(c) {
    const free = this.stools.filter((s) => !this.customers.some((o) => o.stool === s) && !s.table.dirty.some((d) => d.side === s.side));
    if (!free.length) { c.state = 'eating'; c.eat = c.eatTime = SNACK_TIME; return; }
    c.stool = free.reduce((a, b) => (Math.abs(a.x - c.x) <= Math.abs(b.x - c.x) ? a : b));
    const back = c.seat.z - 2;
    c.state = 'carrying';
    c.atBar = false;
    c.path = [[c.x, back], [c.stool.x, back], [c.stool.x, c.stool.z]];
  }

  leave(c, happy) {
    c.state = 'leaving';
    c.happy = happy;
    c.atBar = false;
    if (c.stool) { c.stool.table.dirty.push({ side: c.stool.side, items: c.got }); this.emit('dirty'); }
    c.stool = null;
    const back = c.seat.z - 2, door = this.w - 1;
    c.path = [[c.x, back], [door, back], [door, -0.3]];
    if (happy) this.emit('thanks', { customer: c });
  }
  waitingAt(tile) { return this.customers.find((c) => c.seat === tile && c.state === 'waiting'); }

  serve(c, item) {
    const dish = dishOf(item), i = dish ? c.wants.indexOf(dish) : -1;
    if (i < 0) return false;
    c.wants.splice(i, 1);
    c.got.push(item);
    const points = RECIPES[dish].points + Math.ceil(5 * c.left / c.total);
    this.score += points;
    this.emit('served', { points, customer: c });
    if (!c.wants.length) { this.delivered++; this.settle(c); }
    return true;
  }

  // Tasto principale: prendi / posa.
  grab() {
    const c = this.chef, t = this.target();
    if (this.over || !t) return;
    c.chopping = c.cleaning = false;
    if (t.kind === 'A') return this.emit('no');
    const customer = t.kind === 'D' && this.waitingAt(t);
    if (t.kind === 'D') { // qui si serve soltanto: niente si appoggia
      if (!c.held) return;
      if (!customer) return this.emit('nobody');
      if (!this.serve(customer, c.held)) return this.emit('wrong');
      c.held = null;
      return;
    }
    if (t.kind === 'X') {
      if (isPlate(c.held) && c.held.contents.length) c.held.contents = [];
      else if (c.held) c.held = null;
      else return;
      return this.emit('trash');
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
    if (t?.kind === 'A') { c.cleaning = true; return; }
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

  stars() { return this.level.stars.filter((s) => this.score >= s).length; }
}
