'use strict';

const $ = id => document.getElementById(id);
function loadSettings() {
  const values = {
    quality: matchMedia('(pointer:coarse)').matches ? 1 : 2,
    showFps: false,
    music: 36,
    sfx: 68,
    mute: false,
    controls: 'auto',
    sense: 100,
    difficulty: 1,
  };
  try {
    const data = JSON.parse(localStorage.getItem('rubezh.settings'));
    if (data)
      for (const key of Object.keys(values)) {
        if (typeof values[key] === typeof data[key]) values[key] = data[key];
      }
  } catch {}
  return values;
}

function slotIcon(index) {
  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 44;
  const c = canvas.getContext('2d');
  const box = (x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  const edge = '#171d21',
    steel = '#c1cbca',
    dim = '#808c91',
    wood = '#ca8442',
    cream = '#fff3c9';
  c.translate(24, 22);
  if (index === 4) {
    box(-8, -14, 16, 6, edge);
    box(-5, -12, 10, 3, '#838780');
    box(-16, -10, 32, 23, edge);
    box(-14, -9, 28, 21, '#ad2926');
    box(-14, -7, 28, 14, '#f14b3b');
    box(-13, -9, 26, 2, '#ff8362');
    box(-3, -6, 6, 16, cream);
    box(-8, -1, 16, 6, cream);
    return canvas;
  }
  c.rotate(index === 0 ? -0.79 : -0.48);
  if (index === 0) {
    box(-19, -3, 20, 7, '#703e24');
    box(-5, -4, 25, 9, '#854923');
    box(1, -5, 18, 11, '#995127');
    box(-17, -2, 32, 5, wood);
    box(-3, -3, 23, 6, '#efaa56');
    box(0, -4, 18, 6, '#ffc779');
    box(-2, -3, 19, 2, '#ffdf95');
    box(-18, -3, 11, 6, edge);
    for (const x of [-19, -15, -11, 6, 12]) box(x, -4, 2, 9, x > 0 ? '#755037' : dim);
    for (const x of [5, 11, 15]) box(x, -7, 1, 6, steel);
    box(9, 4, 1, 5, steel);
    box(-21, -4, 3, 9, '#ffcf85');
  } else if (index === 1) {
    box(-14, -10, 30, 8, steel);
    box(-15, -4, 25, 4, dim);
    box(-10, -1, 9, 15, steel);
    box(-2, 3, 7, 2, steel);
    box(4, -2, 2, 6, steel);
    box(-12, -12, 4, 3, steel);
    box(-10, 1, 8, 2, dim);
  } else if (index === 2) {
    box(-21, 0, 10, 8, steel);
    box(-15, -3, 13, 7, steel);
    box(-5, -6, 27, 4, steel);
    box(-6, -2, 19, 4, dim);
    box(2, 0, 12, 4, steel);
    box(18, -8, 2, 4, steel);
  } else {
    box(-21, -4, 12, 8, dim);
    box(-22, 0, 4, 7, steel);
    box(-10, -6, 23, 9, steel);
    box(13, -4, 10, 4, dim);
    box(19, -6, 2, 5, steel);
    box(-6, -10, 10, 4, dim);
    box(-9, 2, 4, 10, steel);
    box(0, 2, 6, 7, dim);
    box(2, 8, 6, 4, dim);
  }
  return canvas;
}

class Interface {
  constructor(game) {
    this.g = game;
    this.keys = new Set();
    this.fire = false;
    this.mouse = false;
    this.move = { x: 0, y: 0 };
    this.aim = { x: 0, y: 0 };
    this.touches = new Map();
    this.map = $('map').getContext('2d');
    this.slots = [];
    for (let i = 0; i < 5; i++) {
      const btn = document.createElement('button');
      btn.innerHTML = '<span>' + '1234H'[i] + '</span><b></b>';
      btn.append(slotIcon(i));
      btn.ariaLabel = i === 4 ? 'Аптечка' : weapons[i].name;
      btn.onclick = () => game.action(i === 4 ? 'heal' : i);
      $('slots').append(btn);
      this.slots.push(btn);
    }
    for (const k of Object.keys(game.settings)) {
      const el = $(k),
        apply = () => {
          if (el.type === 'checkbox') el.checked = game.settings[k];
          else el.value = game.settings[k];
          if ($(k + 'Value')) $(k + 'Value').value = el.value + '%';
        };
      apply();
      el.oninput = () => {
        game.settings[k] = el.type === 'checkbox' ? el.checked : k === 'controls' ? el.value : +el.value;
        apply();
        try {
          localStorage.setItem('rubezh.settings', JSON.stringify(game.settings));
        } catch {}
        this.device();
        game.sound.volume();
        if (k === 'quality') game.quality();
      };
    }
    $('pauseBtn').onclick = () => game.pause();
    $('resume').onclick = () => game.pause();
    $('restart').onclick = () => game.restart();
    this.device();
    this.bind();
    this.drawTerrain();
  }
  device() {
    const mode = this.g.settings.controls;
    this.touch =
      mode === 'touch' || (mode === 'auto' && (matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0));
    document.body.classList.toggle('touch', this.touch);
    $('guide').textContent = this.touch
      ? 'Левый стик — движение и руль. Отклоните до края для бега. Правый — прицел и атака. Щипок меняет масштаб. Ладонь — взять предмет, сесть в машину или выйти.'
      : 'WASD или стрелки — движение, Shift — бег. Мышь — прицел, ЛКМ — атака, R — перезарядка. E — взять предмет, сесть или выйти. 1–4 — оружие, H — аптечка. Колесо — масштаб. Esc — пауза.';
    $('fps').hidden = !this.g.settings.showFps;
  }
  reset() {
    this.keys.clear();
    this.fire = false;
    this.touches.clear();
    for (const key of ['move', 'aim']) {
      this[key].x = this[key].y = 0;
      this[key].id = null;
      $(key).firstElementChild.style.transform = '';
    }
  }
  bind() {
    const g = this.g,
      canvas = $('game');
    const actions = { KeyE: 'use', KeyH: 'heal', KeyR: 'reload', Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 };
    window.addEventListener('keydown', e => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.code === 'Escape') {
        if (!e.repeat) g.pause();
        return;
      }
      if (g.paused) return;
      if (!e.repeat) g.sound.unlock();
      this.keys.add(e.code);
      if (e.code.startsWith('Arrow')) e.preventDefault();
      if (!e.repeat && e.code in actions) g.action(actions[e.code]);
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    window.addEventListener(
      'pointerdown',
      () => {
        if (!g.paused) g.sound.unlock();
      },
      true
    );
    window.addEventListener('blur', () => {
      this.reset();
      if (g.started && !g.paused) g.pause();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && g.started && !g.paused) g.pause();
    });
    canvas.oncontextmenu = e => e.preventDefault();
    canvas.onwheel = e => {
      e.preventDefault();
      if (!g.paused) g.zoomBy(Math.sign(e.deltaY) * 1.6);
    };
    const mouse = e => {
      this.mouse = true;
      this.mx = e.clientX;
      this.my = e.clientY;
      $('target').style.left = this.mx + 'px';
      $('target').style.top = this.my + 'px';
    };
    const pinch = () => {
      if (this.touches.size !== 2) return 0;
      const [a, b] = this.touches.values();
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    canvas.onpointerdown = e => {
      if (g.paused) return;
      canvas.setPointerCapture(e.pointerId);
      if (e.pointerType === 'touch') {
        this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      } else if (e.button === 0) {
        mouse(e);
        this.fire = true;
      }
    };
    canvas.onpointermove = e => {
      if (e.pointerType !== 'touch') {
        mouse(e);
        return;
      }
      if (!this.touches.has(e.pointerId)) return;
      const old = pinch();
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (old) g.zoomBy((old - pinch()) * 0.06);
    };
    canvas.onpointerleave = () => {
      this.mouse = false;
    };
    canvas.onpointerup = canvas.onpointercancel = e => {
      this.touches.delete(e.pointerId);
      if (e.pointerType !== 'touch') this.fire = false;
    };
    for (const [id, action] of Object.entries({
      useBtn: 'use',
      swapBtn: 'cycle',
      healBtn: 'heal',
      reloadBtn: 'reload',
    })) {
      $(id).onclick = () => g.action(action);
    }
    for (const id of ['move', 'aim']) {
      const el = $(id),
        stick = this[id];
      const motion = e => {
        if (e.pointerId !== stick.id) return;
        const rect = el.getBoundingClientRect();
        const x = e.clientX - rect.x - rect.width * 0.5,
          y = e.clientY - rect.y - rect.height * 0.5;
        const span = rect.width * 0.37,
          d = Math.max(span / (g.settings.sense / 100), Math.hypot(x, y));
        stick.x = x / d;
        stick.y = y / d;
        el.firstElementChild.style.transform = 'translate(' + stick.x * span + 'px,' + stick.y * span + 'px)';
      };
      el.onpointerdown = e => {
        el.setPointerCapture(e.pointerId);
        stick.id = e.pointerId;
        motion(e);
      };
      el.onpointermove = motion;
      el.onpointerup = el.onpointercancel = e => {
        if (stick.id !== e.pointerId) return;
        stick.id = null;
        stick.x = stick.y = 0;
        el.firstElementChild.style.transform = '';
      };
    }
  }
  input() {
    const k = this.keys,
      stick = this.move,
      aim = this.aim;
    const dx = Number(k.has('KeyD') || k.has('ArrowRight')) - Number(k.has('KeyA') || k.has('ArrowLeft'));
    const dz = Number(k.has('KeyS') || k.has('ArrowDown')) - Number(k.has('KeyW') || k.has('ArrowUp'));
    const analog = this.touch && Math.hypot(stick.x, stick.y) > 0.12;
    const x = analog ? stick.x : dx,
      z = analog ? stick.y : dz;
    const firing = this.touch && Math.hypot(aim.x, aim.y) > 0.23;
    return {
      x,
      z,
      analog,
      firing,
      shoot: firing || this.fire,
      run: k.has('ShiftLeft') || k.has('ShiftRight') || (analog && Math.hypot(x, z) > 0.85),
    };
  }
  menu(ending) {
    this.reset();
    $('overlay').hidden = !this.g.paused;
    $('menu').classList.toggle('ended', !!ending);
    $('heading').textContent = ending === 'win' ? 'Эвакуация прошла успешно' : ending ? 'Вы погибли' : 'Пауза';
    $('settings').hidden = $('resume').hidden = !!ending;
    $('summary').hidden = !ending;
    $('summary').textContent =
      'Уничтожено зомби — ' +
      this.g.kills +
      '. Время в пути — ' +
      Math.floor(this.g.elapsed / 60) +
      ' мин ' +
      Math.floor(this.g.elapsed % 60) +
      ' с.';
    $('menu').scrollTop = 0;
  }
  toast(text) {
    $('toast').textContent = text;
    this.toastEnd = this.g.elapsed + 1.65;
  }
  radio(text) {
    $('transmission').textContent = text;
    this.radioEnd = this.g.elapsed + 5.8;
    this.g.sound.play('radio');
  }
  drawTerrain() {
    const bg = (this.bg = document.createElement('canvas'));
    bg.width = bg.height = 1600;
    const c = bg.getContext('2d'),
      world = this.g.world;
    c.translate(800, 800);
    c.scale(4, 4);
    c.fillStyle = '#374d37';
    c.fillRect(-200, -200, 400, 400);
    c.fillStyle = '#367b8a';
    c.fillRect(60, -200, 16, 400);
    c.fillStyle = '#72613d';
    for (const z of [-25, 55]) c.fillRect(76, z - 3, 124, 6);
    c.fillStyle = '#515448';
    c.fillRect(-104, -85, 160, 160);
    for (const x of roadsX) {
      c.fillStyle = '#959184';
      c.fillRect(x - 6, -85, 12, 160);
      c.fillStyle = '#343d40';
      c.fillRect(x - 5, -85, 10, 160);
    }
    for (const z of roadsZ) {
      const w = bridge(z) ? 184 : 160;
      c.fillStyle = '#959184';
      c.fillRect(-104, z - 6, w, 12);
      c.fillStyle = '#343d40';
      c.fillRect(-104, z - 5, w, 10);
    }
    c.strokeStyle = '#c2bda96b';
    c.setLineDash([1.5, 1.8]);
    c.lineWidth = 0.25;
    c.beginPath();
    for (const x of roadsX) {
      c.moveTo(x, -85);
      c.lineTo(x, 75);
    }
    for (const z of roadsZ) {
      c.moveTo(-104, z);
      c.lineTo(56, z);
    }
    c.stroke();
    c.setLineDash([]);
    for (const b of world.buildings) {
      c.fillStyle = '#232b2e';
      c.fillRect(b.x - 6, b.z - 4.1, 12.6, 9.7);
      c.fillStyle = '#817967';
      c.fillRect(b.x - 6, b.z - 4.5, 12, 9);
      c.strokeStyle = '#aaa085';
      c.strokeRect(b.x - 6, b.z - 4.5, 12, 9);
    }
    for (const t of world.trees) {
      c.fillStyle = '#263a2a';
      c.beginPath();
      c.arc(t.x, t.z, 2.1 * t.size, 0, TAU);
      c.fill();
      c.fillStyle = '#506738';
      c.fillRect(t.x - 1.6, t.z - 1.6, 2.6, 2.6);
    }
  }
  radar(goal) {
    const g = this.g,
      p = g.player,
      c = this.map;
    c.fillStyle = '#172222';
    c.fillRect(0, 0, 400, 400);
    c.save();
    c.translate(200, 200);
    c.rotate(VIEW);
    const scale = g.car ? 4.7 : 7.25;
    c.drawImage(
      this.bg,
      (p.x + 200) * 4 - (200 / scale) * 4,
      (p.z + 200) * 4 - (200 / scale) * 4,
      1600 / scale,
      1600 / scale,
      -200,
      -200,
      400,
      400
    );
    c.fillStyle = '#101a21';
    c.globalAlpha = 0.25;
    c.fillRect(-300, -300, 600, 600);
    c.globalAlpha = 1;
    c.strokeStyle = '#ffffff18';
    c.lineWidth = 1;
    for (let j = -300; j <= 300; j += 50) {
      c.beginPath();
      c.moveTo(-300, j);
      c.lineTo(300, j);
      c.moveTo(j, -300);
      c.lineTo(j, 300);
      c.stroke();
    }
    for (const car of g.world.cars)
      if (car.hp > 0 && car !== g.car && dist(car, p) < 60) {
        c.save();
        c.translate((car.x - p.x) * scale, (car.z - p.z) * scale);
        c.rotate(-car.angle);
        c.fillStyle = '#b8dad8';
        c.fillRect(-5, -10, 10, 20);
        c.fillStyle = '#214249';
        c.fillRect(-4, -6, 8, 8);
        c.restore();
      }
    for (const e of g.enemies)
      if (e.hp > 0 && dist(e, p) < 48) {
        c.fillStyle = '#ff594f';
        c.strokeStyle = '#411b19';
        c.lineWidth = 2;
        c.beginPath();
        c.arc((e.x - p.x) * scale, (e.z - p.z) * scale, e.type === 'heavy' ? 8 : 6.4, 0, TAU);
        c.fill();
        c.stroke();
      }
    c.save();
    c.rotate(-p.angle);
    c.fillStyle = '#74f8da';
    c.strokeStyle = '#0f2325';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(0, 24);
    c.lineTo(16, -17);
    c.lineTo(0, -11);
    c.lineTo(-16, -17);
    c.closePath();
    c.stroke();
    c.fill();
    c.restore();
    c.restore();
    c.save();
    c.translate(200, 200);
    const x = goal.x - p.x,
      z = goal.z - p.z,
      u = (x * COS - z * SIN) * scale,
      v = (x * SIN + z * COS) * scale;
    const f = Math.max(1, Math.abs(u) / 178, Math.abs(v) / 178);
    if (Math.hypot(u, v) > 17) {
      c.save();
      c.translate(u / f, v / f);
      c.rotate(0.7854);
      c.fillStyle = '#ffc348';
      c.strokeStyle = '#33271a';
      c.lineWidth = 4;
      c.fillRect(-12, -12, 24, 24);
      c.strokeRect(-12, -12, 24, 24);
      c.restore();
    }
    c.fillStyle = '#f9f8eb';
    c.font = '900 29px Arial';
    c.textAlign = 'center';
    c.shadowColor = 'black';
    c.shadowBlur = 6;
    c.fillText('С', SIN * 187, -COS * 187 + 10);
    c.restore();
  }
  marker(goal) {
    const g = this.g,
      p = g.player,
      d = dist(p, goal);
    const v = new THREE.Vector3(goal.x, 1.4, goal.z).project(g.camera);
    const viewX = (goal.x - p.x) * COS - (goal.z - p.z) * SIN;
    const viewZ = (goal.x - p.x) * SIN + (goal.z - p.z) * COS;
    let u = (v.x * innerWidth) / 2,
      w = (-v.y * innerHeight) / 2;
    if (v.z > 1) {
      u = viewX * 200;
      w = viewZ * 200;
    }
    const ratio = Math.max(1, Math.abs(u) / (innerWidth * 0.5 - 44), Math.abs(w) / (innerHeight * 0.5 - 93));
    const marker = $('marker');
    marker.hidden = d < 1.85 || (g.stage === 3 && d < 8) || (g.stage === 4 && d < 3.6);
    let left = innerWidth * 0.5 + u / ratio,
      top = innerHeight * 0.5 + w / ratio;
    if (ratio > 1) {
      const narrow = innerWidth < 761 || innerHeight < 491;
      const margin = narrow ? 164 : Math.max(260, innerWidth * 0.2);
      if (left > innerWidth - margin)
        top = Math.max(top, narrow ? 143 : Math.min(innerHeight * 0.45, innerWidth * 0.13 + 70));
      if (left < innerWidth * 0.33) top = Math.max(top, narrow ? 142 : 160);
      if (this.touch && top > innerHeight * 0.52) {
        const right = innerWidth - (narrow ? 182 : 240);
        if (left > right) left = right;
        else if (left < 154) left = 154;
      }
    }
    marker.style.left = left + 'px';
    marker.style.top = top + 3 * Math.sin(g.time * 3) + 'px';
    $('distance').textContent = Math.round(d) + ' м';
  }
  update(force = false) {
    const g = this.g,
      p = g.player,
      goal = g.goal(),
      clock = g.minutes % 1440;
    this.marker(goal);
    $('target').hidden = !this.mouse;
    if (!force && this.next > g.time) return;
    this.next = g.time + 0.07;
    this.radar(goal);
    const put = (id, t) => {
      if ($(id).textContent !== String(t)) $(id).textContent = t;
    };
    const pad = n => String(Math.floor(n)).padStart(2, '0');
    put('time', pad(clock / 60) + ':' + pad(clock % 60));
    put('day', 'День ' + (1 + Math.floor(g.minutes / 1440)));
    $('skyIcon').setAttribute('href', clock >= 1140 || clock < 360 ? '#moon' : '#sun');
    put('task', ['Первые припасы', 'Подготовка', 'Радиовышка', 'Оборона', 'Эвакуация'][g.stage]);
    put('stage', '0' + Math.min(4, g.stage + 1) + '/04');
    put(
      'objective',
      [
        g.supply
          ? 'Найдите огнестрельное оружие'
          : g.owned.slice(1).some(Boolean)
            ? 'Подберите припасы в здании'
            : 'Найдите оружие и припасы в аптеке',
        g.gas
          ? 'Заберите ремкомплект в гараже'
          : g.kit
            ? 'Заберите канистру в гараже'
            : 'Найдите канистру и ремкомплект в гараже',
        'Включите передатчик на вышке в лесу',
        'Защищайте вышку ещё ' + Math.ceil(g.wave) + ' с',
        'Подойдите к вертолёту на площадке',
      ][g.stage]
    );
    $('wave').hidden = g.stage !== 3;
    $('waveBar').style.width = (100 * g.wave) / 60 + '%';
    for (const [id, bar, value] of [
      ['hp', 'health', p.hp],
      ['stamina', 'energy', g.stamina],
    ]) {
      const n = Math.max(0, Math.ceil(value));
      put(id, n);
      $(bar).style.width = n + '%';
    }
    for (let i = 0; i < 5; i++) {
      const b = this.slots[i];
      b.className = i === 4 ? 'med' : i === p.weapon ? 'selected' : g.owned[i] ? '' : 'locked';
      if (i === 4 && b.dataset.count !== String(g.meds)) {
        b.dataset.count = g.meds;
        b.querySelector('b').textContent = g.meds;
      }
    }
    $('ammo').hidden = !g.car && !p.weapon;
    put(
      'ammo',
      g.car
        ? 'Авто ' + Math.ceil(g.car.hp) + '%  ·  ' + Math.round(Math.abs(g.car.speed) * 3.6) + ' км/ч'
        : g.reload > 0
          ? 'Перезарядка…'
          : weapons[p.weapon].name + '   ' + g.mag[p.weapon] + ' / ' + g.reserve[p.weapon]
    );
    const use = g.near();
    $('prompt').hidden = !use;
    if (use) $('prompt').innerHTML = (this.touch ? '' : '<kbd>E</kbd>') + use.name;
    $('message').hidden = !(this.radioEnd > g.elapsed);
    $('toast').hidden = !(this.toastEnd > g.elapsed);
    $('shade').classList.toggle('hit', g.hit > 0.12);
  }
}
