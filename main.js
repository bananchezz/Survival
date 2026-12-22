'use strict';

class Game {
  constructor() {
    this.settings = loadSettings();
    this.sound = new Soundscape(this.settings);
    this.renderer = new THREE.WebGLRenderer({
      canvas: $('game'),
      antialias: this.settings.quality === 2,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xe4c89e);
    this.scene.fog = new THREE.Fog(0xe4c89e, 26, 63);
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.25, 135);
    this.center = new THREE.Vector3();
    this.cursor = new THREE.Vector3();
    this.ray = new THREE.Raycaster();
    this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.aimBox = new THREE.Box3();
    this.zoom = this.zoomTarget = 23.8;
    this.sun = new THREE.DirectionalLight();
    this.sun.castShadow = true;
    Object.assign(this.sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 0.5, far: 115 });
    this.sun.shadow.normalBias = 0.035;
    this.sun.shadow.bias = -0.00022;
    this.sun.shadow.radius = 1.6;
    this.ambient = new THREE.AmbientLight();
    this.sky = new THREE.HemisphereLight(0xfff4e3, 0xbd9377, 0.67);
    this.scene.add(this.sun, this.sun.target, this.ambient, this.sky);
    this.lamps = [0, 1, 2].map(i => {
      const light = new THREE.SpotLight(0xffe6ae, 0, 21, i ? 0.41 : 0.52, 0.7, 1.35);
      this.scene.add(light, light.target);
      return light;
    });
    this.flash = new THREE.PointLight(0xff9b35, 0, 4);
    this.scene.add(this.flash);
    this.quality();
    window.addEventListener('resize', () => this.resize());
    Art.init();
    this.world = new World(
      this.scene,
      Math.min(this.renderer.capabilities.maxTextureSize, this.settings.quality === 2 ? 4096 : 2048)
    );
    this.world.cars = this.world.carSpawns.map(data => new Car(this.scene, ...data));
    this.pickups = this.world.loot.map(item => new Pickup(this.scene, item));
    this.player = new Person(this.scene, 'hero', 0, 0);
    this.player.angle = 1.29;
    this.player.animate(0, false);
    this.meds = 2;
    this.stamina = 100;
    this.owned = [true, false, false, false];
    this.mag = [0, 0, 0, 0];
    this.reserve = [0, 0, 0, 0];
    this.reload = 0;
    this.elapsed = this.time = this.stage = this.kills = this.hit = this.noise = this.shotWait = 0;
    this.foot = 0.2;
    this.wave = 60;
    this.spawnIn = 4;
    this.pathTimer = 0;
    this.minutes = 16 * 60 + 40;
    this.enemies = [];
    this.pursuit = new Pursuit(this.world);
    this.effects = new Effects(this.scene);
    this.heli = helicopter(this.scene);
    this.heli.root.visible = false;
    for (const data of [
      [5.4, 1.35],
      [10.3, -4.8],
      [8.6, 4.2, 'heavy'],
      [-6.75, 0.05],
      [-0.37, 8.5],
      [1, -10],
      [12, -12, 'heavy'],
      [-13, 3],
      [-13, -18, 'heavy'],
      [18, 1],
      [9, 17],
    ]) {
      this.spawn(...data);
    }
    this.ui = new Interface(this);
    this.track(1);
    this.render(0, true);
    $('loading').hidden = true;
    this.last = this.sample = performance.now();
    this.frames = 0;
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }
  resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.fov = innerWidth < innerHeight ? Math.min(61, 40 / Math.sqrt(this.camera.aspect)) : 40;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight, false);
  }
  quality() {
    const q = this.settings.quality;
    const r = this.renderer;
    this.maxRatio = Math.min(window.devicePixelRatio || 1, [0.78, 1.18, 1.75][q]);
    this.slowSamples = this.fastSamples = 0;
    r.setPixelRatio(this.maxRatio);
    r.shadowMap.enabled = q > 0;
    r.shadowMap.type = q === 2 ? THREE.PCFShadowMap : THREE.BasicShadowMap;
    const shadow = this.sun.shadow;
    shadow.mapSize.setScalar(q === 2 ? 2048 : 1024);
    if (shadow.map) {
      shadow.map.dispose();
      shadow.map = null;
    }
    this.scene.traverse(obj => {
      if (obj.material) obj.material.needsUpdate = true;
    });
    this.resize();
  }
  zoomBy(delta) {
    this.zoomTarget = clamp(this.zoomTarget + delta, 14, 39);
  }
  track(dt) {
    const p = this.player;
    const f = 1 - Math.exp(-dt * 9);
    this.center.x += (p.x - this.center.x) * f;
    this.center.z += (p.z - this.center.z) * f;
    this.zoom += (this.zoomTarget + (this.car ? 4 : 0) - this.zoom) * f;
    const tilt = (57 * Math.PI) / 180,
      l = this.zoom * Math.cos(tilt);
    this.camera.position.set(this.center.x + SIN * l, this.zoom * Math.sin(tilt), this.center.z + COS * l);
    this.camera.lookAt(this.center);
    this.camera.updateMatrixWorld();
    this.scene.fog.near = this.zoom * 1.17;
    this.scene.fog.far = this.zoom * 2.08;
  }
  lighting(dt) {
    const p = this.player,
      t = ((this.minutes % 1440) / 1440) * TAU;
    const daylight = clamp(-Math.cos(t) * 2 + 0.14, 0, 1);
    const gold = 1 - Math.abs(2 * daylight - 1);
    this.sun.position.set(p.x + Math.sin(t) * 34, 15 + Math.abs(Math.cos(t)) * 30, p.z - 17);
    this.sun.target.position.set(p.x, 0, p.z);
    this.sun.color.setRGB(
      0.37 + 0.63 * daylight,
      0.51 + 0.31 * daylight - 0.26 * gold,
      1 - 0.42 * daylight - 0.35 * gold
    );
    this.sun.intensity = 1.04 + 3.41 * daylight;
    this.ambient.color.setRGB(0.32 + 0.35 * daylight, 0.44 + 0.36 * daylight, 0.82 + 0.18 * daylight);
    this.ambient.intensity = 0.54 + 0.62 * daylight;
    this.sky.intensity = 0.2 + 0.68 * daylight;
    this.scene.fog.color.setRGB(0.04 + daylight * 0.82, 0.08 + daylight * 0.61, 0.18 + daylight * 0.31);
    this.scene.background.copy(this.scene.fog.color);
    this.dark = 1 - daylight;
    const dx = Math.sin(p.angle),
      dz = Math.cos(p.angle);
    this.lamps.forEach((lamp, i) => {
      const carLamp = i > 0;
      const active = carLamp ? !!this.car : !this.car;
      lamp.intensity = this.settings.quality && active ? this.dark * (carLamp ? 67 : 82) : 0;
      lamp.visible = lamp.intensity > 0;
      const shift = carLamp ? (i === 1 ? 0.76 : -0.76) : 0.18,
        reach = carLamp ? 2.36 : 0.52;
      lamp.position.set(p.x + dx * reach + dz * shift, carLamp ? 0.96 : 1.55, p.z + dz * reach - dx * shift);
      lamp.target.position.set(p.x + dx * 11 + dz * shift, 0, p.z + dz * 11 - dx * shift);
    });
    this.flash.intensity = Math.max(0, this.flash.intensity - dt * 116);
  }
  begin() {
    if (this.started) return;
    this.started = true;
    this.ui.radio('Приём! В аптеке у дороги остались оружие и припасы. Заберите их.');
  }
  pause() {
    if (this.ending) return;
    this.paused = !this.paused;
    this.ui.menu();
    if (this.paused) {
      this.sound.update(null, false);
      this.sound.ctx?.suspend().catch(() => {});
    } else {
      this.sound.unlock();
      this.last = this.sample = performance.now();
      this.frames = 0;
    }
  }
  restart() {
    location.reload();
  }
  finish(status) {
    this.paused = true;
    this.ending = status;
    this.sound.update(null, false);
    this.sound.play(status);
    this.ui.menu(status);
  }
  goal() {
    let item;
    if (this.stage === 0)
      item = this.pickups.find(p => !p.taken && p.type === (this.owned.slice(1).some(Boolean) ? 'med' : 'pistol'));
    if (this.stage === 1) item = this.pickups.find(p => !p.taken && p.type === (this.gas ? 'kit' : 'gas'));
    if (item) return item.b && !item.b.inside ? { x: item.b.x, z: item.b.z + 4.9 } : item;
    return { x: tower.x, z: tower.z + (this.stage === 4 ? 8 : 2.55) };
  }
  progress() {
    if (!this.stage && this.supply && this.owned.slice(1).some(Boolean)) {
      this.stage = 1;
      this.ui.radio('Хорошо. В гараже через дорогу найдите бензин и ремкомплект для генератора.');
    }
    if (this.stage === 1 && this.gas && this.kit) {
      this.stage = 2;
      this.ui.radio('Вышка за рекой. Езжайте на восток через мост. Заведите генератор у основания вышки.');
    }
  }
  near() {
    if (this.car) return { name: 'Выйти из машины', type: 'exit' };
    const p = this.player;
    if (this.stage === 2 && dist(p, tower) < 4.35) return { name: 'Передать сигнал', type: 'signal' };
    if (this.stage === 4 && dist(p, this.goal()) < 3.6) return { name: 'Эвакуироваться', type: 'evac' };
    let best,
      d = 1.95;
    for (const item of this.pickups) {
      if (item.taken || (item.b && !item.b.inside)) continue;
      const u = dist(p, item);
      if (u < d) {
        d = u;
        best = { name: lootNames[item.type], item };
      }
    }
    if (best) return best;
    for (const car of this.world.cars) if (car.hp > 0 && dist(p, car) < 3.54) return { name: 'Сесть в машину', car };
    return null;
  }
  pickup(item) {
    const type = item.type,
      p = this.player;
    item.taken = true;
    const i = weapons.findIndex(w => w.id === type);
    if (i >= 0) {
      if (!this.owned[i]) {
        this.mag[i] = weapons[i].capacity;
        this.owned[i] = true;
      }
      this.reserve[i] += weapons[i].capacity * (i === 3 ? 4 : 3);
      p.equip(i);
      this.reload = 0;
    } else if (type === 'gas' || type === 'kit') this[type] = true;
    else {
      this.supply = true;
      if (type === 'med') this.meds++;
      if (type === 'ammo') {
        this.reserve[1] += 24;
        this.reserve[2] += 12;
        this.reserve[3] += 60;
      }
      if (type === 'food') p.hp = Math.min(100, p.hp + 28);
      if (type === 'water') {
        this.stamina = 100;
        p.hp = Math.min(100, p.hp + 10);
      }
    }
    this.progress();
    this.ui.toast('+ ' + lootNames[type]);
    this.sound.play('pick');
  }
  exitCar(broken = false) {
    const p = this.player,
      c = this.car;
    for (let i = 0; i < 120; i++) {
      const a = c.angle + Math.PI / 2 + (i * Math.PI) / 6,
        r = 1.78 + Math.floor(i / 12) * 0.41;
      const x = c.x + Math.sin(a) * r,
        z = c.z + Math.cos(a) * r;
      if (!this.world.free(x, z, 0.35)) continue;
      p.x = x;
      p.z = z;
      p.root.visible = true;
      this.car = null;
      c.speed = c.vx = c.vz = 0;
      if (broken) this.ui.toast('Машина разбита');
      return;
    }
    this.ui.toast('Выход перекрыт');
  }
  action(a) {
    if (this.paused) return;
    this.begin();
    const p = this.player;
    if (a === 'use') {
      const target = this.near();
      if (!target) {
        this.ui.toast('Подойдите ближе');
        return;
      }
      if (target.item) this.pickup(target.item);
      else if (target.car) {
        this.car = target.car;
        this.reload = 0;
        p.root.visible = false;
        p.x = this.car.x;
        p.z = this.car.z;
        p.angle = this.car.angle;
      } else if (target.type === 'exit') this.exitCar();
      else if (target.type === 'signal') {
        this.stage = 3;
        this.spawnIn = 0;
        this.ui.radio('Сигнал принят! Держитесь минуту. Вертолёт сядет на площадку у вышки.');
      } else if (target.type === 'evac') this.finish('win');
      return;
    }
    if (a === 'heal') {
      if (!this.meds || p.hp >= 100) {
        this.ui.toast(!this.meds ? 'Нет аптечек' : 'Здоровье полное');
        return;
      }
      this.meds--;
      p.hp = Math.min(100, p.hp + 55);
      this.sound.play('pick');
      this.ui.toast('Здоровье восстановлено');
    }
    if (this.car) return;
    if (a === 'cycle') {
      let i = p.weapon;
      do {
        i = (i + 1) % 4;
      } while (!this.owned[i]);
      a = i;
    }
    if (typeof a === 'number') {
      if (!this.owned[a]) {
        this.ui.toast('Сначала найдите оружие');
        return;
      }
      p.equip(a);
      this.reload = 0;
    }
    if (a === 'reload' && p.weapon && this.reload <= 0 && this.mag[p.weapon] < weapons[p.weapon].capacity) {
      if (!this.reserve[p.weapon]) {
        this.ui.toast('Нет патронов');
        return;
      }
      this.reload = weapons[p.weapon].reload;
      this.sound.play('reload');
    }
  }
  particle(x, y, z, vx, vy, vz, tint, size, life) {
    this.effects.add(x, y, z, vx, vy, vz, tint, size, life, 'smoke');
  }
  burst(p, y, tint, n) {
    n = Math.ceil(n * [0.32, 0.68, 1][this.settings.quality]);
    for (let i = 0; i < n; i++) {
      const r = Math.random;
      this.effects.add(p.x, y, p.z, r() * 4 - 2, r() * 3.2, r() * 4 - 2, tint, 0.065 + r() * 0.13, 0.14 + r() * 0.38);
    }
  }
  strike(e, damage, x, z) {
    e.hp -= damage;
    e.kx += x;
    e.kz += z;
    e.hurt = 0.23;
    e.alert = 6;
    this.burst(e, 1.25, 0xaa2a1c, 8);
    if (e.hp <= 0) {
      this.kills++;
      e.dead = 0.93;
    }
    this.sound.play('hit');
  }
  attack() {
    if (this.shotWait > 0 || this.reload > 0 || this.car) return;
    const p = this.player,
      i = p.weapon,
      w = weapons[i];
    if (i && !this.mag[i]) {
      this.action('reload');
      this.shotWait = 0.29;
      return;
    }
    this.sound.play(w.id);
    this.shotWait = w.delay;
    const x = Math.sin(p.angle),
      z = Math.cos(p.angle);
    if (!i) {
      p.attack = 0.32;
      this.noise = Math.max(this.noise, 0.13);
      for (const e of this.enemies) {
        const d = dist(e, p);
        if (e.hp > 0 && d < 2.43 && (d < 0.92 || (e.x - p.x) * x + (e.z - p.z) * z > d * 0.29) && this.clear(p, e)) {
          this.strike(e, w.damage, x * 6, z * 6);
        }
      }
      return;
    }
    this.mag[i]--;
    p.attack = 0.118;
    this.noise = 1;
    this.flash.position.set(p.x + x, 1.22, p.z + z);
    this.flash.intensity = 8;
    this.burst({ x: p.x + x, z: p.z + z }, 1.18, 0xffc45a, 7);
    for (let b = 0; b < (i === 2 ? 8 : 1); b++) {
      const angle = p.angle + (Math.random() - 0.5) * (i === 2 ? 0.41 : i === 3 ? 0.058 : 0.018);
      this.bullets.push({
        x: p.x,
        z: p.z,
        angle,
        dx: Math.sin(angle),
        dz: Math.cos(angle),
        remaining: i === 2 ? 15 : 32,
        damage: w.damage,
      });
    }
  }
  clear(a, b) {
    const n = Math.ceil(dist(a, b) / 0.19);
    for (let i = 1; i < n; i++)
      if (!this.world.free(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, 0.03, 1, this.car)) return false;
    return true;
  }
  bullets = [];
  ballistics(dt) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i],
        length = Math.min(b.remaining, dt * 59);
      const n = Math.ceil(length / 0.145);
      let travelled = 0;
      for (let j = 0; j < n; j++) {
        const move = length / n;
        travelled += move;
        b.x += b.dx * move;
        b.z += b.dz * move;
        b.remaining -= move;
        if (!this.world.free(b.x, b.z, 0.022, 1.14)) {
          this.burst(b, 1.16, 0xffce81, 3);
          b.remaining = 0;
          break;
        }
        const victim = this.enemies.find(e => e.hp > 0 && Math.abs(e.x - b.x) < 0.7 && dist(b, e) < e.r + 0.185);
        if (victim) {
          this.strike(victim, b.damage, b.dx * 3.86, b.dz * 3.86);
          b.remaining = 0;
          break;
        }
      }
      const l = Math.min(1.7, travelled);
      this.effects.add(b.x - (b.dx * l) / 2, 1.15, b.z - (b.dz * l) / 2, 0, 0, 0, 0xffdb76, l, 0.051, 'beam', b.angle);
      if (b.remaining < 0.001) this.bullets.splice(i, 1);
    }
  }
  spawn(x, z, type = 'walker') {
    if (!this.world.free(x, z, 0.48)) return false;
    const e = new Person(this.scene, type, x, z);
    e.angle = Math.atan2(this.player.x - x, this.player.z - z);
    e.phase = Math.random() * TAU;
    e.animate(0, false);
    this.enemies.push(e);
    return true;
  }
  populate(dt) {
    const wave = this.stage === 3,
      p = this.player;
    this.spawnIn -= dt;
    if (this.spawnIn > 0) return;
    this.spawnIn = wave ? [1.67, 1.31, 0.91][this.settings.difficulty] : 2.7;
    let count = wave && this.wave < 25 ? 2 : 1;
    const cap = wave ? 24 : 12;
    if (this.enemies.filter(e => dist(e, p) < 28 && e.hp > 0).length >= cap) return;
    for (let i = 0; i < 16 && count; i++) {
      const a = Math.random() * TAU,
        d = wave ? 15 + Math.random() * 5 : 16 + Math.random() * 7;
      const x = p.x + Math.sin(a) * d,
        z = p.z + Math.cos(a) * d;
      const kind = inCity(x, z)
        ? Math.random() < 0.2
          ? 'heavy'
          : 'walker'
        : Math.random() < 0.46
          ? 'runner'
          : 'walker';
      if (this.spawn(x, z, kind)) count--;
    }
  }
  splash(p) {
    this.effects.add(p.x, -0.043, p.z, 0, 0, 0, 0xa8dfe2, 0.75, 0.48, 'ring');
    this.burst(p, 0.04, 0x88d2dc, 4);
  }
  control(input, dt) {
    const p = this.player;
    const { x, z, run, firing, shoot } = input;
    const length = Math.hypot(x, z);
    if (!this.started && (length || shoot)) this.begin();
    if (!this.started) return;
    const worldAngle = Math.atan2(x, z) + VIEW;
    if (this.car) {
      let forward = -z,
        steer = -x;
      if (input.analog) {
        const diff = worldAngle - this.car.angle;
        const reverse = Math.cos(diff) < -0.65;
        const turn = reverse ? diff + Math.PI : diff;
        steer = clamp(Math.atan2(Math.sin(turn), Math.cos(turn)) * 2, -1, 1);
        forward = (reverse ? -1 : 1) * Math.max(0.35, Math.cos(turn)) * length;
      }
      this.car.drive(this, dt, forward, steer, input.analog);
      p.x = this.car.x;
      p.z = this.car.z;
      p.angle = this.car.angle;
      if (Math.abs(this.car.speed) > 4) this.noise = Math.max(this.noise, 0.53);
      if (this.car.hp <= 0) this.exitCar(true);
      return;
    }
    const sprint = length && run && this.stamina > 0 && !this.exhausted;
    const wet = water(p.x, p.z);
    const v = (sprint ? 6.65 : 3.85) * (wet ? 0.52 : 1) * dt * Math.min(1, length);
    const moving = this.world.move(p, Math.sin(worldAngle) * v, Math.cos(worldAngle) * v);
    this.stamina = clamp(this.stamina + dt * (sprint && moving ? -19 : 13), 0, 100);
    if (!this.stamina) this.exhausted = true;
    if (this.stamina > 25) this.exhausted = false;
    this.foot -= dt;
    if (moving && this.foot <= 0) {
      this.sound.play(wet ? 'splash' : 'step');
      this.foot = sprint ? 0.235 : 0.36;
      if (wet) this.splash(p);
    }
    if (firing) {
      p.angle = Math.atan2(this.ui.aim.x, this.ui.aim.y) + VIEW;
    } else if (this.ui.mouse && !this.ui.touch) {
      this.ray.setFromCamera(
        { x: (this.ui.mx / innerWidth) * 2 - 1, y: 1 - (this.ui.my / innerHeight) * 2 },
        this.camera
      );
      if (this.ray.ray.intersectPlane(this.plane, this.cursor)) {
        // Aiming directly at the body should not send the shot behind its feet.
        let point = this.cursor,
          nearest = Infinity;
        for (const e of this.enemies) {
          if (e.hp <= 0 || !e.root.visible) continue;
          const size = e.body.scale.x;
          this.aimBox.min.set(e.x - 0.45 * size, e.root.position.y, e.z - 0.45 * size);
          this.aimBox.max.set(e.x + 0.45 * size, e.root.position.y + 2 * size, e.z + 0.45 * size);
          if (this.ray.ray.intersectsBox(this.aimBox)) {
            const range = this.camera.position.distanceToSquared(e.root.position);
            if (range < nearest) {
              nearest = range;
              point = e;
            }
          }
        }
        p.angle = Math.atan2(point.x - p.x, point.z - p.z);
      }
    } else if (length) p.angle = worldAngle;
    this.shotWait -= dt;
    if (this.reload > 0) {
      this.reload -= dt;
      if (this.reload <= 0) {
        const i = p.weapon,
          amount = Math.min(this.reserve[i], weapons[i].capacity - this.mag[i]);
        this.mag[i] += amount;
        this.reserve[i] -= amount;
        this.sound.play('reload');
      }
    }
    if (shoot) this.attack();
    p.animate(dt, moving, this.reload > 0);
  }
  hostile(e, dt) {
    const p = this.player,
      d = dist(p, e);
    if (e.hp <= 0) {
      e.dead -= dt;
      e.body.rotation.x = -Math.min(1, (0.93 - e.dead) * 3) * 1.57;
      e.body.position.y = 0.23;
      e.root.position.y = Math.min(0.04, e.dead * 1.6 - 0.41);
      return;
    }
    const wet = water(e.x, e.z),
      diff = this.settings.difficulty;
    const seesLight =
      this.dark > 0.36 && d < 21 && (e.x - p.x) * Math.sin(p.angle) + (e.z - p.z) * Math.cos(p.angle) > d * 0.83;
    if (this.stage === 3 || d < this.noise * 27 || d < [7, 10, 13][diff] || seesLight) e.alert = 6;
    else e.alert -= dt;
    e.cool -= dt;
    const direct = Math.atan2(p.x - e.x, p.z - e.z),
      facing = this.car ? this.car.angle : 0;
    const reach = this.car
      ? Math.min(1.7 / Math.abs(Math.sin(direct - facing)), 2.88 / Math.abs(Math.cos(direct - facing)))
      : e.r + 0.92;
    let moving = false;
    if (e.alert > 0) {
      e.angle = direct;
      if (d < reach && this.clear(e, p)) {
        if (e.cool <= 0) {
          e.cool = 1.13;
          e.attack = 0.31;
          const dmg = (e.type === 'heavy' ? 23 : 11) * [0.58, 1, 1.48][diff];
          if (this.car) {
            this.car.hp -= dmg * 0.54;
            if (this.car.hp <= 0) this.exitCar(true);
          } else {
            p.hp -= dmg;
            p.hurt = 0.19;
          }
          this.hit = 0.42;
          this.sound.play('hurt');
        }
      } else {
        const a = this.pursuit.bearing(e, p);
        const speed = e.speed * (wet ? 0.48 : 1) * [0.82, 1, 1.17][diff] * dt;
        for (const offset of [0, 0.67, -0.67, 1.37, -1.37]) {
          if (this.world.move(e, Math.sin(a + offset) * speed, Math.cos(a + offset) * speed)) {
            moving = true;
            e.angle = a + offset;
            break;
          }
        }
        if (wet && Math.random() < dt * 2) this.splash(e);
      }
    }
    if (Math.abs(e.kx) + Math.abs(e.kz) > 0.01) {
      this.world.move(e, e.kx * dt, e.kz * dt);
      const f = Math.exp(-dt * 6.8);
      e.kx *= f;
      e.kz *= f;
    }
    for (const other of this.enemies) {
      if (e === other || other.hp <= 0 || Math.abs(e.x - other.x) > 1.2) continue;
      const gap = dist(e, other),
        limit = e.r + other.r + 0.16;
      if (gap > 0 && gap < limit) {
        const force = ((limit - gap) * Math.min(0.5, dt * 6)) / gap;
        this.world.move(e, (e.x - other.x) * force, (e.z - other.z) * force);
      }
    }
    e.animate(dt, moving);
  }
  disposeEnemy(e) {
    this.scene.remove(e.root);
    e.root.traverse(m => {
      if (m.isInstancedMesh) m.dispose();
    });
  }
  step(dt) {
    const p = this.player;
    this.time += dt;
    const input = this.ui.input();
    this.control(input, dt);
    if (!this.started) {
      p.animate(dt, false);
      return;
    }
    this.elapsed += dt;
    this.minutes += dt * 2.7;
    this.noise = Math.max(0, this.noise - dt * 0.72);
    this.hit = Math.max(0, this.hit - dt);
    this.ballistics(dt);
    this.populate(dt);
    this.pathTimer -= dt;
    if (this.pathTimer <= 0) {
      this.pursuit.rebuild(p, this.car);
      this.pathTimer = 0.2;
    }
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i],
        d = dist(e, p);
      e.root.visible = d < 34;
      if (e.dead <= 0 || d > 55) {
        this.disposeEnemy(e);
        this.enemies.splice(i, 1);
      } else if (e.root.visible) this.hostile(e, dt);
    }
    if (this.stage === 3) {
      if (dist(p, tower) < 28) this.wave = Math.max(0, this.wave - dt);
      else if (this.waveWarning < this.elapsed || !this.waveWarning) {
        this.ui.toast('Вернитесь к вышке для продолжения обороны');
        this.waveWarning = this.elapsed + 2;
      }
      if (!this.wave) {
        this.stage = 4;
        this.ui.radio('Борт на месте! Подойдите к вертолёту и садитесь.');
      }
    }
    if (this.stage >= 3 && this.wave < 9) {
      const h = this.heli;
      h.root.visible = true;
      h.blade.rotation.y += dt * 23;
      h.tail.rotation.x += dt * 29;
      h.root.position.set(tower.x + this.wave ** 2 * 0.52, 0.69 + this.wave * 1.44, tower.z + 8 - this.wave * 0.86);
    }
    this.sound.update(this.car?.speed, this.heli.root.visible && dist(p, tower) < 30);
    if (p.hp <= 0) this.finish('lose');
  }
  render(dt, force = false) {
    this.track(dt);
    this.lighting(dt);
    this.world.update(this.player, this.time, this.zoom * (innerWidth / innerHeight > 2 ? 0.98 : 0.84));
    for (const item of this.pickups) item.update(this.player, this.time);
    for (const car of this.world.cars) {
      car.root.visible = dist(this.player, car) < this.zoom * 1.36;
      if (car.root.visible && car.hp < 36 && Math.random() < dt * 7) {
        this.particle(
          car.x + Math.sin(car.angle) * 1.5,
          1.18,
          car.z + Math.cos(car.angle) * 1.5,
          0.51,
          1.2,
          0.27,
          0x494850,
          0.4,
          1.55
        );
      }
    }
    this.effects.update(Math.min(dt, 0.048));
    this.ui.update(force);
    this.renderer.render(this.scene, this.camera);
  }
  samplePerformance(now) {
    const rate = Math.round((this.frames * 1000) / (now - this.sample));
    $('fps').textContent = rate + ' FPS';
    this.sample = now;
    this.frames = 0;
    if (!this.started || this.elapsed < 2) return;
    // Leave the HUD at native resolution. Ignore one-off shader compilation spikes.
    this.slowSamples = rate < 44 ? this.slowSamples + 1 : 0;
    this.fastSamples = rate >= 58 ? this.fastSamples + 1 : 0;
    if (this.slowSamples < 3 && this.fastSamples < 9) return;
    const px = this.renderer.getPixelRatio();
    const next = clamp(px + (this.slowSamples ? -0.12 : 0.06), this.maxRatio * 0.7, this.maxRatio);
    if (Math.abs(next - px) > 0.005) this.renderer.setPixelRatio(next);
    this.slowSamples = this.fastSamples = 0;
  }
  loop(now) {
    requestAnimationFrame(this.loop);
    const dt = clamp((now - this.last) * 0.001, 0, 0.1);
    this.last = now;
    if (this.paused) return;
    this.frames++;
    if (now - this.sample > 700) this.samplePerformance(now);
    const n = Math.max(1, Math.ceil(dt * 40));
    for (let i = 0; i < n && !this.paused; i++) this.step(dt / n);
    this.render(dt);
  }
}

async function boot() {
  if (window.engineReady) {
    const cdn = await Promise.race([window.engineReady, new Promise(done => setTimeout(done, 2100))]);
    if (cdn) window.THREE = cdn;
    else
      await new Promise((ok, fail) => {
        const script = document.createElement('script');
        script.src = 'three.min.js';
        script.onload = ok;
        script.onerror = fail;
        document.head.append(script);
      });
  }
  window.game = new Game();
}
boot().catch(error => {
  console.error(error);
  $('loading').textContent =
    'Не удалось запустить 3D. Проверьте поддержку WebGL 2 и наличие three.min.js рядом с игрой.';
});
