import type { CSSProperties } from "react";

export function HotelIllustration({ seed }: { seed: string }) {
  const palette = ["#9abdb2", "#d5ae75", "#9db4cb", "#b7adcf"];
  const color = palette[[...seed].reduce((sum, character) => sum + character.charCodeAt(0), 0) % palette.length];
  return (
    <div className="hotel-illustration" style={{ "--hotel-accent": color } as CSSProperties & { "--hotel-accent": string }} aria-hidden="true">
      <svg viewBox="0 0 520 260" role="presentation">
        <path className="hotel-sky-line" d="M42 52c85 29 157 13 226-8s134-17 210 20M26 80c83 25 168 14 241-10s138-16 231 16" />
        <circle className="hotel-sun" cx="387" cy="82" r="34" />
        <path className="hotel-land" d="M0 196c62-52 124-53 183-18 67-64 141-73 217-23 42-20 80-14 120 12v93H0z" />
        <path className="hotel-waterline" d="M58 221c48-7 87-7 129 1s76 7 114 0 86-7 137 0" />
        <path className="hotel-building" d="M176 196v-63h39v63m19 0V91h66v105m18 0v-45h54v45m-118-78h16m-16 22h16m-16 22h16m-16 22h16m33-43h13m-13 22h13m-13 21h13" />
        <path className="hotel-plant" d="M405 197c-2-29 4-49 18-66m-18 48c-12-18-25-24-40-23m40 4c10-18 22-24 37-26" />
      </svg>
      <span className="illustration-caption">A stay, well considered</span>
    </div>
  );
}
