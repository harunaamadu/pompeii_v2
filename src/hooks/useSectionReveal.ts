import { useLayoutEffect, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/**
 * Reveals storefront `<section>` and `<footer>` elements with GSAP ScrollTrigger.
 * Re-initializes cleanly on route transitions and respects prefers-reduced-motion.
 */
export function useSectionReveal(
  containerRef: RefObject<HTMLElement | null>,
  routeKey: string,
) {
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const targets = Array.from(
          container.querySelectorAll<HTMLElement>('main section, footer'),
        ).filter((el) => el.dataset.reveal !== 'skip');

        const viewportHeight = window.innerHeight || document.documentElement.clientHeight;

        targets.forEach((section, index) => {
          const rect = section.getBoundingClientRect();
          const isInitiallyVisible = rect.top < viewportHeight * 0.92;
          const isHero = index === 0;

          if (isInitiallyVisible) {
            gsap.fromTo(
              section,
              { autoAlpha: 0, y: isHero ? 16 : 24 },
              {
                autoAlpha: 1,
                y: 0,
                duration: isHero ? 0.6 : 0.65,
                delay: Math.min(index * 0.08, 0.2),
                ease: 'power3.out',
                clearProps: 'transform,opacity,visibility',
              },
            );
          } else {
            gsap.fromTo(
              section,
              { autoAlpha: 0, y: 28 },
              {
                autoAlpha: 1,
                y: 0,
                duration: 0.7,
                ease: 'power3.out',
                clearProps: 'transform,opacity,visibility',
                scrollTrigger: {
                  trigger: section,
                  start: 'top 90%',
                  once: true,
                },
              },
            );
          }

          const staggerGroups = section.querySelectorAll<HTMLElement>('[data-reveal-stagger]');
          staggerGroups.forEach((group) => {
            const items = Array.from(group.children).filter(
              (child): child is HTMLElement => child instanceof HTMLElement,
            );
            if (items.length === 0) return;

            if (isInitiallyVisible) {
              gsap.fromTo(
                items,
                { autoAlpha: 0, y: 18 },
                {
                  autoAlpha: 1,
                  y: 0,
                  duration: 0.5,
                  stagger: 0.055,
                  delay: 0.08,
                  ease: 'power2.out',
                  clearProps: 'transform,opacity,visibility',
                },
              );
            } else {
              gsap.fromTo(
                items,
                { autoAlpha: 0, y: 18 },
                {
                  autoAlpha: 1,
                  y: 0,
                  duration: 0.55,
                  stagger: 0.055,
                  ease: 'power2.out',
                  clearProps: 'transform,opacity,visibility',
                  scrollTrigger: {
                    trigger: group,
                    start: 'top 90%',
                    once: true,
                  },
                },
              );
            }
          });
        });
      }, container);

      const rafId = window.requestAnimationFrame(() => {
        ScrollTrigger.refresh();
      });

      return () => {
        window.cancelAnimationFrame(rafId);
        ctx.revert();
      };
    });

    return () => {
      mm.revert();
    };
  }, [containerRef, routeKey]);
}
