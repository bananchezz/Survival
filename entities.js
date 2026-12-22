'use strict';

const weapons = [
  { id: 'bat', name: 'Бита', delay: 0.48, damage: 49, capacity: 0, reload: 0 },
  { id: 'pistol', name: 'Пистолет', delay: 0.25, damage: 43, capacity: 12, reload: 1.05 },
  { id: 'shotgun', name: 'Дробовик', delay: 0.79, damage: 28, capacity: 6, reload: 1.55 },
  { id: 'rifle', name: 'Автомат', delay: 0.109, damage: 31, capacity: 30, reload: 1.45 },
];
const lootNames = {
  bat: 'Бита',
  pistol: 'Пистолет',
  shotgun: 'Дробовик',
  rifle: 'Автомат',
  ammo: 'Патроны',
  med: 'Аптечка',
  water: 'Вода',
  food: 'Консервы',
  gas: 'Канистра',
  kit: 'Ремкомплект',
};

function itemShape(id) {
  const dark = 0x202830,
    metal = 0x808d91,
    grip = 0x99572d,
    red = 0xe9432d,
    white = 0xfff7dc;
  switch (id) {
    case 'bat':
      return [
        [0, 0, 0.24, 0.085, 0.09, 0.6, grip],
        [0, 0, 0.69, 0.14, 0.15, 0.57, 0xe6a45e],
        [0, 0, 0.98, 0.14, 0.16, 0.09, metal],
        [0, 0, 0.05, 0.1, 0.1, 0.28, dark],
        [0, 0, 0.82, 0.16, 0.17, 0.08, dark],
        [0, 0, 0.65, 0.16, 0.17, 0.063, dark],
        [0, 0.02, 0.72, 0.28, 0.035, 0.04, metal],
        [0, 0.02, 0.93, 0.04, 0.28, 0.036, metal],
      ];
    case 'pistol':
      return [
        [0, 0, 0.18, 0.14, 0.16, 0.54, dark],
        [0, 0.05, 0.18, 0.148, 0.085, 0.54, metal],
        [0, -0.14, 0.02, 0.13, 0.23, 0.14, grip],
      ];
    case 'shotgun':
      return [
        [0, 0, 0.08, 0.19, 0.17, 0.57, grip],
        [0, 0.04, 0.58, 0.18, 0.13, 0.89, dark],
        [0, -0.032, 0.57, 0.17, 0.13, 0.34, grip],
        [0, 0.049, 1, 0.19, 0.14, 0.065, metal],
      ];
    case 'rifle':
      return [
        [0, 0, 0.22, 0.21, 0.23, 0.7, dark],
        [0, 0.025, 0.75, 0.13, 0.14, 0.63, metal],
        [0, 0.06, 0.65, 0.16, 0.21, 0.35, grip],
        [0, 0.17, 0.22, 0.13, 0.12, 0.29, dark],
        [0, -0.2, 0.35, 0.15, 0.27, 0.15, dark, 0, -0.28],
        [0, 0, -0.24, 0.15, 0.17, 0.29, grip],
      ];
    case 'med':
      return [
        [0, 0, 0, 0.74, 0.5, 0.38, red],
        [0, 0.29, 0, 0.32, 0.11, 0.14, dark],
        [0, 0, 0, 0.12, 0.36, 0.4, white],
        [0, 0, 0, 0.36, 0.12, 0.4, white],
      ];
    case 'water':
      return [
        [0, 0, 0, 0.31, 0.59, 0.31, 0x52c5e1],
        [0, 0.35, 0, 0.2, 0.13, 0.2, 0x20428c],
        [0, 0, 0, 0.32, 0.19, 0.32, white],
      ];
    case 'food':
      return [
        [0, 0, 0, 0.46, 0.54, 0.46, metal],
        [0, 0, 0, 0.47, 0.38, 0.47, 0xe18b21],
      ];
    case 'gas':
      return [
        [0, 0, 0, 0.65, 0.66, 0.39, red],
        [0, 0.36, 0, 0.38, 0.15, 0.28, grip],
        [-0.25, 0.4, 0, 0.15, 0.18, 0.21, dark],
        [0, 0, 0, 0.57, 0.074, 0.42, grip, 0, 0, 0.71],
        [0, 0, 0, 0.57, 0.074, 0.42, grip, 0, 0, -0.71],
      ];
    case 'kit':
      return [
        [0, 0, 0, 0.83, 0.44, 0.44, 0xffb120],
        [0, 0.25, 0, 0.32, 0.16, 0.15, dark],
        [-0.25, 0, 0, 0.1, 0.46, 0.46, dark],
        [0.25, 0, 0, 0.1, 0.46, 0.46, dark],
      ];
    case 'ammo':
      return [
        [0, 0, 0, 0.73, 0.38, 0.42, 0x536230],
        ...[0, 1, 2, 3, 4].map(i => [i * 0.13 - 0.26, 0.18, 0, 0.09, 0.27, 0.16, 0xe6ac47]),
      ];
  }
}

