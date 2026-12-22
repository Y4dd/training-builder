/** One stroke and weight throughout, on a 16 px grid. */
export const ICONS = {
  check: 'M3.5 8.5l3 3 6-7',
  page: 'M4 2.5h5l3 3v8H4zM9 2.5v3h3M6 8.5h4M6 11h4',
  flag: 'M4 14V2.5h7.5L10 5.5l1.5 3H4',
  print: 'M4.5 6V2.5h7V6M4.5 11.5h-2V6h11v5.5h-2M4.5 9.5h7v4h-7z',
  close: 'M4 4l8 8M12 4l-8 8',
  pen: 'M10.5 3l2.5 2.5L5.5 13H3v-2.5zM9 4.5L11.5 7',
}

export function Icon({ d }: { d: string }) {
  return (
    <svg className="icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
