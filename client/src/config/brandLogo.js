import logoWhite from "../assets/image/logo/adway-b-01.png";
import logoWhiteChristmas from "../assets/image/logo/adway-b-01-christmas.png";
import { isChristmasTheme } from "./season";

// The white Adway logo used across the site and admin. During the Christmas season
// (see ./season.js) it's the Santa-hat version; the rest of the year, the normal one.
// Both files have the same wide shape, so layouts don't change.
export const brandLogoWhite = isChristmasTheme() ? logoWhiteChristmas : logoWhite;
