// Small line icons for the app's own buttons (drawn for this app, 24×24).
const P: Record<string, string> = {
  home: "M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z",
  shorts: "M8 3h8a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zm2.5 6v6l5-3z",
  review: "M4 4h16v16H4zm4 8 3 3 5-6",
  you: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5",
  search: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM20 20l-4.8-4.8",
  tune: "M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4",
  back: "M15 5 8 12l7 7",
  close: "M6 6l12 12M18 6 6 18",
  up: "M6 15l6-6 6 6",
  down: "M6 9l6 6 6-6",
  full: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  menu: "M4 7h16M4 12h16M4 17h16",
  planner: "M5 5h14v15H5zM5 9h14M9 3v4M15 3v4M8 13h3M8 16h6",
  map: "M12 12m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M5 5l4.8 5M19 5l-4.8 5M5 19l4.8-5M19 19l-4.8-5",
  trend: "M4 17l6-6 4 4 6-7M15 8h5v5",
  cube: "M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5",
  eye: "M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0",
  history: "M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4M12 8v4l3 2",
  fire: "M12 21c-4 0-7-2.7-7-6.5 0-3.2 2.2-5.4 3.6-7 .3 1.8 1.2 3 2.4 3.5C11 7.5 12.5 4.6 15 3c-.4 2.6.8 4.6 2.2 6.3C18.4 10.8 19 12.4 19 14.5 19 18.3 16 21 12 21zm0 0c-1.7 0-3-1.2-3-2.8 0-1.5 1.2-2.6 2-3.6.3 1 .9 1.5 1.6 1.7.4-1 1-1.8 1.8-2.4.3 1.4 1.6 2.4 1.6 4.3 0 1.6-1.3 2.8-3 2.8z",
  heart: "M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 3c0 5.4-7.5 10-7.5 10z",
  clock: "M12 12m-8.5 0a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0-17 0M12 7v5l3.5 2",
  news: "M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 12.5h7M7 16h4",
  sync: "M4 12a8 8 0 0 1 14-5.3M20 4v4h-4M20 12a8 8 0 0 1-14 5.3M4 20v-4h4",
  phone: "M8 2.5h8a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 20V4A1.5 1.5 0 0 1 8 2.5zM11 18.5h2",
  book: "M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4zM5 16a4 4 0 0 1 4-4h10",
  // YouTube-style action icons
  like: "M7 10v10H4V10zM7 10l4-7c1.4 0 2.3 1.2 2 2.6L12.4 9H18a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 16.8 20H7",
  dislike: "M17 14V4h3v10zM17 14l-4 7c-1.4 0-2.3-1.2-2-2.6l.6-3.4H6a2 2 0 0 1-2-2.3l1.2-7A2 2 0 0 1 7.2 4H17",
  comment: "M4 5h16v11H9l-5 4z",
  share: "M14 5l6 6-6 6v-3.5c-5 0-8 1.5-10 5 .6-5.5 3.5-9.5 10-10z",
  dots: "M12 5.5h.01M12 12h.01M12 18.5h.01",
  dotsh: "M5.5 12h.01M12 12h.01M18.5 12h.01",
  play: "M8 5v14l11-7z",
  pause: "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z",
  replay: "M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4",
  back10: "M12 4a8 8 0 1 1-8 8M12 4V1L8 4l4 3",
  fwd10: "M12 4a8 8 0 1 0 8 8M12 4V1l4 3-4 3",
  chev: "M6 9l6 6 6-6",
  ext: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  ban: "M12 12m-8.5 0a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0-17 0M6 6l12 12",
  list: "M4 6h12M4 12h12M4 18h8M19 15v6l4-3z",
  mute: "M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6",
  save: "M4 6h12M4 11h12M4 16h7M18 13v8M14 17h8",
  plus: "M12 5v14M5 12h14",
  shuffle: "M4 7h3c4 0 6 10 10 10h3M17 14l3 3-3 3M4 17h3c1.5 0 2.7-1.2 3.6-2.8M13.4 9.8C14.3 8.2 15.5 7 17 7h3M17 4l3 3-3 3",
  trash: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13",
  edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  library: "M4 4h3v16H4zM10 4h3v16h-3zM15.5 5l3-.8 3.6 15.6-3 .7z",
};
/** icons drawn as thick dots (the ⋮ menu) */
const DOTS = new Set(["dots", "dotsh"]);
/** icons that are filled shapes */
const SOLID = new Set(["play", "pause"]);

export function Icon({name, filled, size = 24}: {name: string; filled?: boolean; size?: number}) {
  const fill = (filled && ["home", "shorts", "you", "like", "dislike"].includes(name)) || SOLID.has(name);
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="icon"
      fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth={DOTS.has(name) ? 3.2 : fill ? 0 : 1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d={P[name] || ""} fillRule="evenodd" />
      {fill && name === "shorts" && <path d="M10.5 9v6l5-3z" fill="var(--bg)" />}
    </svg>
  );
}

/** The app's mark: a red rounded play tile (the old gradient one pointed at an id inside the hidden desktop masthead, so it vanished on phones). */
export function Logo() {
  return (
    <span className="logo">
      <svg width="29" height="20" viewBox="0 0 29 20" aria-hidden="true">
        <rect width="29" height="20" rx="5.5" fill="#f00" />
        <path d="M11.5 5.5v9l7.5-4.5z" fill="#fff" />
      </svg>
      <b>Syllabus</b>Shorts
    </span>
  );
}