class Pickup {
  constructor(scene, data) {
    Object.assign(this, data);
    this.root = group(scene, this.x, 0.08, this.z);
    const gun = weapons.some(w => w.id === this.type);
    const tint = gun ? 0xffbe38 : this.type === 'med' ? 0xff6558 : 0x5cfcd8;
    this.item = group(this.root);
    const m = blocks(this.item, itemShape(this.type), Art.plain);
    if (gun) {
      m.position.z = this.type === 'pistol' ? -0.18 : -0.42;
      m.rotation.x = -0.16;
      m.scale.setScalar(1.13);
    }
    if (!Pickup.glow) {
      Pickup.glow = surface(64, 64, c => {
        const g = c.createRadialGradient(32, 32, 1, 32, 32, 32);
        g.addColorStop(0, 'white');
        g.addColorStop(0.79, '#ffffff33');
        g.addColorStop(1, '#ffffff00');
        c.fillStyle = g;
        c.fillRect(0, 0, 64, 64);
      });
      Pickup.ring = new THREE.RingGeometry(0.39, 0.425, 12);
      Pickup.materials = new Map();
    }
    if (!Pickup.materials.has(tint))
      Pickup.materials.set(tint, [
        new THREE.MeshBasicMaterial({
          color: tint,
          map: Pickup.glow,
          transparent: true,
          opacity: 0.63,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
        new THREE.MeshBasicMaterial({ color: tint }),
      ]);
    const [halo, rim] = Pickup.materials.get(tint);
    for (const obj of [new THREE.Mesh(Art.plane, halo), new THREE.Mesh(Pickup.ring, rim)]) {
      obj.rotation.x = -Math.PI / 2;
      if (obj.material === halo) obj.scale.setScalar(1.6);
      this.root.add(obj);
    }
  }
  update(p, time) {
    this.root.visible = !this.taken && dist(this, p) < 26 && (!this.b || this.b.inside);
    if (this.root.visible) {
      this.item.rotation.y = time * 1.7 + this.x;
      this.item.position.y = 0.53 + Math.sin(time * 3 + this.z) * 0.11;
    }
  }
}

class Person {
  constructor(scene, type, x, z) {
    this.x = x;
    this.z = z;
    this.type = type;
    this.root = group(scene, x, 0, z);
    this.body = group(this.root);
    this.legs = [];
    this.arms = [];
    this.phase = this.attack = this.hurt = this.kx = this.kz = 0;
    const hero = type === 'hero',
      big = type === 'heavy',
      fast = type === 'runner';
    const skin = hero ? 0xf0af76 : big ? 0x809572 : fast ? 0xb7bd60 : 0x8db461;
    const hair = hero ? 0x39271f : fast ? 0x6a3728 : 0x3e492e;
    const shirt = hero
      ? 0xfa9b30
      : big
        ? 0x454c57
        : fast
          ? 0xc64b34
          : [0x677a73, 0x687d97, 0x985446, 0x7d685c][Math.abs(Math.floor(x + z)) % 4];
    const pants = hero ? 0x304355 : big ? 0x323845 : 0x41404a;
    const black = 0x1e2227,
      red = 0xb72d20;
    this.r = big ? 0.43 : 0.3;
    this.hp = this.maxHP = hero ? 100 : big ? 173 : fast ? 45 : 75;
    this.speed = big ? 1.26 : fast ? 3.9 : 1.83;
    const figure = [
      [0, 0.93, 0, 0.68, 0.79, 0.43, shirt],
      [0, 0.62, 0, 0.71, 0.13, 0.46, black],
      [0, 1.595, 0.05, 0.63, 0.61, 0.59, skin],
      [0, 1.78, -0.01, 0.677, 0.27, 0.64, hair],
      [0, 1.48, -0.235, 0.66, 0.37, 0.11, hair],
      [0, 1.39, 0.338, 0.24, 0.072, 0.054, hero ? hair : 0x542523],
    ];
    for (const s of [-1, 1]) {
      figure.push(
        [s * 0.159, 1.577, 0.347, 0.108, 0.089, 0.056, black],
        [s * 0.158, 1.66, 0.35, 0.18, 0.052, 0.04, hair, 0, 0, s * 0.14]
      );
      if (!hero) figure.push([s * 0.166, 1.58, 0.382, 0.059, 0.054, 0.03, 0xff5523]);
      const leg = group(this.body, s * 0.185, 0.61, 0);
      blocks(leg, [
        [0, -0.25, 0, 0.29, 0.49, 0.32, pants],
        [0, -0.52, 0.045, 0.32, 0.19, 0.45, black],
      ]);
      this.legs.push(leg);
      const arm = group(this.body, s * 0.445, 1.202, 0);
      blocks(arm, [
        [0, -0.115, 0, 0.235, 0.39, 0.39, shirt],
        [0, -0.42, 0, 0.203, 0.3, 0.28, skin],
        [0, -0.562, 0.04, 0.232, 0.17, 0.27, hero ? black : skin],
      ]);
      this.arms.push(arm);
    }
    if (hero) {
      figure.push(
        [0, 1.89, 0, 0.706, 0.23, 0.69, 0xb9281b],
        [0, 1.804, 0.425, 0.72, 0.09, 0.3, 0xe54621],
        [0, 2.008, 0, 0.48, 0.06, 0.5, 0xdc4025],
        [0, 1.26, 0.03, 0.77, 0.15, 0.55, 0xd64620],
        [0, 0.965, -0.34, 0.61, 0.73, 0.36, 0x344636],
        [0, 0.992, -0.52, 0.515, 0.56, 0.14, 0x6e743e],
        [0, 1.211, -0.598, 0.55, 0.13, 0.08, 0x999152],
        [0, 0.86, -0.61, 0.39, 0.21, 0.105, 0x464d29],
        [-0.245, 1.07, 0.23, 0.107, 0.44, 0.065, 0x46422a],
        [0.245, 1.07, 0.23, 0.107, 0.44, 0.065, 0x46422a]
      );
      this.hand = group(this.body, 0.42, 1.12, 0.52);
      this.guns = weapons.map(w => blocks(this.hand, itemShape(w.id), Art.plain));
      this.equip(0);
      this.body.scale.setScalar(1.11);
      this.guns[0].scale.setScalar(1.22);
      this.ring = group(this.root, 0, 0.086, 0);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.79, 0.836, 48),
        new THREE.MeshBasicMaterial({ color: 0x73ffe0, transparent: true, opacity: 0.92 })
      );
      ring.rotation.x = -Math.PI / 2;
      this.ring.add(ring);
      blocks(
        this.ring,
        [
          [0.085, 0, 0.946, 0.257, 0.027, 0.076, 0x83ffdb, 0.57],
          [-0.085, 0, 0.946, 0.257, 0.027, 0.076, 0x83ffdb, -0.57],
        ],
        Art.glow,
        false
      );
    } else {
      this.body.scale.setScalar(big ? 1.31 : fast ? 0.98 : 1.04);
      figure.push(
        [-0.12, 1, 0.22, 0.18, 0.316, 0.04, red],
        [0.106, 0.868, 0.221, 0.21, 0.09, 0.037, red],
        [-0.19, 1.655, 0.36, 0.1, 0.224, 0.032, red],
        [0.17, 1.896, 0.04, 0.25, 0.12, 0.52, skin]
      );
      if (big)
        figure.push(
          [0, 1.013, 0, 0.848, 0.65, 0.56, 0x292f39],
          [0, 1.88, 0.04, 0.803, 0.34, 0.77, 0x252f35],
          [0, 1.008, 0.31, 0.64, 0.27, 0.1, 0x72715f],
          [0, 1.74, 0.433, 0.79, 0.11, 0.1, black]
        );
    }
    blocks(this.body, figure);
    Art.blob(this.root, 0, 0.071, 0, big ? 2.45 : 1.65, big ? 1.85 : 1.28);
    this.angle = 0;
    this.alert = 0;
    this.cool = 0;
  }
  equip(index) {
    this.guns.forEach((g, i) => (g.visible = i === index));
    this.weapon = index;
  }
  animate(dt, moving, reloading = false) {
    const hero = this.type === 'hero';
    this.phase += dt * (moving ? (hero ? 12 : this.speed * 4.3) : 2);
    this.attack = Math.max(0, this.attack - dt);
    this.hurt = Math.max(0, this.hurt - dt);
    this.root.position.set(this.x, water(this.x, this.z) ? -0.32 : 0.035, this.z);
    this.root.rotation.y = this.angle;
    this.body.position.y = moving ? Math.abs(Math.sin(this.phase)) * 0.066 : 0;
    this.body.rotation.x = (hero ? 0 : 0.14) + Math.sin(this.phase) * 0.025 - this.hurt * 1.34;
    this.body.rotation.z = hero ? 0 : Math.sin(this.phase) * 0.055;
    this.legs.forEach(
      (leg, i) => (leg.rotation.x = (i === 0 ? 1 : -1) * Math.sin(this.phase) * (moving ? 0.56 : 0.052))
    );
    if (hero) {
      const swing = this.weapon === 0 ? Math.sin((this.attack / 0.32) * Math.PI) : 0;
      this.hand.rotation.set(
        reloading ? 0.86 : this.weapon === 0 ? -0.61 + swing * 0.74 : -this.attack * 1.75,
        0.1 - swing * 1.83,
        0.08
      );
      this.hand.position.set(0.4 - swing * 0.63, 1.14 - this.attack * 0.42, 0.55);
      this.arms[1].rotation.x = -1.42 + this.attack * 0.66;
      this.arms[0].rotation.x = this.weapon === 0 ? Math.cos(this.phase) * 0.42 : -1.31;
      this.arms[0].rotation.z = this.weapon === 0 ? 0 : 0.72;
      this.ring.position.y = water(this.x, this.z) ? 0.36 : 0.083;
    } else {
      this.arms.forEach((arm, i) => (arm.rotation.x = -1.33 + Math.sin(this.phase + i * 3) * 0.17 - this.attack * 2.7));
    }
  }
}

