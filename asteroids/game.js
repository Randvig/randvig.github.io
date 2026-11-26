"use strict";

const canvas = document.querySelector("canvas");
const ctx = canvas.getContext("2d");
const { width, height } = canvas;
const tau = Math.PI * 2;
const keys = new Set();
const controls = new Set(["left", "right", "up", "a", "d", "w", "space", "enter"]);
const random = (min, max) => min + Math.random() * (max - min);
const wrap = (value, limit) => ((value % limit) + limit) % limit;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const stars = Array.from({ length: 100 }, () => ({
  x: random(0, width), y: random(0, height), size: Math.random() < 1 / 3 ? 2 : 1
}));

let ship, score, lives, wave, bullets, asteroids, cooldown, immunity;

function asteroid(x, y, radius, speed = random(35, 95)) {
  const angle = random(0, tau);
  return {
    x, y, radius, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    rotation: random(0, tau), spin: random(-1.1, 1.1),
    vertices: Array.from({ length: Math.floor(random(9, 14)) }, () => random(0.75, 1.2))
  };
}

function spawnWave() {
  for (let i = 0; i < 3 + wave; i++) {
    let x, y;
    for (let attempt = 0; attempt < 30; attempt++) {
      x = random(0, width);
      y = random(0, height);
      if (distance(ship, { x, y }) > 160) break;
    }
    asteroids.push(asteroid(x, y, 38));
  }
}

function reset() {
  ship = { x: width / 2, y: height / 2, vx: 0, vy: 0, angle: -Math.PI / 2 };
  score = 0;
  lives = 3;
  wave = 1;
  bullets = [];
  asteroids = [];
  cooldown = 0;
  immunity = 2;
  spawnWave();
}

function pressed(...names) {
  return names.some(name => keys.has(name));
}

function move(body, dt) {
  body.x = wrap(body.x + body.vx * dt, width);
  body.y = wrap(body.y + body.vy * dt, height);
}

function update(dt) {
  if (!lives) return;
  if (pressed("left", "a")) ship.angle -= 4.5 * dt;
  if (pressed("right", "d")) ship.angle += 4.5 * dt;
  const dx = Math.cos(ship.angle);
  const dy = Math.sin(ship.angle);
  if (pressed("up", "w")) {
    ship.vx += dx * 230 * dt;
    ship.vy += dy * 230 * dt;
  }
  const drag = 0.992 ** (dt * 60);
  ship.vx *= drag;
  ship.vy *= drag;
  move(ship, dt);

  cooldown = Math.max(0, cooldown - dt);
  if (!cooldown && pressed("space")) {
    bullets.push({
      x: ship.x + dx * 18, y: ship.y + dy * 18,
      vx: ship.vx + dx * 430, vy: ship.vy + dy * 430, life: 1.1
    });
    cooldown = 0.22;
  }
  for (const bullet of bullets) {
    move(bullet, dt);
    bullet.life -= dt;
  }
  bullets = bullets.filter(bullet => bullet.life > 0);

  const survivors = [];
  for (const rock of asteroids) {
    move(rock, dt);
    rock.rotation += rock.spin * dt;
    const hit = bullets.findIndex(bullet => distance(rock, bullet) < rock.radius);
    if (hit < 0) {
      survivors.push(rock);
      continue;
    }
    bullets.splice(hit, 1);
    score += rock.radius < 30 ? 20 : 10;
    if (rock.radius > 24) {
      for (let i = 0; i < 2; i++) {
        survivors.push(asteroid(rock.x, rock.y, rock.radius * 0.55, random(55, 120)));
      }
    }
  }
  asteroids = survivors;

  immunity = Math.max(0, immunity - dt);
  if (!immunity && asteroids.some(rock => distance(ship, rock) < rock.radius + 11)) {
    lives--;
    Object.assign(ship, { x: width / 2, y: height / 2, vx: 0, vy: 0 });
    immunity = 2;
  }
  if (!asteroids.length) {
    wave++;
    spawnWave();
  }
}

function drawWrapped(body, radius, drawAt) {
  const xs = [body.x], ys = [body.y];
  if (body.x < radius) xs.push(body.x + width);
  if (body.x > width - radius) xs.push(body.x - width);
  if (body.y < radius) ys.push(body.y + height);
  if (body.y > height - radius) ys.push(body.y - height);
  for (const x of xs) for (const y of ys) drawAt(x, y);
}

function polygon(points, stroke, fill) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function drawShip(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  polygon([[18, 0], [-12, -11], [-7, 0], [-12, 11]], "#66e5ff", "#f3f7ff");
  if (pressed("up", "w")) {
    polygon([[-10, -5], [-25, 0], [-10, 5]], "#ffe17a", "#ff9d42");
  }
  ctx.restore();
}

function label(value, x, y, size, color, align = "center") {
  ctx.fillStyle = color;
  ctx.font = `bold ${size}px Consolas, monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(value, x, y);
}

function draw() {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#7d91b5";
  for (const { x, y, size } of stars) ctx.fillRect(x, y, size, size);

  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  for (const rock of asteroids) {
    drawWrapped(rock, rock.radius * 1.2, (x, y) => {
      const points = rock.vertices.map((scale, i) => {
        const angle = rock.rotation + tau * i / rock.vertices.length;
        const radius = rock.radius * scale;
        return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
      });
      polygon(points, "#aab7ca");
    });
  }

  ctx.fillStyle = "#ffe17a";
  for (const bullet of bullets) {
    drawWrapped(bullet, 3, (x, y) => {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, tau);
      ctx.fill();
    });
  }
  if (lives && Math.floor(immunity * 10) % 2 === 0) drawWrapped(ship, 28, drawShip);

  label(`SCORE  ${score}`, 20, 28, 23, "#f3f7ff", "left");
  label(`WAVE ${wave}`, width / 2, 28, 19, "#66e5ff");
  label(`LIVES  ${lives}`, width - 20, 28, 23, "#f3f7ff", "right");
  if (!lives) {
    ctx.fillStyle = "#080d18";
    ctx.fillRect(0, height / 2 - 70, width, 140);
    label("GAME OVER", width / 2, height / 2 - 25, 44, "#ff6b78");
    label(`FINAL SCORE  ${score}     PRESS ENTER TO PLAY AGAIN`,
      width / 2, height / 2 + 22, 18, "#f3f7ff");
  }
}

function keyName(event) {
  if (event.code === "Space") return "space";
  return event.key.toLowerCase().replace(/^arrow/, "");
}

window.addEventListener("keydown", event => {
  const key = keyName(event);
  if (!controls.has(key) || event.ctrlKey || event.metaKey || event.altKey) return;
  event.preventDefault();
  keys.add(key);
  if (!lives && key === "enter") reset();
});
window.addEventListener("keyup", event => keys.delete(keyName(event)));
window.addEventListener("blur", () => keys.clear());

let lastFrame;
function frame(now) {
  const dt = lastFrame === undefined ? 0 : Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
reset();
requestAnimationFrame(frame);
