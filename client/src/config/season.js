/*
  Seasonal themes, switched by the visitor's own date, every year, with nothing
  to turn on or off by hand.

  Christmas: 1 December – 6 January → Santa-hat logo + snow with Santa's sleigh.
  Preview at any time with ?xmas=1, or switch it off with ?xmas=0.
*/

export function isChristmasSeason(date = new Date()) {
  const month = date.getMonth(); // 0 = January, 11 = December
  return month === 11 || (month === 0 && date.getDate() <= 6);
}

// ?xmas=1 / ?xmas=0 override the date (handy for previewing the theme).
export function christmasOverride() {
  if (typeof window === "undefined") return null;
  const value = new URLSearchParams(window.location.search).get("xmas");
  return value === "1" ? true : value === "0" ? false : null;
}

export function isChristmasTheme(date = new Date()) {
  return christmasOverride() ?? isChristmasSeason(date);
}