class Car {
  constructor(scene, x, z, a, color, ruin = false) {
    this.x = x;
    this.z = z;
    this.angle = a;
    this.ruin = ruin;
    this.box = footprint(x, z, 2.18, 4.52, a);
    this.hp = ruin ? 0 : 100;
    this.vx = this.vz = this.speed = 0;
    this.root = group(scene, x, 0.06, z);
    this.root.rotation.y = a;
    const trim = 0x272b2c,
      glass = ruin ? 0x13181a : 0x254655,
      steel = ruin ? 0x513f36 : 0x899091;
    if (ruin) color = 0x483a31;
    const parts = [
      [0, 0.44, 0, 1.84, 0.32, 4.29, trim],
      [0, 0.802, 0, 2.09, 0.65, 4.32, color],
      [0, 1.355, -0.4, 1.91, 0.73, 2.55, glass],
      [0, 1.737, -0.4, 1.99, 0.16, 2.63, color],
      [0, 1.31, 1, 1.78, 0.76, 0.19, glass, 0, -0.51],
      [0, 1.13, 1.62, 1.93, 0.13, 1.067, color],
      [0, 0.81, 2.17, 1.1, 0.42, 0.12, trim],
      [0, 0.45, 2.23, 2.18, 0.27, 0.19, trim],
      [0, 0.45, -2.18, 2.18, 0.24, 0.16, trim],
    ];
    for (let i = 0; i < 6; i++) parts.push([-0.434 + i * 0.175, 0.81, 2.235, 0.068, 0.34, 0.05, steel]);
    for (const s of [-1, 1]) {
      parts.push(
        [s * 0.94, 1.41, 0.99, 0.14, 0.82, 0.16, color, 0, -0.48],
        [s * 0.94, 1.4, -1.62, 0.14, 0.72, 0.14, color],
        [s * 0.94, 1.41, -0.29, 0.12, 0.65, 0.13, color],
        [s * 1.13, 1.18, 0.7, 0.27, 0.22, 0.23, trim],
        [s * 0.765, 0.895, 2.18, 0.4, 0.24, 0.13, ruin ? trim : 0xffe6a1],
        [s * 0.82, 0.811, -2.18, 0.38, 0.24, 0.126, 0xb32c1e],
        [s * 0.76, 1.86, -0.49, 0.084, 0.14, 2.21, trim],
        [s * 1.035, 0.885, -0.36, 0.063, 0.078, 0.4, trim],
        [s * 1.037, 0.51, 0, 0.115, 0.127, 2.21, trim],
        [0, 1.94, s * 0.76 - 0.44, 1.7, 0.07, 0.092, trim]
      );
      for (const v of [-1.4, 1.4]) parts.push([s * 1.01, 0.95, v, 0.28, 0.125, 1.1, trim]);
    }
    const r = seeded(Math.abs(x * 718) | 0);
    for (let i = 0; i < (ruin ? 40 : 8); i++)
      parts.push([
        r() * 1.7 - 0.85,
        1.826,
        r() * 2.2 - 1.6,
        0.15 + r() * 0.4,
        0.024,
        0.1 + r() * 0.35,
        ruin ? 0x252524 : 0xa56127,
      ]);
    blocks(this.root, parts);
    this.wheels = [];
    if (!Car.tire) {
      Car.tire = new THREE.CylinderGeometry(0.456, 0.456, 0.34, 12).rotateZ(Math.PI / 2);
      Car.rubber = new THREE.MeshLambertMaterial({ color: 0x1c1c20, flatShading: true });
    }
    for (const s of [-1, 1])
      for (const u of [-1, 1]) {
        const wheel = group(this.root, s, 0.411, u * 1.4);
        const tire = new THREE.Mesh(Car.tire, Car.rubber);
        tire.castShadow = true;
        wheel.add(tire);
        blocks(wheel, [
          [s * 0.18, 0, 0, 0.05, 0.45, 0.45, steel],
          [s * 0.215, 0, 0, 0.045, 0.21, 0.21, trim],
        ]);
        this.wheels.push(wheel);
      }
    Art.blob(this.root, 0, 0.013, 0, 3.8, 6.85);
  }
  drive(game, dt, forward, steer, touch) {
    const speed = this.speed;
    const accel = forward * speed < 0 ? 24 : 11;
    const targetSpeed = clamp(speed + forward * accel * dt, -8, 20) * Math.exp(-dt * (forward ? 0.21 : 1.66));
    const yaw =
      this.angle + steer * dt * 2.24 * clamp(Math.abs(targetSpeed) / 3, 0, 1) * (touch ? 1 : Math.sign(targetSpeed));
    const grip = 1 - Math.exp(-dt * 6.7);
    this.vx += (Math.sin(yaw) * targetSpeed - this.vx) * grip;
    this.vz += (Math.cos(yaw) * targetSpeed - this.vz) * grip;
    const steps = Math.max(1, Math.ceil((Math.abs(targetSpeed) * dt) / 0.23));
    this.speed = targetSpeed;
    for (let i = 0; i < steps; i++) {
      const x = this.x + (this.vx * dt) / steps,
        z = this.z + (this.vz * dt) / steps;
      const next = footprint(x, z, 2.18, 4.52, yaw);
      if (game.world.blocked(next, this) || water(x, z)) {
        if (Math.abs(speed) > 3) {
          this.hp -= Math.abs(speed) * 0.85;
          game.sound.play('hit');
          game.burst(this, 1, 0xffbd53, 9);
        }
        this.speed = -speed * 0.26;
        this.vx = this.vz = 0;
        break;
      }
      this.x = x;
      this.z = z;
      this.angle = yaw;
      this.box = next;
      for (const e of game.enemies) {
        if (e.hp <= 0 || dist(this, e) > 3 || !overlap(next, footprint(e.x, e.z, e.r * 2, e.r * 2))) continue;
        if (Math.abs(speed) > 3.2) {
          game.strike(e, 220, this.vx * 0.6, this.vz * 0.6);
          this.hp -= e.type === 'heavy' ? 7 : 2;
          this.speed *= 0.96;
        } else {
          const d = dist(this, e) || 1;
          game.world.move(e, ((e.x - x) / d) * 0.23, ((e.z - z) / d) * 0.23);
        }
      }
    }
    this.root.position.set(this.x, 0.06, this.z);
    this.root.rotation.y = this.angle;
    for (const wheel of this.wheels) wheel.rotation.x += (dt * this.speed) / 0.456;
    if (Math.random() < dt * 12) {
      game.particle(
        this.x - Math.sin(this.angle) * 2.34,
        0.49,
        this.z - Math.cos(this.angle) * 2.34,
        0,
        1,
        0,
        0x999896,
        0.15,
        0.64
      );
    }
  }
}

