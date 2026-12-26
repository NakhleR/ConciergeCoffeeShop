import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { RefObject } from 'react';

gsap.registerPlugin(ScrollTrigger, useGSAP);

export function usePour(story: RefObject<HTMLElement | null>) {
    useGSAP(
        () => {
            const media = gsap.matchMedia();
            media.add(
                {
                    landscape: '(prefers-reduced-motion: no-preference) and (aspect-ratio > 5/8)',
                    portrait: '(prefers-reduced-motion: no-preference) and (max-aspect-ratio: 5/8)',
                },
                (context) => {
                    const root = story.current!;
                    const portrait = Boolean(context.conditions?.portrait);
                    const playhead = { position: 0 };
                    const abort = new AbortController();
                    const canvas = root.querySelector('canvas')!;
                    const bar = root.querySelector<HTMLElement>('.bar')!;
                    const reveal = gsap
                        .timeline({ paused: true })
                        .to('.opening', { autoAlpha: 0, duration: 0.3 }, 0)
                        .to('.loading-beans', { scale: 1.8, duration: 0.42, ease: 'power2.in' }, 0);
                    const timeout = gsap.delayedCall(1.5, () => {
                        reveal.play();
                    });
                    void import('./bar')
                        .then(({ mountBar }) => mountBar(canvas, bar, portrait, abort.signal, () => playhead.position))
                        .catch((error: unknown) => {
                            if (!abort.signal.aborted) console.warn('Using the stills for the coffee bar.', error);
                        })
                        .finally(() => {
                            if (abort.signal.aborted) return;
                            timeout.kill();
                            reveal.play();
                        });
                    const timeline = gsap.timeline({
                        defaults: { ease: 'none' },
                        scrollTrigger: {
                            trigger: root,
                            start: 'top top',
                            end: 'bottom bottom',
                            scrub: 0.32,
                        },
                    });

                    timeline
                        .to('.forward', { autoAlpha: 0, y: 12, duration: 5 }, 0)
                        .to('.cartoon', { scaleY: 0.78, scaleX: 1.1, rotation: 5, duration: 4, ease: 'power2.in' }, 0)
                        .to(
                            '.cartoon',
                            { scaleY: 1.05, scaleX: 0.94, rotation: -5, duration: 3, ease: 'power3.out' },
                            4,
                        )
                        .to(
                            '.tumbler',
                            {
                                xPercent: -68,
                                yPercent: portrait ? 0 : -20,
                                rotation: -195,
                                duration: 6,
                                ease: 'power1.out',
                            },
                            4,
                        )
                        .to(
                            '.tumbler',
                            { xPercent: -136, yPercent: 109, rotation: -435, duration: 7, ease: 'power1.in' },
                            10,
                        )
                        .to('.flourish path', { attr: { 'stroke-dashoffset': 0 }, duration: 7 }, 5)
                        .to('.flourish path', { attr: { 'stroke-dashoffset': -1 }, duration: 5 }, 12)
                        .to(
                            '.concierge',
                            { scaleY: 0.06, yPercent: 5, rotation: 9, duration: 8, ease: 'back.in(1.2)' },
                            7,
                        )
                        .to('.mascot', { autoAlpha: 0, duration: 2 }, 14)
                        .to('.masthead', { yPercent: -101, duration: 17, ease: 'power1.inOut' }, 11)
                        .to('.bar', { top: 0, duration: 17, ease: 'power1.inOut' }, 11)
                        .to('.home-mark', { autoAlpha: 1, duration: 3 }, 25)
                        .to(playhead, { position: 1, duration: 100 }, 0)
                        .to('.counter', { objectPosition: '50% 50%', duration: 19 }, 15)
                        .to('.crema', { opacity: 1, duration: 12 }, 56)
                        .to('.back', { autoAlpha: 1, duration: 4 }, 96);

                    for (const [index, caption] of ['.ground', '.shot', '.finish'].entries()) {
                        const start = [42, 64, 89][index];
                        timeline.fromTo(
                            caption,
                            { xPercent: -105, visibility: 'visible' },
                            { xPercent: 0, duration: 4, ease: 'power2.out' },
                            start,
                        );
                        if (index !== 2)
                            timeline.to(caption, { xPercent: -105, duration: 4, ease: 'power2.in' }, start + 12);
                    }

                    timeline
                        .fromTo(
                            '.grind-note',
                            { xPercent: 105, visibility: 'visible' },
                            { xPercent: 0, duration: 4, ease: 'power2.out' },
                            43,
                        )
                        .to('.grind-note', { xPercent: 105, duration: 4, ease: 'power2.in' }, 54)
                        .fromTo(
                            '.crema-note',
                            { xPercent: 105, visibility: 'visible' },
                            { xPercent: 0, duration: 4, ease: 'power2.out' },
                            90,
                        );

                    return () => abort.abort();
                },
            );
            return () => media.revert();
        },
        { scope: story },
    );
}
