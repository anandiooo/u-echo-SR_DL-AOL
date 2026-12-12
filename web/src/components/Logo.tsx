import appIcon from '../assets/logo-app-icon.svg';
import markDark from '../assets/logo-mark-dark.svg';
import markLight from '../assets/logo-mark-light.svg';
import lockupDark from '../assets/logo-lockup-dark.svg';
import lockupLight from '../assets/logo-lockup-light.svg';

type Variant = 'app-icon' | 'mark-light' | 'mark-dark' | 'lockup-light' | 'lockup-dark';

const marks = { 'app-icon': appIcon, 'mark-light': markLight, 'mark-dark': markDark };

export function Logo({ variant = 'lockup-light' }: { variant?: Variant }) {
  if (variant === 'lockup-light' || variant === 'lockup-dark') {
    const dark = variant === 'lockup-dark';
    return (
      <span
        className={`inline-flex items-center ${dark ? 'rounded-md bg-inverse pr-16 text-on-dark' : '-ml-12 text-primary'}`}
      >
        <img src={dark ? lockupDark : lockupLight} alt="" />
        <span className="font-serif text-[length:var(--size-logo-text)] font-semibold tracking-tight">
          echo
        </span>
      </span>
    );
  }
  return (
    <img
      src={marks[variant]}
      alt="echo"
      className={variant === 'mark-dark' ? 'rounded-md bg-inverse' : undefined}
    />
  );
}