// A shared breadth-first distance field guides the horde around buildings.
// Rebuild only when the target changes cells or the vehicle has turned.
class Pursuit {
  constructor(world) {
    this.world = world;
    this.size = 65;
    this.field = new Int16Array(this.size ** 2);
    this.queue = new Uint16Array(this.field.length);
    this.x = this.z = Infinity;
  }
  rebuild(p, car) {
    const n = this.size,
      h = n >> 1,
      x = Math.round(p.x / 0.8),
      z = Math.round(p.z / 0.8);
    if (this.x === x && this.z === z && this.car === car && this.angle === car?.angle) return;
    this.x = x;
    this.z = z;
    this.car = car;
    this.angle = car?.angle;
    const field = this.field,
      queue = this.queue;
    field.fill(-1);
    let count = 1;
    queue[0] = h * n + h;
    field[queue[0]] = 0;
    const offsets = [-1, 1, -n, n];
    for (let i = 0; i < count; i++) {
      const current = queue[i];
      for (const delta of offsets) {
        const next = current + delta;
        if (field[next] !== -1) continue;
        const u = next % n,
          v = (next / n) | 0;
        if (!u || !v || u === n - 1 || v === n - 1) continue;
        if (!this.world.free((u + x - h) * 0.8, (v + z - h) * 0.8, 0.34, 0, car)) {
          field[next] = -2;
          continue;
        }
        field[next] = field[current] + 1;
        queue[count++] = next;
      }
    }
  }
  bearing(enemy, goal) {
    const direct = Math.atan2(goal.x - enemy.x, goal.z - enemy.z);
    const n = this.size,
      h = n >> 1;
    const x = enemy.x / 0.8 - this.x + h,
      z = enemy.z / 0.8 - this.z + h;
    if (x < 2 || x > n - 3 || z < 2 || z > n - 3 || dist(enemy, goal) < 1.9) return direct;
    let score = Infinity,
      best = direct;
    for (let v = Math.round(z) - 1; v <= Math.round(z) + 1; v++)
      for (let u = Math.round(x) - 1; u <= Math.round(x) + 1; u++) {
        const d = this.field[v * n + u];
        if (d < 0) continue;
        const a = Math.atan2(u - x, v - z);
        const value = d + 0.34 * Math.hypot(u - x, v - z) - 0.66 * Math.cos(a - direct);
        if (value < score && this.world.free(enemy.x + Math.sin(a) * 0.37, enemy.z + Math.cos(a) * 0.37, enemy.r)) {
          score = value;
          best = a;
        }
      }
    return best;
  }
}

