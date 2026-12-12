import mark from '../assets/logo-mark-small.svg';

export const Eyebrow = ({ children }: { children: string }) => (
  <p className="type-label-sm flex w-fit items-center gap-8 rounded-full border bg-surface py-4 pl-8 pr-16 text-secondary">
    <img src={mark} alt="" />
    {children}
  </p>
);
