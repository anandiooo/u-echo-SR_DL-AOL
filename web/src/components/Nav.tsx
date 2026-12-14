import { Link, NavLink } from 'react-router-dom';
import { Brand } from './Brand';
import { ButtonLink } from './Button';
import { Logo } from './Logo';

const link = ({ isActive }: { isActive: boolean }) =>
  `type-body rounded-sm py-8 hover:text-primary ${isActive ? 'text-primary' : 'text-secondary'}`;

export function Nav() {
  return (
    <nav
      aria-label="Main"
      className="flex flex-wrap items-center justify-between gap-x-8 gap-y-12 pt-32"
    >
      <div className="flex items-center gap-12">
        <Link to="/" aria-label="echo home" className="rounded-sm">
          <Logo />
        </Link>
        <p className="type-body-sm hidden border-l pl-12 text-secondary tablet:block">
          AI voice cloner
        </p>
      </div>
      <div className="flex items-center gap-12 tablet:gap-40">
        <NavLink to="/transcribe" className={link}>
          Live transcript
        </NavLink>
        <NavLink to="/about" className={link}>
          What is <Brand />?
        </NavLink>
        <ButtonLink to="/#try" label="Try it" variant="strong" />
      </div>
    </nav>
  );
}
