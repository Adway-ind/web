import { useEffect, useRef } from "react";
import {
  DINO_BODY,
  DINO_EYE,
  DINO_LEGS_A,
  DINO_LEGS_B,
  DINO_LEGS_STILL,
} from "./dinoShapes";

/*
  Adway runner: an endless jump-over-the-rocks game drawn on a canvas.
  Space / Arrow Up / W, a click or a tap makes the dino jump.
*/

const HEIGHT = 220;
const GROUND_OFFSET = 34; // ground line distance from the bottom
const DINO_X = 36;
const GRAVITY = 2300; // px / s²
const JUMP_VELOCITY = -760; // px / s
const START_SPEED = 380; // px / s
const MAX_SPEED = 950;
const ACCELERATION = 9; // px / s, per second
const HIGH_SCORE_KEY = "adway-runner-best";

const COLORS = {
  bg: "#000000",
  fg: "#ffffff",
  dim: "rgba(255,255,255,0.45)",
  faint: "rgba(255,255,255,0.14)",
};

const bodyPath = new Path2D(DINO_BODY);
const legsA = new Path2D(DINO_LEGS_A);
const legsB = new Path2D(DINO_LEGS_B);
const legsStill = new Path2D(DINO_LEGS_STILL);

function readBest() {
  try {
    return Number(localStorage.getItem(HIGH_SCORE_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    localStorage.setItem(HIGH_SCORE_KEY, String(score));
  } catch {
    /* storage unavailable: keep the best score for this visit only */
  }
}

const rand = (min, max) => min + Math.random() * (max - min);

function makeRockGroup(x) {
  const count = Math.random() < 0.55 ? 1 : Math.random() < 0.7 ? 2 : 3;
  const rocks = [];
  let offset = 0;
  for (let i = 0; i < count; i++) {
    const w = Math.round(rand(14, 22));
    const h = Math.round(rand(22, 42));
    rocks.push({ x: x + offset, w, h });
    offset += w + 3;
  }
  return rocks;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fill();
}

export default function DinoGame() {
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    const ctx = canvas.getContext("2d");

    let width = 600;
    let rafId = 0;
    let last = 0;

    const state = {
      mode: "ready", // ready | running | over
      dinoY: 0, // height above the ground (0 = standing)
      velocity: 0,
      speed: START_SPEED,
      distance: 0,
      rocks: [],
      nextRockIn: 400,
      dust: [],
      best: readBest(),
      runTime: 0,
      overAt: 0,
    };

    const groundY = () => HEIGHT - GROUND_OFFSET;
    const score = () => Math.floor(state.distance / 12);

    const resize = () => {
      width = Math.max(280, Math.min(wrap.clientWidth, 760));
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(HEIGHT * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${HEIGHT}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!state.dust.length) {
        state.dust = Array.from({ length: Math.ceil(width / 18) }, () => ({
          x: rand(0, width),
          y: rand(4, GROUND_OFFSET - 8),
          w: rand(1, 4),
        }));
      }
    };

    const reset = () => {
      state.mode = "running";
      state.dinoY = 0;
      state.velocity = 0;
      state.speed = START_SPEED;
      state.distance = 0;
      state.rocks = [];
      state.nextRockIn = 300;
      state.runTime = 0;
    };

    const jump = () => {
      if (state.mode === "ready") {
        reset();
        state.velocity = JUMP_VELOCITY;
        return;
      }
      if (state.mode === "over") {
        // Short pause so a held key doesn't restart instantly after a crash.
        if (performance.now() - state.overAt > 400) reset();
        return;
      }
      if (state.dinoY === 0) state.velocity = JUMP_VELOCITY;
    };

    const crash = () => {
      state.mode = "over";
      state.overAt = performance.now();
      const s = score();
      if (s > state.best) {
        state.best = s;
        saveBest(s);
      }
    };

    const update = (dt) => {
      if (state.mode !== "running") return;

      state.runTime += dt;
      state.speed = Math.min(MAX_SPEED, state.speed + ACCELERATION * dt);
      const move = state.speed * dt;
      state.distance += move;

      // Dino physics
      state.velocity += GRAVITY * dt;
      state.dinoY = Math.min(0, state.dinoY + state.velocity * dt);
      if (state.dinoY === 0 && state.velocity > 0) state.velocity = 0;

      // Rocks
      state.rocks.forEach((group) => group.forEach((r) => (r.x -= move)));
      state.rocks = state.rocks.filter((g) => g[g.length - 1].x + 30 > 0);
      state.nextRockIn -= move;
      if (state.nextRockIn <= 0) {
        state.rocks.push(makeRockGroup(width + 10));
        state.nextRockIn = state.speed * rand(0.65, 1.35) + 180;
      }

      // Ground dust
      state.dust.forEach((d) => {
        d.x -= move;
        if (d.x + d.w < 0) {
          d.x = width + rand(0, 40);
          d.y = rand(4, GROUND_OFFSET - 8);
        }
      });

      // Collision (slightly forgiving hitboxes)
      const dinoTop = groundY() - 46 + state.dinoY;
      const box = {
        l: DINO_X + 14,
        r: DINO_X + 42,
        t: dinoTop + 6,
        b: dinoTop + 44,
      };
      for (const group of state.rocks) {
        for (const r of group) {
          const rl = r.x + 2;
          const rr = r.x + r.w - 2;
          const rt = groundY() - r.h + 3;
          if (box.r > rl && box.l < rr && box.b > rt) {
            crash();
            return;
          }
        }
      }
    };

    const drawDino = () => {
      const top = groundY() - 46 + state.dinoY;
      ctx.save();
      ctx.translate(DINO_X, top);
      ctx.fillStyle = COLORS.fg;
      ctx.fill(bodyPath);
      let legs = legsStill;
      if (state.mode === "running" && state.dinoY === 0) {
        legs = Math.floor(state.runTime / 0.1) % 2 ? legsA : legsB;
      }
      ctx.fill(legs);
      ctx.fillStyle = COLORS.bg;
      ctx.beginPath();
      if (state.mode === "over") {
        // crossed-out eye
        ctx.strokeStyle = COLORS.bg;
        ctx.lineWidth = 1.4;
        ctx.moveTo(DINO_EYE.cx - 2, DINO_EYE.cy - 2);
        ctx.lineTo(DINO_EYE.cx + 2, DINO_EYE.cy + 2);
        ctx.moveTo(DINO_EYE.cx + 2, DINO_EYE.cy - 2);
        ctx.lineTo(DINO_EYE.cx - 2, DINO_EYE.cy + 2);
        ctx.stroke();
      } else {
        ctx.arc(DINO_EYE.cx, DINO_EYE.cy, DINO_EYE.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const drawText = (text, y, size, color, weight = 500) => {
      ctx.fillStyle = color;
      ctx.font = `${weight} ${size}px Montserrat, Inter, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(text, width / 2, y);
    };

    const draw = () => {
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, width, HEIGHT);

      // Ground
      ctx.fillStyle = COLORS.dim;
      ctx.fillRect(0, groundY(), width, 1);
      ctx.fillStyle = COLORS.faint;
      state.dust.forEach((d) => ctx.fillRect(d.x, groundY() + d.y, d.w, 1));

      // Rocks
      ctx.fillStyle = COLORS.fg;
      state.rocks.forEach((group) =>
        group.forEach((r) =>
          roundRect(ctx, r.x, groundY() - r.h, r.w, r.h, Math.min(6, r.w / 2)),
        ),
      );

      drawDino();

      // Score
      ctx.textAlign = "right";
      ctx.font = "600 14px Montserrat, Inter, system-ui, sans-serif";
      ctx.fillStyle = COLORS.dim;
      const s = String(score()).padStart(5, "0");
      const b = String(state.best).padStart(5, "0");
      ctx.fillText(`BEST ${b}   ${s}`, width - 12, 24);

      if (state.mode === "ready") {
        drawText("Press Space or tap to start", HEIGHT / 2 - 16, 15, COLORS.fg);
      }
      if (state.mode === "over") {
        drawText("GAME OVER", HEIGHT / 2 - 26, 20, COLORS.fg, 700);
        drawText("Press Space or tap to try again", HEIGHT / 2 - 2, 13, COLORS.dim);
      }
    };

    const frame = (now) => {
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      update(dt);
      draw();
      rafId = requestAnimationFrame(frame);
    };

    const onKey = (e) => {
      if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
        e.preventDefault();
        jump();
      }
    };
    const onPointer = (e) => {
      e.preventDefault();
      jump();
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(wrap);
    window.addEventListener("keydown", onKey);
    canvas.addEventListener("pointerdown", onPointer);
    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener("keydown", onKey);
      canvas.removeEventListener("pointerdown", onPointer);
    };
  }, []);

  return (
    <div ref={wrapRef} className="w-full flex justify-center">
      <canvas
        ref={canvasRef}
        className="block touch-none select-none cursor-pointer"
        aria-label="Adway runner game. Press Space or tap to jump."
        role="img"
      />
    </div>
  );
}
