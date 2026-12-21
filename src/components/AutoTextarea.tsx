import {
  forwardRef,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
} from 'react';
import { FontScaleLevel } from '../types/audit';

export interface AutoTextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  minRows?: number;
  fontScale?: FontScaleLevel;
}

export const AutoTextarea = forwardRef<HTMLTextAreaElement, AutoTextareaProps>(
  function AutoTextarea(
    {
      className = '',
      minRows = 1,
      fontScale,
      value,
      placeholder,
      rows,
      ...rest
    },
    forwardedRef
  ) {
    const innerRef = useRef<HTMLTextAreaElement | null>(null);

    const setRefs = useCallback(
      (node: HTMLTextAreaElement | null) => {
        innerRef.current = node;
        if (typeof forwardedRef === 'function') {
          forwardedRef(node);
        } else if (forwardedRef) {
          forwardedRef.current = node;
        }
      },
      [forwardedRef]
    );

    const adjustHeight = useCallback(() => {
      const el = innerRef.current;
      if (!el) return;

      el.style.height = 'auto';
      let targetHeight = el.scrollHeight;

      // When field is empty and has a multi-line placeholder, measure placeholder height too
      if (
        !el.value &&
        el.placeholder &&
        document.activeElement !== el
      ) {
        el.value = el.placeholder;
        el.style.height = 'auto';
        const placeholderHeight = el.scrollHeight;
        el.value = '';
        targetHeight = Math.max(targetHeight, placeholderHeight);
      }

      if (targetHeight > 0) {
        el.style.height = `${targetHeight}px`;
      }
    }, []);

    // Recalculate immediately when value, placeholder, minRows or fontScale change
    useLayoutEffect(() => {
      adjustHeight();
    }, [adjustHeight, value, placeholder, minRows, fontScale]);

    // Recalculate on element resize, global --ui-font-scale style mutations, window resize, and font load
    useEffect(() => {
      const el = innerRef.current;
      if (!el) return;

      let rafId = 0;
      const scheduleAdjust = () => {
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          adjustHeight();
        });
      };

      const resizeObserver =
        typeof ResizeObserver !== 'undefined'
          ? new ResizeObserver(() => scheduleAdjust())
          : null;
      resizeObserver?.observe(el);

      const mutationObserver =
        typeof MutationObserver !== 'undefined'
          ? new MutationObserver(() => {
              adjustHeight();
              scheduleAdjust();
            })
          : null;
      mutationObserver?.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['style', 'class'],
      });

      window.addEventListener('resize', scheduleAdjust);

      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
          scheduleAdjust();
        });
      }

      return () => {
        cancelAnimationFrame(rafId);
        resizeObserver?.disconnect();
        mutationObserver?.disconnect();
        window.removeEventListener('resize', scheduleAdjust);
      };
    }, [adjustHeight]);

    return (
      <textarea
        ref={setRefs}
        rows={rows ?? minRows}
        value={value}
        placeholder={placeholder}
        {...rest}
        className={`resize-none overflow-hidden whitespace-normal break-words leading-snug ${className}`}
      />
    );
  }
);
