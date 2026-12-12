import { Link } from 'react-router-dom';
import { ButtonLink } from './Button';
import { Logo } from './Logo';

const link = 'type-body text-secondary hover:text-primary';

export function Nav() {
  return (
    <nav
      aria-label="Main"
      className="flex flex-wrap items-center justify-between gap-x-24 gap-y-12 py-32"
    >
      <Link to="/" aria-label="echo home" className="rounded-sm">
        <Logo />
      </Link>
      <div className="order-last flex w-full gap-24 tablet:order-none tablet:ml-auto tablet:w-auto tablet:gap-40">
        <Link to="/#how" className={link}>
          How it works
        </Link>
        <Link to="/about" className={link}>
          About the model
        </Link>
      </div>
      <ButtonLink to="/#try" label="Try it" variant="strong" />
    </nav>
  );
}
