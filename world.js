'use strict';

const TAU = Math.PI * 2,
  clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const VIEW = -0.36,
  COS = Math.cos(VIEW),
  SIN = Math.sin(VIEW);
const tower = { x: 116, z: -25 };
const roadsX = [-73, -33, 7, 47],
  roadsZ = [-65, -25, 15, 55];
const paint = { stone: 0x9b9d93, iron: 0x374043, wood: 0x9a6037, red: 0xc4402c, white: 0xe9e3ce };
function seeded(n) {
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function surface(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapLinearFilter;
  return t;
}
const Art = {
  init() {
    this.cube = new THREE.BoxGeometry();
    const rnd = seeded(3422);
    this.pixel = surface(16, 16, c => {
      c.fillStyle = '#f6f5f2';
      c.fillRect(0, 0, 16, 16);
      for (let i = 0; i < 60; i++) {
        c.fillStyle = rnd() < 0.7 ? '#00000012' : '#fff9';
        c.fillRect((rnd() * 16) | 0, (rnd() * 16) | 0, 1 + ((rnd() * 3) | 0), 1);
      }
    });
    this.mat = new THREE.MeshLambertMaterial({ map: this.pixel });
    this.plain = new THREE.MeshLambertMaterial();
    this.glow = new THREE.MeshBasicMaterial();
    this.shadow = new THREE.MeshBasicMaterial({
      map: surface(64, 64, c => {
        const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, '#10151ce0');
        g.addColorStop(0.58, '#10151c99');
        g.addColorStop(1, '#10151c00');
        c.fillStyle = g;
        c.fillRect(0, 0, 64, 64);
      }),
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
    });
    this.plane = new THREE.PlaneGeometry();
  },
  blob(root, x, y, z, w, d) {
    const m = new THREE.Mesh(this.plane, this.shadow);
    m.rotation.x = -Math.PI / 2;
    m.scale.set(w, d, 1);
    m.position.set(x, y, z);
    root.add(m);
    return m;
  },
};

