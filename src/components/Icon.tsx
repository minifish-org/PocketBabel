const paths = {
  translate:
    'M3 5h12M9 2v3M12 5c-1 6-5 10-9 12M5.5 9c1.3 2.5 3.5 4.7 6 6M12 21l4.5-11L21 21M14 17h5',
  audio: 'M2 10v4m4-7v10m4-14v18m4-14v10m4-12v14m4-9v4',
  settings:
    'm10 3 .5-1h3l1 2.6 2 .9L19 4.4l2.2 2.2L20 9l.9 2 2.1.7v3l-2.6 1-1 2 1 2-2.2 2.2-2.4-1.2-2 .8-.7 1.5h-3l-1-2.5-2-.9L5 20.8l-2.2-2.2L4 16l-.9-2L1 13.3v-3l2.6-1 1-2-1-2L5.8 3l2.4 1.2 1.8-.8ZM16 12.5a4 4 0 1 0-8 0 4 4 0 0 0 8 0',
  moon: 'M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  device: 'M5 4.5h14a1 1 0 0 1 1 1V16H4V5.5a1 1 0 0 1 1-1ZM2 19h20',
  chip: 'M7 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2 4h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  cloud: 'M7 18a5 5 0 1 1 .4-10A7 7 0 0 1 21 10a4 4 0 0 1-2 8Z',
  down: 'm6 9 6 6 6-6',
  right: 'm9 6 6 6-6 6',
  swap: 'M3 7h17m-4-4 4 4-4 4m5 6H4m4 4-4-4 4-4',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  paste:
    'M9 5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3m-5-3h4a1 1 0 0 1 1 1v3H9V3a1 1 0 0 1 1-1Zm-2 10h8m-8 4h5',
  copy: 'M10 9h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2ZM16 5V4a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h.5',
  example:
    'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM8 8h.2M12 12h.2M16 16h.2M8 16h.2M16 8h.2',
  close: 'm6 6 12 12M6 18 18 6',
  listen: 'M11 4 6 9H3v6h3l5 5zm4 5a4.5 4.5 0 0 1 0 6m3-9a8.5 8.5 0 0 1 0 12',
  stop: 'M5 5h14v14H5z',
  expand: 'M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4',
  check: 'm4 12 5 5L20 6',
  shield: 'M12 2 4 5v6c0 5 3.5 8.5 8 11 4.5-2.5 8-6 8-11V5Zm-3.5 9.5 2.5 2.6 4.5-4.6',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3',
  box: 'm12 2 9 5v10l-9 5-9-5V7ZM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1.5 15h11L19 6m-9 4v7m4-7v7',
  alert: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 7v6m0 4h.01',
  spin: 'M21 12a9 9 0 1 1-9-9',
  eye: 'M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  eyeOff:
    'M3 3l18 18M6 6.5C3 8 2 12 2 12s3 7 10 7q2 0 4-1m-6-13q1-.2 2 0c7 0 10 7 10 7s-.8 2-2.7 3.8',
  play: 'M6 4v16l13-8Z',
  pause: 'M8 5v14m8-14v14',
};

export type IconName = keyof typeof paths;
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={name === 'spin' ? 'spin' : undefined}
      stroke="currentColor"
      strokeWidth={name === 'example' ? 2.2 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
