// Shared geometry for the Adway runner dino, in a 48 x 48 box.
// The loader renders these paths as SVG; the offline game draws the same
// strings on a canvas through Path2D, so both always look identical.

export const DINO_SIZE = 48;

export const DINO_BODY = [
  // tail
  "M15 21 L1 15 Q0 14.6 0.6 15.6 L13 31 Z",
  // body
  "M12 24 Q12 16 20 16 L24 16 Q31 16 31 24 L31 30 Q31 37 24 37 L19 37 Q12 37 12 30 Z",
  // neck
  "M24 10 L31 10 L31 22 L24 22 Z",
  // head
  "M27 3 L42 3 Q47 3 47 8 L47 16 Q47 19 44 19 L33 19 Q27 19 27 13 Z",
  // arm
  "M30 25 L36 25 Q37.5 25 37.5 26.5 Q37.5 28 36 28 L30 28 Z",
].join(" ");

// Eye is punched out of the head in the background colour.
export const DINO_EYE = { cx: 39, cy: 8.5, r: 2 };

// Two leg poses, swapped every few frames to make the run cycle.
export const DINO_LEGS_A = [
  "M15 34 L19 34 L19 44 Q19 46 17 46 Q15 46 15 44 Z",
  "M23 34 L27 34 L27 40 Q27 42 25 42 Q23 42 23 40 Z",
].join(" ");

export const DINO_LEGS_B = [
  "M15 34 L19 34 L19 40 Q19 42 17 42 Q15 42 15 40 Z",
  "M23 34 L27 34 L27 44 Q27 46 25 46 Q23 46 23 44 Z",
].join(" ");

// Both legs down, used while the dino is in the air or has crashed.
export const DINO_LEGS_STILL = [
  "M15 34 L19 34 L19 44 Q19 46 17 46 Q15 46 15 44 Z",
  "M23 34 L27 34 L27 44 Q27 46 25 46 Q23 46 23 44 Z",
].join(" ");
