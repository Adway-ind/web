/*
  The snow + Santa scene, independent of React and of the browser's animation clock:
  createSnowScene(ctx) returns { resize(width, height), step(seconds) }. Snowfall.jsx
  calls step() every animation frame; it can also be stepped by hand for testing.

  Snow falls and builds up. Every so often Santa's sleigh flies across the top of the
  screen and blows the snow away behind him, clearing it from one side to the other;
  then it slowly builds up again. He alternates direction each time.
*/

export const FIRST_SANTA_S = 7; // first flight after the page opens
export const SANTA_EVERY_S = 32; // then roughly this often (plus up to 8s)
const REFILL_S = 22; // how long the snow takes to build back up

/* Santa, sleigh and three reindeer, drawn facing right in a ~210 × 70 box. */
export function drawSleigh(ctx, t) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Reins
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(50, 22);
  ctx.quadraticCurveTo(110, 18, 186, 24);
  ctx.stroke();

  // Reindeer (galloping: legs swing, bodies bob slightly out of step)
  [96, 140, 184].forEach((rx, i) => {
    const phase = t * 9 + i * 1.3;
    const bob = Math.sin(phase) * 1.5;
    ctx.save();
    ctx.translate(rx, 30 + bob);
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 5.5, -0.08, 0, Math.PI * 2); // body
    ctx.fill();
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(9, -3);
    ctx.lineTo(14, -10); // neck
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(17, -11.5, 4, 2.6, 0.3, 0, Math.PI * 2); // head
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.beginPath(); // antlers
    ctx.moveTo(14, -13); ctx.lineTo(11, -20); ctx.lineTo(8, -22);
    ctx.moveTo(12, -17); ctx.lineTo(15, -21);
    ctx.moveTo(15, -14); ctx.lineTo(16, -21); ctx.lineTo(19, -23);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-13, -2, 1.6, 0, Math.PI * 2); // tail
    ctx.fill();
    ctx.lineWidth = 1.8;
    const swing = Math.sin(phase) * 6;
    ctx.beginPath(); // legs
    ctx.moveTo(7, 3); ctx.lineTo(9 + swing, 12);
    ctx.moveTo(4, 3); ctx.lineTo(4 - swing * 0.6, 12);
    ctx.moveTo(-6, 3); ctx.lineTo(-10 - swing, 12);
    ctx.moveTo(-9, 3); ctx.lineTo(-9 + swing * 0.6, 12);
    ctx.stroke();
    ctx.restore();
  });

  // Sack at the back of the sleigh, tied at the top
  ctx.beginPath();
  ctx.ellipse(22, 19, 6, 7, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(20, 12); ctx.lineTo(19, 8); ctx.lineTo(23, 9.5); ctx.closePath();
  ctx.fill();

  // Santa sits up front with a gap from the sack, so his outline reads:
  // round body, head, beard, floppy hat with pom-pom, one arm waving
  ctx.beginPath();
  ctx.ellipse(42, 17, 7.5, 8.5, 0, 0, Math.PI * 2); // body
  ctx.fill();
  ctx.beginPath();
  ctx.arc(44, 4.5, 4.4, 0, Math.PI * 2); // head
  ctx.fill();
  ctx.beginPath(); // beard
  ctx.moveTo(42, 6); ctx.quadraticCurveTo(46, 14, 50, 6.5); ctx.closePath();
  ctx.fill();
  ctx.beginPath(); // hat, flopping back
  ctx.moveTo(39.5, 2.5);
  ctx.quadraticCurveTo(43, -6, 37, -8);
  ctx.lineTo(48.5, 1.5);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(36, -8.5, 1.9, 0, Math.PI * 2); // pom-pom
  ctx.fill();
  ctx.lineWidth = 2.6;
  const wave = Math.sin(t * 4) * 3.5;
  ctx.beginPath(); // waving arm
  ctx.moveTo(46, 12);
  ctx.lineTo(52, 5);
  ctx.lineTo(54 + wave * 0.4, -3 + wave);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(54 + wave * 0.4, -4 + wave, 1.8, 0, Math.PI * 2); // mitten
  ctx.fill();

  // Sleigh body
  ctx.beginPath();
  ctx.moveTo(14, 28);
  ctx.quadraticCurveTo(10, 20, 16, 17);
  ctx.lineTo(20, 25);
  ctx.lineTo(60, 25);
  ctx.quadraticCurveTo(66, 26, 64, 34);
  ctx.lineTo(62, 41);
  ctx.quadraticCurveTo(60, 46, 53, 46);
  ctx.lineTo(22, 46);
  ctx.quadraticCurveTo(14, 46, 14, 38);
  ctx.closePath();
  ctx.fill();

  // Runner with curled front, and struts
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(12, 53);
  ctx.lineTo(62, 53);
  ctx.quadraticCurveTo(73, 53, 73, 45);
  ctx.quadraticCurveTo(73, 40, 68, 41);
  ctx.moveTo(24, 46); ctx.lineTo(24, 53);
  ctx.moveTo(50, 46); ctx.lineTo(50, 53);
  ctx.stroke();
}

