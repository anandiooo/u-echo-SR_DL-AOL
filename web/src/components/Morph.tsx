import { useLayoutEffect, useRef, type HTMLAttributes } from 'react';
import { motionToken, reducedMotion } from '../lib/motion';

interface MorphProps extends HTMLAttributes<HTMLDivElement> {
  /** When this changes, the box glides from its old shape to the new one. */
  watch: string | number | boolean;
}

const look = (el: HTMLElement) => {
  const { padding, backgroundColor } = getComputedStyle(el);
  return { padding, backgroundColor };
};

/**
 * A box that changes shape instead of jumping. It animates the real element, so everything below
 * moves with it, and the content is never faded or copied. Other size changes are left alone.
 */
export function Morph({ watch, ...rest }: MorphProps) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef<{ watch: MorphProps['watch']; height: number } & ReturnType<typeof look>>(
    null,
  );
  const running = useRef<Animation>(null);

  useLayoutEffect(() => {
    const el = ref.current!;
    const observer = new ResizeObserver(() => {
      if (last.current) last.current.height = el.offsetHeight;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const el = ref.current!;
    const before = last.current;
    if (before?.watch === watch) return;
    running.current?.cancel();
    const after = look(el);
    const height = el.offsetHeight;
    last.current = { watch, height: before?.height ?? height, ...after };
    if (!before || reducedMotion()) return;
    running.current = el.animate(
      [
        {
          height: `${before.height}px`,
          padding: before.padding,
          backgroundColor: before.backgroundColor,
          overflowY: 'clip',
        },
        { height: `${height}px`, ...after, overflowY: 'clip' },
      ],
      { duration: parseFloat(motionToken('slow')), easing: motionToken('ease') },
    );
  }, [watch]);

  return <div ref={ref} {...rest} />;
}
