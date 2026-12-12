// Social links, shared by the story section and the footer.
// The hrefs are placeholders – put your profile URLs in.
export const EMAIL = 'dev.hype7@gmail.com';

const P = { width: 20, height: 20, viewBox: '0 0 24 24', 'aria-hidden': true };
const ICONS = {
  github: (
    <svg {...P} fill="currentColor"><path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.5 1 0-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.7 18.3 5 18.3 5c.6 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3" /></svg>
  ),
  linkedin: (
    <svg {...P} fill="currentColor"><path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13Zm1.78 13.02H3.56V9h3.56v11.45ZM22.23 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" /></svg>
  ),
  x: (
    <svg {...P} fill="currentColor"><path d="M18.9 1.15h3.68l-8.04 9.19L24 22.85h-7.4l-5.8-7.59-6.64 7.59H.47l8.6-9.83L0 1.15h7.6l5.24 6.93 6.06-6.93Zm-1.29 19.5h2.04L6.49 3.24H4.3l13.31 17.41Z" /></svg>
  ),
  instagram: (
    <svg {...P} fill="none" stroke="currentColor" strokeWidth="2"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5" /><circle cx="12" cy="12" r="4.3" /><circle cx="17.6" cy="6.4" r="1.1" fill="currentColor" stroke="none" /></svg>
  ),
  email: (
    <svg {...P} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><rect x="2.5" y="4.5" width="19" height="15" rx="2.5" /><path d="m3.5 6.5 8.5 6.5 8.5-6.5" /></svg>
  ),
};

export const SOCIALS = [
  { label: 'GitHub', icon: 'github', href: '#' },
  { label: 'LinkedIn', icon: 'linkedin', href: '#' },
  { label: 'X / Twitter', icon: 'x', href: '#' },
  { label: 'Instagram', icon: 'instagram', href: '#' },
];

// Round icon buttons. Email is added at the end.
export function SocialIcons({ className = '', style }) {
  const all = [...SOCIALS, { label: 'Email', icon: 'email', href: `mailto:${EMAIL}` }];
  return (
    <ul className={'socials ' + className} style={style}>
      {all.map((s) => (
        <li key={s.label}>
          <a href={s.href} aria-label={s.label} title={s.label}
            {...(s.href.startsWith('mailto') ? {} : { target: '_blank', rel: 'noreferrer' })}>
            {ICONS[s.icon]}
          </a>
        </li>
      ))}
    </ul>
  );
}