export function createSnowScene(ctx, random = Math.random) {
  let width = 0;
  let height = 0;
  let maxFlakes = 0;
  let flakes = [];
  let density = 1; // share of maxFlakes allowed to fall (drops after a sweep, then refills)
  let clock = 0;
  let nextSanta = FIRST_SANTA_S;
  let direction = 1; // 1 = left to right, -1 = right to left
  let santa = null;
  let sparkles = [];
  let flights = 0;

  const makeFlake = (anywhere) => {
    const r = random() * 2.2 + 0.8; // radius 0.8–3px
    return {
      x: random() * width,
      y: anywhere ? random() * height : -10 - random() * 40,
      r,
      speed: 18 + r * 14 + random() * 12, // px per second; bigger flakes fall faster
      drift: random() * Math.PI * 2,
      sway: 10 + random() * 25,
      alpha: 0.35 + random() * 0.5,
      swept: false,
      vx: 0,
      vy: 0,
    };
  };

  const launchSanta = () => {
    const scale = width < 640 ? 0.75 : width < 1024 ? 1 : 1.3; // ~160px on phones, ~270px on desktop
    const w = 210 * scale;
    santa = {
      dir: direction,
      scale,
      w,
      x: direction > 0 ? -w : width + w,
      baseY: height * (0.14 + random() * 0.12),
      speed: Math.max(230, width / 6), // crosses in roughly 5–7 seconds
      t: 0,
    };
    direction *= -1;
    flights += 1;
  };

  function resize(w, h) {
    width = w;
    height = h;
    // About one flake per 12,000 px², capped: ~25 on a phone, ~110 on a big screen.
    maxFlakes = Math.min(110, Math.max(20, Math.round((width * height) / 12000)));
    if (!flakes.length) flakes = Array.from({ length: maxFlakes }, () => makeFlake(true));
  }

  function step(dt) {
    clock += dt;

    // Santa's flight
    if (!santa && clock >= nextSanta) launchSanta();
    if (santa) {
      santa.t += dt;
      santa.x += santa.speed * santa.dir * dt;
      if (random() < dt * 30) {
        sparkles.push({
          x: santa.x - santa.dir * santa.w * 0.42,
          y: santa.baseY + 18 * santa.scale + Math.sin(santa.t * 2.2) * 16,
          life: 1,
        });
      }
      const gone = santa.dir > 0 ? santa.x > width + santa.w : santa.x < -santa.w;
      if (gone) {
        santa = null;
        density = 0.08; // the screen is clear; snow starts building up again
        nextSanta = clock + SANTA_EVERY_S + random() * 8;
      }
    }

    // Snow
    density = Math.min(1, density + dt / REFILL_S);
    const target = Math.round(maxFlakes * density);
    let falling = flakes.filter((f) => !f.swept).length;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = "#fff";

    flakes = flakes.filter((f) => {
      if (f.swept) {
        // Blown along behind the sleigh, fading out
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.vy += 30 * dt;
        f.alpha -= dt * 0.9;
        if (f.alpha <= 0) return false;
      } else {
        f.y += f.speed * dt;
        f.drift += dt * 0.8;
        // Santa passing this flake's column blows it away
        if (santa && (santa.dir > 0 ? santa.x > f.x : santa.x < f.x)) {
          f.swept = true;
          f.vx = santa.dir * (260 + random() * 260);
          f.vy = -40 - random() * 60;
          falling -= 1;
        } else if (f.y - f.r > height) {
          // Landed: recycle it from the top only while the snow is still building
          if (falling > target) {
            falling -= 1;
            return false;
          }
          Object.assign(f, makeFlake(false));
        }
      }
      const x = f.swept ? f.x : f.x + Math.sin(f.drift) * f.sway;
      ctx.globalAlpha = Math.max(0, f.alpha);
      ctx.beginPath();
      ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
      return true;
    });

    // New flakes join from the top while the snow builds up; none while Santa is passing.
    while (falling < target && !santa) {
      flakes.push(makeFlake(false));
      falling += 1;
    }

    // Sparkle trail
    sparkles = sparkles.filter((s) => (s.life -= dt * 1.4) > 0);
    for (const s of sparkles) {
      ctx.globalAlpha = s.life * 0.8;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 1.2 + s.life, 0, Math.PI * 2);
      ctx.fill();
    }

    // Santa on top
    if (santa) {
      ctx.globalAlpha = 0.95;
      ctx.save();
      ctx.translate(santa.x, santa.baseY + Math.sin(santa.t * 2.2) * 16);
      ctx.rotate(Math.cos(santa.t * 2.2) * 0.06 * santa.dir);
      ctx.scale(santa.scale * santa.dir, santa.scale);
      ctx.translate(-105, -30); // draw around the sleigh's middle
      drawSleigh(ctx, santa.t);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    return {
      clock,
      flights,
      santa: santa ? { x: santa.x, dir: santa.dir } : null,
      falling: flakes.filter((f) => !f.swept).length,
      swept: flakes.filter((f) => f.swept).length,
      maxFlakes,
    };
  }

  return { resize, step };
}
