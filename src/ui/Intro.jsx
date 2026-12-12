import { useEffect, useRef, useState } from 'react';
import { SocialIcons } from './socials.jsx';

// Full intro, laid out like an article:
//   1. the black band rises to his hands and holds there with the name
//   2. scrolling on, the band carries up a rounded photo that reveals as it comes in
//   3. then the story, in a narrow readable column
// The photo is public/david.jpg (cropped to the frame, kept on the face).
const NAME = ['David', 'Okoye'];
const PHOTO = '/david.jpg';
const ROLE = 'Software developer · Full stack & UI/UX designer';
// Placeholder copy – replace with your own story.
const STORY = [
  'David Okoye has spent the last few years designing and building digital products end to end, from the first sketch to the last line of production code.',
  'He works across the whole stack: interfaces that feel fast and considered, APIs and data that hold up under real use, and the design systems that keep it all consistent as a product grows.',
  'What ties it together is a care for how things feel. Motion, timing and small details are not decoration to him; they are how people understand what a product is doing. It is also why this site has a dancer on it.',
];

function Reveal({ children, className = '', as: Tag = 'p' }) {
  const ref = useRef(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setOn(true), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref} className={`rv ${className}${on ? ' on' : ''}`}>
      {children}
    </Tag>
  );
}

export default function Intro() {
  const [photo, setPhoto] = useState(true);
  return (
    <section id="intro">
      <div className="intro-hold">
        <div className="intro-sticky">
          <div className="band">
            <p className="band-tag">( The full story )</p>
            <h2 className="band-name">
              {NAME.map((n) => <span key={n}>{n}</span>)}
            </h2>
            <p className="band-role">{ROLE}</p>
          </div>
        </div>
      </div>

      <div className="intro-body">
        <figure className="intro-fig">
          {photo ? (
            <img src={PHOTO} alt="David Okoye" onError={() => setPhoto(false)} />
          ) : (
            <div className="intro-ph">
              <span>DO</span>
              <small>Add your photo at public/david.jpg</small>
            </div>
          )}
        </figure>
        <div className="intro-text">
          {STORY.map((t, i) => (
            <Reveal key={i} className={i === 0 ? 'lead' : ''}>{t}</Reveal>
          ))}
          <Reveal as="div" className="intro-social">
            <span>Find me online</span>
            <SocialIcons />
          </Reveal>
        </div>
      </div>
    </section>
  );
}