function helicopter(scene) {
  const root = group(scene),
    blade = group(root, 0, 2.52, 0),
    tail = group(root, 0.18, 1.56, -5.5);
  const c = 0xe6e1d3,
    blue = 0x294555,
    red = 0xe44625,
    black = 0x292c2d;
  const rows = [
    [0, 0.88, 0, 2.57, 2, 4.36, c],
    [0, 1.18, 1.9, 2.35, 1.45, 1.54, blue],
    [0, 0.28, 2.1, 2.42, 0.63, 1.39, red],
    [0, 1.01, -3.66, 0.47, 0.54, 4, c, 0, 0.15],
    [0, 1.53, -5.45, 0.29, 1.84, 0.77, red, 0, -0.31],
    [0, 2, 0, 1.61, 0.64, 2.33, red],
    [0, 1.73, 2.69, 0.105, 1.4, 0.069, c],
    [0, 1, -4, 2.29, 0.1, 0.6, black],
    [0, 2.36, 0, 0.28, 0.4, 0.28, black],
  ];
  for (const s of [-1, 1]) {
    rows.push(
      [s * 1.3, 1.18, 0.28, 0.08, 1.18, 2.38, blue],
      [s * 1.32, 0.39, 0, 0.058, 0.32, 4.22, red],
      [s * 1.24, -0.58, 0.16, 0.17, 0.16, 4.94, black],
      [s * 0.86, 1.02, -1.47, 1.08, 1.36, 1.28, c]
    );
    for (const z of [-1.25, 1.25]) rows.push([s * 1.118, -0.27, z, 0.16, 0.58, 0.13, black]);
  }
  blocks(root, rows);
  blocks(blade, [
    [0, 0, 0, 11.38, 0.078, 0.22, black],
    [0, 0, 0, 0.22, 0.076, 11.38, black],
  ]);
  blocks(tail, [
    [0, 0, 0, 0.09, 2.09, 0.16, black],
    [0, 0, 0, 0.09, 0.16, 2.09, black],
  ]);
  root.rotation.y = 1.1;
  return { root, blade, tail };
}