// Rows describe box centre, dimensions, tint and optional yaw, pitch and roll.
function blocks(parent, rows, mat = Art.mat, cast = true) {
  if (!rows.length) return;
  const mesh = new THREE.InstancedMesh(Art.cube, mat, rows.length);
  const m = new THREE.Object3D(),
    tint = new THREE.Color();
  rows.forEach(([x, y, z, w, h, d, color, ry = 0, rx = 0, rz = 0], i) => {
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.rotation.set(rx, ry, rz, 'YXZ');
    m.updateMatrix();
    mesh.setMatrixAt(i, m.matrix);
    mesh.setColorAt(i, tint.set(color));
  });
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function group(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function ground(parent, tex, x, y, z, w, d, alpha = 1) {
  const mat = new THREE.MeshLambertMaterial({ map: tex, transparent: alpha < 1, opacity: alpha });
  const m = new THREE.Mesh(Art.plane, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.scale.set(w, d, 1);
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Test two oriented footprints in the horizontal plane using both pairs of axes.
function overlap(a, b) {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  if (Math.abs(dx) > a.r + b.r || Math.abs(dz) > a.r + b.r) return false;
  const c = Math.abs(a.c * b.c + a.s * b.s),
    s = Math.abs(a.c * b.s - a.s * b.c);
  return (
    Math.abs(dx * a.c - dz * a.s) < a.w + b.w * c + b.d * s &&
    Math.abs(dx * a.s + dz * a.c) < a.d + b.d * c + b.w * s &&
    Math.abs(dx * b.c - dz * b.s) < b.w + a.w * c + a.d * s &&
    Math.abs(dx * b.s + dz * b.c) < b.d + a.d * c + a.w * s
  );
}
function footprint(x, z, w, d, a = 0, h = 2) {
  return { x, z, w: w / 2, d: d / 2, s: Math.sin(a), c: Math.cos(a), r: Math.hypot(w, d) / 2, h };
}
function bridge(z) {
  return Math.abs(z + 25) < 4.8 || Math.abs(z - 55) < 4.8;
}
function water(x, z) {
  return x > 60 && x < 76 && !bridge(z);
}
function inCity(x, z) {
  return x >= -100 && x <= 54 && z >= -85 && z <= 75;
}

class World {
  constructor(scene, groundSize = 4096) {
    this.scene = scene;
    this.rand = seeded(7081);
    this.grid = new Map();
    this.tiles = new Map();
    this.cars = [];
    this.buildings = [];
    this.trees = [];
    this.loot = [];
    this.carSpawns = [];
    this.signs = new Map();
    this.terrain(groundSize);
    this.city();
    this.forest();
    this.station();
    for (const t of this.tiles.values()) {
      t.solid = blocks(t.root, t.rows);
      blocks(t.root, t.detail, Art.plain, false);
      t.rows = t.detail = null;
      // Only visibility and instance buffers change after construction.
      t.root.updateMatrixWorld(true);
      t.root.traverse(m => {
        m.matrixAutoUpdate = false;
        m.matrixWorldAutoUpdate = false;
      });
    }
  }
  tile(x, z) {
    const i = Math.floor(x / 20),
      j = Math.floor(z / 20),
      id = i * 100 + j;
    if (!this.tiles.has(id))
      this.tiles.set(id, { x: i * 20 + 10, z: j * 20 + 10, root: group(this.scene), rows: [], detail: [], trees: [] });
    return this.tiles.get(id);
  }
  obstacle(x, z, w, d, a = 0, h = 2) {
    const b = footprint(x, z, w, d, a, h);
    const rx = Math.abs(b.c) * b.w + Math.abs(b.s) * b.d,
      rz = Math.abs(b.c) * b.d + Math.abs(b.s) * b.w;
    for (let i = Math.floor((x - rx) / 5); i <= Math.floor((x + rx) / 5); i++)
      for (let j = Math.floor((z - rz) / 5); j <= Math.floor((z + rz) / 5); j++) {
        const id = i * 100 + j;
        if (!this.grid.has(id)) this.grid.set(id, []);
        this.grid.get(id).push(b);
      }
  }
  blocked(b, skip = null, y = 0) {
    const rx = Math.abs(b.c) * b.w + Math.abs(b.s) * b.d,
      rz = Math.abs(b.c) * b.d + Math.abs(b.s) * b.w;
    if (Math.abs(b.x) + rx >= 200 || Math.abs(b.z) + rz >= 200) return true;
    for (let i = Math.floor((b.x - rx) / 5); i <= Math.floor((b.x + rx) / 5); i++)
      for (let j = Math.floor((b.z - rz) / 5); j <= Math.floor((b.z + rz) / 5); j++) {
        const cells = this.grid.get(i * 100 + j);
        if (cells) for (const o of cells) if (y < o.h && overlap(b, o)) return true;
      }
    for (const car of this.cars) if (car !== skip && y < 1.6 && overlap(b, car.box)) return true;
    return false;
  }
  free(x, z, r = 0.32, y = 0, skip) {
    return !this.blocked(footprint(x, z, 2 * r, 2 * r), skip, y);
  }
  move(actor, dx, dz) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.21));
    let moved = false;
    for (let i = 0; i < n; i++) {
      if (dx && this.free(actor.x + dx / n, actor.z, actor.r)) {
        actor.x += dx / n;
        moved = true;
      }
      if (dz && this.free(actor.x, actor.z + dz / n, actor.r)) {
        actor.z += dz / n;
        moved = true;
      }
    }
    return moved;
  }
  terrain(groundSize) {
    const r = seeded(3108);
    const grass = surface(512, 512, c => {
      c.fillStyle = '#829348';
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 10500; i++) {
        const size = i < 150 ? 20 : 2;
        c.fillStyle = ['#a6ab5766', '#b9ac5866', '#485f3166', '#38482533'][(r() * 4) | 0];
        c.fillRect((r() * 512) | 0, (r() * 512) | 0, 1 + size * r() * 2, 1 + size * r());
      }
    });
    const field = (x, z, w, d) => {
      const t = grass.clone();
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(w / 24, d / 24);
      ground(this.scene, t, x, -0.04, z, w, d);
    };
    field(-90, 0, 300, 480);
    field(158, 0, 164, 480);
    const river = surface(128, 128, c => {
      c.fillStyle = '#439ba9';
      c.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 260; i++) {
        c.fillStyle = r() < 0.5 ? '#baf4e345' : '#24546744';
        c.fillRect((r() * 128) | 0, (r() * 128) | 0, 2 + r() * 13, 1 + r());
      }
    });
    river.wrapS = river.wrapT = THREE.RepeatWrapping;
    river.repeat.set(2, 60);
    this.river = ground(this.scene, river, 68, -0.08, 0, 16, 480, 0.74);
    const bottom = grass.clone();
    bottom.wrapT = THREE.RepeatWrapping;
    bottom.repeat.y = 20;
    ground(this.scene, bottom, 68, -0.88, 0, 16, 480).material.color.set(0x5b8587);
    for (const side of [-1, 1]) {
      const bank = ground(this.scene, bottom, 68 + side * 6.5, -0.455, 0, 3.13, 480);
      bank.rotation.y = -side * 0.28;
      bank.material.color.set(0xffdb94);
    }
    const asphalt = surface(groundSize, groundSize, c => {
      c.scale(groundSize / 160, groundSize / 160);
      c.translate(104, 85);
      const rect = (col, x, z, w, d) => {
        c.fillStyle = col;
        c.fillRect(x, z, w, d);
      };
      rect('#859246', -104, -85, 160, 160);
      for (let i = 0; i < 15000; i++)
        rect(r() < 0.5 ? '#59703366' : '#bcb84366', r() * 160 - 104, r() * 160 - 85, r() * 1.5, r() * 0.6);
      for (const x of roadsX)
        for (const z of roadsZ) {
          rect('#ada797', x - 7, z - 7, 14, 40);
          rect('#ada797', x - 40, z - 7, 40, 14);
          if (x === 47) rect('#ada797', x, z - 7, 9, 14);
          if (z === -65) rect('#ada797', x - 7, -85, 14, 20);
        }
      rect('#87877d', -16, -16, 18, 23);
      rect('#a9a697', -15, -16, 16, 13);
      for (let x = -15; x <= 0; x += 3.1) rect('#dfd4ad', x, -3, 0.088, 4.6);
      for (let i = 0; i < 4; i++) rect('#dfd4ad', -15 + i * 3.1, -3, 3.1, 0.08);
      for (let x = -104; x <= 56; x += 1.55) rect('#26272e48', x, -85, 0.032, 160);
      for (let z = -85; z <= 75; z += 1.55) rect('#26272e48', -104, z, 160, 0.032);
      const lane = (x, z, horizontal) => {
        c.save();
        c.translate(x, z);
        if (horizontal) c.rotate(-Math.PI / 2);
        rect('#50545a', -5, -81, 10, 162);
        for (const s of [-1, 1]) {
          rect('#383d41', s === 1 ? 4.6 : -5, -81, 0.4, 162);
          rect('#d5cead', s * 4.44 - 0.06, -81, 0.12, 162);
          rect('#eab348', s * 0.14 - 0.06, -81, 0.12, 162);
          for (let j = -80; j < 80; j += 4) rect('#d0cfc0', s * 2.35 - 0.055, j, 0.11, 1.8);
        }
        c.restore();
      };
      for (const x of roadsX) lane(x, -5, false);
      for (const z of roadsZ) lane(-24, z, true);
      for (const x of roadsX)
        for (const z of roadsZ) {
          rect('#52565a', x - 5, z - 5, 10, 10);
          for (let i = -4; i < 4; i++) {
            rect('#d8d1b3', x + i, z - 7, 0.58, 1.7);
            rect('#d8d1b3', x - 7, z + i, 1.7, 0.58);
          }
        }
      for (let i = 0; i < 41000; i++) {
        const x = r() * 160 - 104,
          z = r() * 160 - 85;
        rect(r() < 0.5 ? '#26282516' : '#ffeebc14', x, z, r() * 0.7, 0.04 + r() * 0.26);
        if (i % 36 === 0) {
          let u = x,
            v = z;
          for (let k = 0; k < 14; k++) {
            rect('#21252c68', u, v, 0.1, 0.05);
            u += 0.08;
            v += r() > 0.5 ? 0.045 : -0.045;
          }
        }
      }
      // Worn paint, tar, mud and loose grit.
      const pix = c.getImageData(0, 0, groundSize, groundSize);
      for (let i = 0; i < pix.data.length; i += 4) {
        const n = (r() - 0.53) * 24;
        pix.data[i] += n;
        pix.data[i + 1] += n;
        pix.data[i + 2] += n;
      }
      c.putImageData(pix, 0, 0);
      for (let i = 0; i < 85; i++) {
        const x = roadsX[i % 4] + r() * 9 - 4.5,
          z = r() * 160 - 85;
        c.save();
        c.translate(x, z);
        c.rotate(r() - 0.5);
        for (let j = 0; j < 2; j++) {
          rect('#181c2542', j * 1.48, 0, 0.24, r() * 4 + 1);
          rect('#151a2033', j * 1.48 + 0.06, 0, 0.04, r() * 4);
        }
        c.restore();
      }
      const stain = (x, z, size) => {
        for (let j = 0; j < 66; j++) {
          const s = (0.03 + r() ** 4 * 0.34) * size,
            rad = (0.4 - s / size) * r() * 4 * size,
            a = r() * TAU;
          rect(j % 2 ? '#601f1bcb' : '#792822db', x + rad * Math.sin(a), z + rad * 0.7 * Math.cos(a), s, s * 0.75);
        }
      };
      for (let i = 0; i < 88; i++) stain(roadsX[i % 4] + r() * 10 - 5, r() * 160 - 85, 1.45);
      stain(4.5, 2.7, 1.35);
      stain(-3.3, -1.7, 1.2);
      stain(9, -3, 1.8);
      stain(-1, 6, 1.7);
      for (let i = 0; i < 14; i++) rect('#6c2826aa', -3.4 + i * 0.16, -1.6 + i * 0.24 + (i % 2) * 0.24, 0.13, 0.21);
      for (const x of roadsX)
        for (let z = -79; z < 75; z += 16) {
          rect('#272e34', x + 3.1, z, 0.9, 0.9);
          for (let i = 0; i < 6; i++) rect('#61625e', x + 3.15, z + 0.1 + i * 0.14, 0.8, 0.059);
        }
    });
    ground(this.scene, asphalt, -24, 0, -5, 160, 160);
    for (const z of [-25, 55]) {
      const dirt = surface(128, 128, c => {
        c.fillStyle = '#ac935e';
        c.fillRect(0, 0, 128, 128);
        for (let i = 0; i < 820; i++) {
          c.fillStyle = r() < 0.5 ? '#74593f66' : '#ebd48955';
          c.fillRect(r() * 128, r() * 128, r() * 6, 1 + r() * 3);
        }
        for (const v of [22, 89]) {
          c.fillStyle = '#86644266';
          c.fillRect(0, v, 128, 14);
        }
      });
      dirt.wrapS = THREE.RepeatWrapping;
      dirt.repeat.x = 19;
      ground(this.scene, dirt, 141, 0.01, z, 126, 5.6);
      const rows = this.tile(68, z).rows;
      rows.push([68, -0.19, z, 24, 0.4, 9.6, 0x646566]);
      for (let i = -11; i < 12; i += 2) rows.push([68 + i, 0.023, z, 1.1, 0.02, 0.15, 0xe6bc57]);
      for (const s of [-1, 1]) {
        rows.push([68, 0.7, z + s * 4.66, 24, 0.22, 0.21, paint.stone]);
        this.obstacle(68, z + s * 4.66, 24, 0.4, 0, 0.85);
        for (let i = -12; i <= 12; i += 3) rows.push([68 + i, 0.12, z + s * 4.66, 0.35, 1.45, 0.35, paint.iron]);
      }
    }
  }
  sign(root, title, w, color, y, z) {
    if (!this.signs.has(title)) {
      const t = surface(256, 40, c => {
        c.fillStyle = color;
        c.fillRect(0, 0, 256, 40);
        c.textAlign = 'center';
        c.fillStyle = '#ffefd1';
        c.font = '900 33px Arial, sans-serif';
        c.fillText(title, 128, 32, 238);
      });
      this.signs.set(title, new THREE.MeshLambertMaterial({ map: t }));
    }
    const sign = new THREE.Mesh(Art.plane, this.signs.get(title));
    sign.position.set(0, y, z);
    sign.scale.set(w, 0.93, 1);
    root.add(sign);
  }
  building(x, z, title, floors, color) {
    const t = this.tile(x, z),
      roof = group(t.root, x, 0, z),
      shell = [],
      top = [];
    const b = { x, z, roof, floors };
    this.buildings.push(b);
    const pharmacy = title === 'АПТЕКА',
      shop = pharmacy || title === 'ГАРАЖ';
    const trim = pharmacy ? 0x236360 : shop ? 0x99422d : 0x454947;
    const steel = 0x323d40,
      glass = 0x284451,
      white = paint.white,
      brick = 0xa06448;
    const wall = (cx, cz, w, d, h = 3) => {
      this.obstacle(x + cx, z + cz, w, d, 0, h);
      shell.push([x + cx, 0.32, z + cz, w, 0.64, d, trim]);
      top.push([cx, 1.83, cz, w, 2.38, d, color]);
    };
    shell.push([x, 0.015, z, 11.9, 0.05, 9, 0xc3b89e]);
    for (let i = 0; i < 11; i++) shell.push([x + i - 5, 0.05, z, 0.02, 0.01, 8.9, 0x94897b]);
    for (const s of [-1, 1]) {
      wall(5.85 * s, 0, 0.3, 9);
      wall(3.5 * s, 4.35, 5, 0.3);
      top.push([s * 1.04, 1.42, 4.53, 0.14, 2.84, 0.17, trim]);
    }
    wall(0, -4.35, 11.9, 0.3);
    top.push([0, 2.82, 4.35, 2, 0.36, 0.32, trim]);
    for (let i = 0; i < floors; i++) {
      const y = 3.3 * i;
      if (i) top.push([0, y + 1.5, 0, 12, 3, 9, color]);
      top.push([0, y + 3.16, 0, 12.27, 0.36, 9.3, trim], [0, y + 3.38, 0, 12.35, 0.1, 9.35, white]);
      for (const s of [-1, 1]) {
        const a = s * 3.46;
        top.push(
          [a, y + 1.57, 4.53, 3.8, 1.93, 0.12, steel],
          [a, y + 1.57, 4.61, 3.58, 1.7, 0.07, glass],
          [a, y + 1.92, 4.66, 3.47, 0.72, 0.03, 0x426876],
          [a, y + 0.62, 4.7, 4.1, 0.17, 0.4, white],
          [a, y + 1.58, 4.72, 0.1, 1.83, 0.1, trim],
          [a, y + 1.61, 4.71, 3.67, 0.1, 0.1, trim]
        );
        if (i === 0) {
          top.push([a, 1.16, 4.83, 3.9, 0.19, 0.09, paint.wood, 0, 0, s * 0.14]);
          top.push([a + s * 0.8, 1.51, 4.87, 1.97, 0.16, 0.11, 0xc79257, 0, 0, s * -0.47]);
        }
        for (const v of [-2.4, 0.15, 2.7]) {
          top.push(
            [s * 6.02, y + 1.56, v, 0.12, 1.75, 1.74, steel],
            [s * 6.09, y + 1.55, v, 0.04, 1.52, 1.56, glass],
            [s * 6.15, y + 0.66, v, 0.36, 0.17, 2, white],
            [s * 6.12, y + 1.58, v, 0.08, 1.64, 0.1, trim]
          );
        }
        top.push([s * 5.7, y + 1.5, 4.56, 0.36, 3, 0.18, trim]);
      }
    }
    const H = floors * 3.3 + 0.16;
    top.push([0, H, 0, 11.8, 0.14, 8.84, 0x797975]);
    for (const s of [-1, 1])
      top.push([0, H + 0.14, s * 4.43, 12.2, 0.35, 0.22, 0xc6c1ae], [s * 5.98, H + 0.14, 0, 0.22, 0.35, 9, white]);
    for (let i = -5; i < 6; i++) top.push([i, H + 0.09, 0, 0.035, 0.02, 8.6, 0x494e4a]);
    for (const v of [-3.6, -1.62]) {
      top.push([v, H + 0.43, -0.65, 1.59, 0.78, 1.5, 0xb5b5a8], [v, H + 0.84, -0.65, 1.25, 0.04, 1.21, steel]);
      for (let j = 0; j < 7; j++) top.push([v, H + 0.88, -1.18 + j * 0.17, 1.23, 0.06, 0.067, paint.stone]);
    }
    top.push([3.95, H + 0.44, 1, 1.2, 0.89, 1.25, brick], [3.95, H + 0.93, 1, 1.44, 0.15, 1.5, steel]);
    if (title) {
      top.push([0, 3.88, 4.6, 6.6, 1.23, 0.28, trim], [0, 4.51, 4.61, 6.74, 0.1, 0.32, white]);
      this.sign(roof, title, 5.7, pharmacy ? '#236360' : shop ? '#99422d' : '#454947', 3.88, 4.75);
      for (let i = 0; i < 20; i++) {
        const awning = i % 2 ? white : pharmacy ? 0xd3452d : 0xba7741;
        top.push(
          [-5.22 + i * 0.55, 2.86, 5.12, 0.55, 0.13, 1.26, awning, 0, 0.25],
          [-5.22 + i * 0.55, 2.59, 5.72, 0.55, 0.28, 0.11, awning]
        );
      }
      if (pharmacy) {
        for (const v of [-4.3, 4.3])
          top.push(
            [v, 3.8, 4.6, 1.56, 1.55, 0.29, white],
            [v, 3.8, 4.79, 0.43, 1.17, 0.12, 0xe63425],
            [v, 3.8, 4.8, 1.17, 0.43, 0.12, 0xe63425]
          );
      }
    }
    // Shelves, counter, stools and a low table leave a clear aisle to the door.
    for (const s of [-1, 1]) {
      shell.push([x + s * 4.87, 0.94, z - 1.6, 1.2, 1.88, 4, 0x755137]);
      this.obstacle(x + s * 4.87, z - 1.6, 1.2, 4, 0, 1.88);
      for (let j = 0; j < 4; j++) {
        shell.push([x + s * 4.87, 0.41 + j * 0.47, z - 1.6, 1.35, 0.09, 4, paint.wood]);
        for (let k = 0; k < 4; k++)
          shell.push([
            x + s * 4.23,
            0.6 + j * 0.47,
            z - 3 + k * 0.87,
            0.3,
            0.28,
            0.44,
            [white, paint.red, 0x458481][k % 3],
          ]);
      }
    }
    for (const [u, v, w, d, h] of [
      [0, -3.45, 5, 0.96, 1],
      [3.7, 2, 1.65, 1.4, 0.8],
      [2.43, 2, 0.62, 0.65, 0.48],
      [-4, 2.68, 2, 0.74, 0.6],
    ]) {
      shell.push([x + u, h / 2, z + v, w, h, d, paint.wood], [x + u, h, z + v, w + 0.12, 0.11, d + 0.1, 0xdeb67e]);
      this.obstacle(x + u, z + v, w, d, 0, h);
    }
    blocks(t.root, shell);
    blocks(roof, top);
    const loot = pharmacy
      ? ['pistol', 'med', 'ammo']
      : title === 'ГАРАЖ'
        ? ['gas', 'kit', 'shotgun']
        : [
            ['rifle', 'ammo', 'water'],
            ['shotgun', 'ammo', 'food'],
            ['bat', 'med', 'ammo'],
            ['pistol', 'water', 'food'],
          ][this.buildings.length % 4];
    loot.forEach((type, i) => this.loot.push({ x: x + [-1.42, 1.4, 0][i], z: z + [1, 1, -1.65][i], type, b }));
  }
  tree(x, z, size = 1, pine = false) {
    const t = this.tile(x, z),
      l = t.rows,
      r = this.rand;
    const autumn = r() < 0.17 || x === -8.6,
      base = autumn
        ? [0xab5b23, 0xe48b23, 0xf5b430]
        : pine
          ? [0x264f37, 0x357447, 0x5d9246]
          : [0x475f2a, 0x709039, 0x9dab37];
    this.obstacle(x, z, 0.58 * size, 0.58 * size, 0, 4 * size);
    l.push([x, 1.18 * size, z, 0.53 * size, 2.36 * size, 0.53 * size, 0x5e412d]);
    const start = l.length;
    const leaf = (dx, y, dz, w, h, d, col, a = 0) =>
      l.push([x + dx * size, y * size, z + dz * size, w * size, h * size, d * size, base[col], a]);
    if (pine) {
      for (let j = 0; j < 4; j++)
        leaf(0, 1.94 + j * 0.94, 0, 3.08 - j * 0.71, 1.42, 3.08 - j * 0.71, Math.min(2, j), j * 0.24);
    } else {
      leaf(0, 2.89, 0, 3.2, 2.46, 3.1, 0);
      for (let i = 0; i < 12; i++) {
        const a = i * 2.39;
        leaf(Math.cos(a) * 1.32, 2.35 + r() * 1.75, Math.sin(a) * 1.31, 1 + r(), 1.1 + r(), 1.1 + r(), i % 3, a * 0.03);
      }
      leaf(0.17, 4.13, -0.1, 2.45, 1.71, 2.3, 1);
      leaf(-0.27, 5, -0.37, 1.7, 0.52, 1.87, 2);
    }
    const tree = { x, z, size, start, end: l.length, hidden: false };
    t.trees.push(tree);
    this.trees.push(tree);
    if (inCity(x, z)) Art.blob(t.root, x, 0.032, z, 5 * size, 4 * size);
  }
  bush(x, z, size = 1) {
    const l = this.tile(x, z).rows,
      r = this.rand;
    for (let i = 0; i < 8; i++) {
      const s = size * (0.35 + r() * 0.55);
      l.push([
        x + (r() - 0.5) * size * 1.5,
        s * 0.51,
        z + (r() - 0.5) * size,
        s,
        s,
        s,
        [0x506923, 0x789030, 0x9baf3b, 0x45652c][i % 4],
        r() * 0.5,
      ]);
    }
  }
  prop(type, x, z, a = 0) {
    const t = this.tile(x, z),
      l = t.rows,
      { iron, wood, white, red } = paint;
    const add = (u, y, v, w, h, d, col, rz = 0) =>
      l.push([x + u * Math.cos(a) + v * Math.sin(a), y, z + v * Math.cos(a) - u * Math.sin(a), w, h, d, col, a, 0, rz]);
    if (type === 'lamp') {
      this.obstacle(x, z, 0.35, 0.35, a, 5);
      add(0, 0.42, 0, 0.38, 0.84, 0.38, iron);
      add(0, 2.7, 0, 0.15, 5.4, 0.15, iron);
      add(0.87, 5.41, 0, 1.95, 0.14, 0.12, iron);
      add(0.52, 4.99, 0, 1.27, 0.1, 0.1, iron, 0.54);
      add(1.86, 5.37, 0, 1.22, 0.25, 0.49, 0x252f35);
      add(1.86, 5.21, 0, 1.08, 0.12, 0.43, 0xffde8a);
      for (const y of [0.42, 0.68]) add(0, y, 0, 0.39, 0.11, 0.39, 0xd49a3d);
    } else if (type === 'cone') {
      add(0, 0.065, 0, 0.51, 0.11, 0.51, iron);
      for (let i = 0; i < 4; i++)
        add(0, 0.18 + i * 0.16, 0, 0.34 - i * 0.07, 0.16, 0.34 - i * 0.07, i === 2 ? white : 0xf16a22);
    } else if (type === 'crate') {
      this.obstacle(x, z, 1.12, 1.12, a, 1.14);
      add(0, 0.54, 0, 1.05, 1.07, 1.05, 0x9e6d3e);
      for (const s of [-1, 1]) {
        add(s * 0.44, 0.56, 0, 0.13, 1.15, 1.12, 0xd4a265);
        add(0, 0.56, s * 0.48, 1.1, 0.14, 0.13, 0xc18a52, 0.74);
        add(0, 1.08, s * 0.46, 1.1, 0.09, 0.13, 0xc18a52);
      }
    } else if (type === 'drum') {
      this.obstacle(x, z, 0.77, 0.77, a, 1.1);
      add(0, 0.54, 0, 0.75, 1.08, 0.75, red);
      for (const y of [0.1, 0.79, 1.07]) add(0, y, 0, 0.79, 0.07, 0.79, iron);
      add(0, 0.53, 0, 0.765, 0.19, 0.765, white);
    } else {
      const fence = type === 'fence';
      this.obstacle(x, z, 3.2, 0.38, a, 1.15);
      for (const s of [-1, 1]) {
        add(s * 1.24, 0.54, 0, 0.16, 1.08, 0.18, wood);
        if (!fence) add(s * 1.24, 0.11, 0, 0.22, 0.19, 0.94, iron);
      }
      for (const y of [0.53, 0.98]) {
        add(0, y, 0, 3.24, 0.31, 0.16, fence ? wood : white);
        if (!fence) for (let j = -1.38; j < 1.6; j += 0.55) add(j, y, 0.092, 0.27, 0.31, 0.04, red, -0.35);
      }
    }
  }
  city() {
    const r = this.rand;
    this.building(-6.5, -8.7, 'АПТЕКА', 1, 0xdac6a0);
    this.building(20, -8.7, 'ГАРАЖ', 1, 0xcc9468);
    this.carSpawns.push(
      [5.65, -5.15, 2.42, 0xea912b],
      [8.8, 7.9, -0.47, 0x42382e, true],
      [-12.6, -1.2, 0.25, 0x3e8385]
    );
    for (const x of [-85, -60, -46, -20, -6, 20, 34])
      for (const z of [-76, -51, -36, -9, 4, 30, 44, 66]) {
        if (((x === -6 || x === 20) && (z === -9 || z === 4)) || (x === -20 && z === 4)) continue;
        if (r() < 0.22) {
          this.tree(x, z, 1.3);
          this.tree(x + 4, z + 1, 0.9);
          this.bush(x - 2, z + 2, 1.5);
          continue;
        }
        const n = this.buildings.length;
        this.building(
          x,
          z,
          n % 4 === 0 ? 'МАРКЕТ' : n % 5 === 0 ? 'КАФЕ' : '',
          r() < 0.55 ? 1 : 2 + (n % 2),
          [0xaccaac, 0xad6e4c, 0xc79962, 0x70858a, 0xd1bb97][n % 5]
        );
      }
    for (const x of roadsX) {
      for (let z = -85; z < 75; z += 1) {
        const t = this.tile(x, z);
        for (const s of [-1, 1]) {
          if (!roadsZ.some(v => Math.abs(v - z - 0.5) < 5)) {
            t.rows.push([x + s * 5.09, 0.075, z + 0.5, 0.21, 0.15, 0.98, 0xb7b8ab]);
            if (r() < 0.17) this.grass(x + s * 5.33, z, 8);
          }
          if (z % 20 === -2 && !roadsZ.some(v => Math.abs(v - z) < 6))
            this.prop('lamp', x + s * 5.64, x === 7 && z === -2 && s === -1 ? -7.4 : z, s === 1 ? Math.PI : 0);
        }
        if (z % 20 === 6) this.prop('lamp', x - 5.64, z);
      }
      for (const z of [-55, -36, -13, 23, 48, 68]) {
        this.carSpawns.push([
          x + (r() < 0.5 ? 2.9 : -2.9),
          z,
          r() * 0.58 + (r() < 0.5 ? 0 : 3),
          [0x477f81, 0xd66232, 0xcbbd94, 0x8a4430][(r() * 4) | 0],
          r() < 0.45,
        ]);
      }
    }
    for (const z of roadsZ)
      for (let x = -104; x < 56; x++) {
        if (roadsX.some(v => Math.abs(v - x - 0.5) < 5)) continue;
        for (const s of [-1, 1]) this.tile(x, z).rows.push([x + 0.5, 0.075, z + s * 5.09, 0.98, 0.15, 0.21, 0xacb0a7]);
        if (x % 22 === 0) this.prop('lamp', x, z - 5.6, -Math.PI / 2);
      }
    for (const p of [
      ['crate', -2, -3.3, 0.09],
      ['crate', -2.8, -2.14, -0.16],
      ['drum', -0.98, -2.36],
      ['crate', -10.2, -2.85, 0.1],
      ['drum', -9.16, -2.8],
      ['drum', -9.7, -1.77],
      ['cone', 3.08, -1.56],
      ['cone', 6.2, 5.25],
      ['cone', 2.92, 4.87],
      ['barricade', 4.32, 5.7, -0.14],
      ['barricade', 10.7, -7, 0.6],
      ['fence', -7.37, 2.53],
      ['fence', -10.61, 2.53],
      ['fence', -4.13, 2.53],
      ['fence', -2.48, 4.04, 1.57],
      ['crate', -1.42, 5.48, 0.24],
      ['drum', -0.64, 6.51],
      ['cone', -0.83, -1.5],
    ])
      this.prop(...p);
    for (const [x, z, s] of [
      [-8.6, 4.75, 1.23],
      [-4.36, 6.5, 1.04],
      [-12.5, 3.98, 0.93],
      [14.2, 2.8, 1.25],
      [16, 8, 1.25],
      [-15, -6, 1.3],
      [-0.56, -8, 0.9],
    ])
      this.tree(x, z, s);
    for (let i = 0; i < 32; i++) {
      this.bush(-3.3 - r() * 12, 3.12 + r() * 3, 1.15);
      this.bush(13.45 + r() * 2, 9 - r() * 12);
    }
    for (const [x, z] of [
      [-3.7, 1.8],
      [-1.2, -4],
      [-11.4, -3.7],
      [0.37, -7],
      [0.6, 5.38],
      [1.84, 8.2],
      [-5, 7.6],
    ])
      this.bush(x, z);
    for (let i = 0; i < 650; i++) {
      const x = r() * 154 - 100,
        z = r() * 160 - 85;
      if (this.free(x, z, 0.4) && !roadsX.some(v => Math.abs(x - v) < 6.6) && !roadsZ.some(v => Math.abs(z - v) < 6.6))
        this.grass(x, z, 10);
    }
    for (let i = 0; i < 2500; i++) {
      const x = i < 90 ? r() * 19 - 8 : r() * 157 - 102,
        z = i < 90 ? r() * 13 - 5 : r() * 160 - 85;
      const s = 0.044 + r() ** 4 * 0.25;
      this.tile(x, z).detail.push([
        x,
        0.024,
        z,
        s,
        0.02,
        s * 0.67,
        [0xd4cab0, 0x5c5143, 0x393e3d, 0xaf6935, 0xd8d4b8][i % 5],
        r() * TAU,
      ]);
    }
    // A derelict roadside verge breaking through the parking lot.
    for (let i = 0; i < 110; i++) {
      const x = -2.7 - r() * 11,
        z = 2.96 + r() * 4.29;
      this.tile(x, z).detail.push([
        x,
        0.024,
        z,
        0.45 + r() * 1.28,
        0.03,
        r() + 0.56,
        [0x777e43, 0x8b8b45, 0x616d38][i % 3],
      ]);
      this.grass(x, z, 4);
    }
  }
  grass(x, z, n) {
    const r = this.rand,
      l = this.tile(x, z).detail;
    for (let j = 0; j < n; j++) {
      const h = 0.12 + r() * 0.33;
      l.push([
        x + r() - 0.5,
        h / 2,
        z + r() - 0.5,
        0.068,
        h,
        0.092,
        [0xa4ad41, 0x928539, 0x66752e][j % 3],
        r(),
        0,
        r() - 0.5,
      ]);
    }
  }
  forest() {
    const r = this.rand;
    for (let i = 0; i < 9100; i++) {
      const x = r() * 398 - 199,
        z = r() * 398 - 199;
      if (
        inCity(x, z) ||
        (x > 56 && x < 80) ||
        (x > 51 && (Math.abs(z + 25) < 4.4 || Math.abs(z - 55) < 4.4)) ||
        Math.hypot(x - 116, z + 25) < 13
      )
        continue;
      if (i < 2350) this.tree(x, z, 0.72 + r() * 0.72, r() < 0.68);
      else if (i < 3700) this.bush(x, z, 0.7 + r() * 0.8);
      else if (i < 4500) {
        const s = 0.47 + r() * 1.12;
        this.tile(x, z).rows.push(
          [x, 0.27 * s, z, s, 0.76 * s, s, 0x848786, 0.4, 0.15, 0.1],
          [x - 0.4 * s, 0.21 * s, z, 0.6 * s, 0.55 * s, s * 0.8, paint.stone]
        );
        this.obstacle(x, z, s, s, 0.4, s * 0.61);
      } else this.grass(x, z, 6);
    }
    for (let i = 0; i < 860; i++) {
      const z = r() * 395 - 198;
      if (!bridge(z)) this.grass(i % 2 ? 59 : 77, z, 7);
    }
  }
  station() {
    const { x, z } = tower,
      t = this.tile(x, z),
      l = t.rows;
    const red = 0xe34c32,
      white = paint.white;
    for (let j = 0; j < 6; j++) {
      const w = 2.6 - 0.35 * j,
        col = j % 2 ? white : red,
        y = 1 + j * 2;
      for (const s of [-1, 1]) {
        for (const u of [-1, 1])
          l.push([x + (s * w) / 2, y, z + (u * w) / 2, 0.19, 2.1, 0.19, col, 0, -u * 0.086, s * 0.086]);
        l.push(
          [x, y - 1, z + (s * w) / 2, w, 0.16, 0.17, col],
          [x + (s * w) / 2, y - 1, z, 0.17, 0.16, w, col],
          [x, y, z + (s * w) / 2, 0.11, Math.hypot(2, w), 0.11, col, 0, 0, s * Math.atan(w / 2)],
          [x + (s * w) / 2, y, z, 0.11, Math.hypot(2, w), 0.11, col, Math.PI / 2, 0, s * Math.atan(w / 2)]
        );
      }
    }
    l.push(
      [x, 12, z, 1.42, 0.25, 1.42, white],
      [x, 13, z, 0.16, 2, 0.16, red],
      [x, 1, z + 1.6, 1.6, 2, 0.65, paint.iron],
      [x, 1.35, z + 1.96, 1.12, 0.54, 0.11, 0x62eeb7]
    );
    this.beacon = blocks(t.root, [[x, 14, z, 0.43, 0.48, 0.43, 0xff4023]], Art.glow, false);
    this.obstacle(x, z, 3, 3.9);
    for (let i = 0; i < 3; i++) {
      this.prop('crate', x - 6 + i * 1.16, z - 5);
      this.loot.push({ x: x - 5 + i * 2, z: z - 3.5, type: ['rifle', 'ammo', 'med'][i] });
      this.loot.push({ x: x + 6, z: z + i * 1.8, type: 'ammo' });
    }
    for (const s of [-1, 1]) {
      this.tree(x + s * 9.7, z + 5.9, 1.08, true);
      this.tree(x + s * 11.4, z - 6.1, 1.2);
      this.bush(x + s * 7.7, z + 6.9, 1.3);
      this.bush(x + s * 8.3, z - 3.1, 1.4);
      this.prop('cone', x + s * 4.1, z + 4.4);
      this.prop('drum', x + s * 7.4, z - 4.1);
      this.prop('barricade', x + s * 6.6, z + 9.5, s * 0.16);
      for (let j = 0; j < 20; j++) this.grass(x + s * (4.4 + this.rand() * 6), z + 3.6 + this.rand() * 7, 4);
    }
    const pad = ground(
      t.root,
      surface(128, 128, c => {
        c.fillStyle = '#696e69';
        c.fillRect(0, 0, 128, 128);
        c.strokeStyle = '#e3c859';
        c.lineWidth = 5;
        c.beginPath();
        c.arc(64, 64, 59, 0, TAU);
        c.stroke();
        c.fillStyle = '#e3c859';
        c.font = '900 72px Arial';
        c.fillText('H', 37, 90);
      }),
      x,
      0,
      z + 8,
      7.4,
      7.4
    );
    pad.material.color.set(0xdcdad4);
  }
  update(p, time, range) {
    this.river.material.map.offset.y = time * 0.056;
    this.beacon.visible = time % 1.3 < 0.8;
    for (const b of this.buildings) {
      const dx = p.x - b.x,
        dz = p.z - b.z;
      b.inside = Math.abs(dx) < 6.18 && Math.abs(dz) < 4.85;
      const extra = b.floors * 2.35;
      b.roof.visible = !(b.inside || (dz < -4 && dz > -4.7 - extra && Math.abs(dx + SIN * extra * 0.52) < 6.3));
    }
    const transform = (this.treeMatrix ??= new THREE.Matrix4()),
      empty = (this.emptyMatrix ??= new THREE.Matrix4().makeScale(0, 0, 0));
    for (const t of this.tiles.values()) {
      t.root.visible = Math.abs(t.x - p.x) < range + 18 && Math.abs(t.z - p.z) < range + 18;
      if (!t.root.visible || !t.trees.length) continue;
      for (const tree of t.trees) {
        const dx = tree.x - p.x,
          dz = tree.z - p.z,
          depth = dx * SIN + dz * COS;
        const hide = depth > -0.8 && depth < 5 * tree.size && Math.abs(dx * COS - dz * SIN) < 2.06 * tree.size;
        if (tree.hidden === hide) continue;
        tree.hidden = hide;
        if (hide) tree.saved = [];
        for (let i = tree.start; i < tree.end; i++) {
          if (hide) {
            t.solid.getMatrixAt(i, transform);
            tree.saved.push(transform.clone());
            t.solid.setMatrixAt(i, empty);
          } else t.solid.setMatrixAt(i, tree.saved[i - tree.start]);
        }
        t.solid.instanceMatrix.needsUpdate = true;
      }
    }
  }
}
