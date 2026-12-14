import { Link } from 'react-router-dom';
import { Logo } from './Logo';

const links = [
  ['/#try', 'Try it'],
  ['/transcribe', 'Live transcript'],
  ['/about', 'What is echo?'],
];

export const Footer = () => (
  <footer className="reveal on-dark flex flex-wrap items-center justify-between gap-x-24 gap-y-12 rounded-xl bg-inverse p-24 text-on-dark tablet:px-40 tablet:py-32">
    <div className="-ml-12">
      <Logo variant="lockup-dark" />
    </div>
    <nav aria-label="Footer" className="type-label flex flex-wrap gap-x-32">
      {links.map(([to, label]) => (
        <Link key={to} to={to} className="rounded-sm py-12 hover:underline">
          {label}
        </Link>
      ))}
    </nav>
  </footer>
);