class Effects {
  constructor(scene) {
    this.parts = [];
    this.fx = new THREE.InstancedMesh(Art.cube, Art.glow, 640);
    this.ripples = new THREE.InstancedMesh(new THREE.RingGeometry(0.87, 1, 16), Art.glow, 72);
    this.fx.frustumCulled = this.ripples.frustumCulled = false;
    scene.add(this.fx, this.ripples);
    this.matrix = new THREE.Object3D();
    this.color = new THREE.Color();
  }
  add(x, y, z, vx, vy, vz, tint, size, life, kind = 'dust', angle = 0) {
    if (this.parts.length < 620) this.parts.push({ x, y, z, vx, vy, vz, tint, size, life, left: life, kind, angle });
  }
  update(dt) {
    const m = this.matrix;
    let count = 0,
      rings = 0;
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.left -= dt;
      if (p.left <= 0) {
        this.parts.splice(i, 1);
        continue;
      }
      p.x += dt * p.vx;
      p.y += dt * p.vy;
      p.z += dt * p.vz;
      const f = p.left / p.life;
      m.position.set(p.x, p.y, p.z);
      let mesh = this.fx,
        idx = count;
      if (p.kind === 'ring') {
        if (rings >= 72) continue;
        mesh = this.ripples;
        idx = rings++;
        m.scale.setScalar((1 - f) * p.size + 0.16);
        m.rotation.set(-Math.PI / 2, 0, 0);
      } else {
        count++;
        if (p.kind === 'beam') {
          m.scale.set(0.045, 0.044, p.size);
          m.rotation.set(0, p.angle, 0);
        } else {
          if (p.kind === 'dust') p.vy -= dt * 8;
          m.scale.setScalar(p.size * (p.kind === 'smoke' ? 1.5 - f : f));
          m.rotation.set(f * 4, f * 5, 0);
        }
      }
      m.updateMatrix();
      mesh.setMatrixAt(idx, m.matrix);
      mesh.setColorAt(idx, this.color.set(p.tint));
    }
    this.fx.count = count;
    this.ripples.count = rings;
    for (const obj of [this.fx, this.ripples])
      if (obj.count) {
        obj.instanceMatrix.needsUpdate = true;
        obj.instanceColor.needsUpdate = true;
      }
  }
}
