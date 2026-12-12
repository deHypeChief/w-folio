import { smoothTo } from '../smoothScroll.js';
// Footer: a big call to talk, the email, page links + socials, then the wordmark across the bottom.
// Social links live in socials.jsx – put your profile URLs in there.
import { EMAIL, SOCIALS, SocialIcons } from './socials.jsx';

export default function Footer({ onNav }) {
  const toTop = () => smoothTo(0);
  const toId = (id) => (e) => {
    const sc = e.currentTarget.closest('.scroller');
    const el = sc?.querySelector('#' + id);
    if (el) smoothTo(el.offsetTop);
  };
  return (
    <footer id="footer" className="foot">
      <div className="foot-inner">
      <div className="foot-top">
        <p className="foot-tag">( Contact )</p>
        <h2 className="foot-title">
          Got an idea?
          <span> Let's build something that moves.</span>
        </h2>
        <div className="foot-reach">
          <a className="foot-mail" href={`mailto:${EMAIL}`}>
            {EMAIL}
            <span aria-hidden="true">↗</span>
          </a>
          <SocialIcons />
        </div>
      </div>

      <div className="foot-cols">
        <div>
          <h3>Pages</h3>
          <ul>
            <li><button onClick={toId('work')}>Work</button></li>
            <li><button onClick={toId('intro')}>About</button></li>
            <li><button onClick={toId('stack')}>Stack</button></li>
            <li><button onClick={() => onNav?.('play')}>Play with the dancer</button></li>
          </ul>
        </div>
        <div>
          <h3>Socials</h3>
          <ul>
            {SOCIALS.map((s) => (
              <li key={s.label}><a href={s.href} target="_blank" rel="noreferrer">{s.label}</a></li>
            ))}
          </ul>
        </div>
        <div>
          <h3>Say hello</h3>
          <ul>
            <li><a href={`mailto:${EMAIL}`}>Email me</a></li>
            <li><span className="foot-note">Open to freelance & full-time roles</span></li>
          </ul>
        </div>
      </div>

      </div>
      {/* see-through strip onto the 3D scene: he peeks his head up here; tap him and he shakes */}
      <button className="foot-peek" aria-label="Poke the dancer" onClick={() => dispatchEvent(new Event('dancer-poke'))} />
      {/* along the very bottom of the page, over his peek */}
      <div className="foot-bar">
        <span>© {new Date().getFullYear()} dehypechief® — David Okoye</span>
        <button onClick={toTop}>Back to top ↑</button>
      </div>
    </footer>
  );
}
