import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { RefObject } from 'react';

gsap.registerPlugin(ScrollTrigger, useGSAP);

// The first 42 frames play once. Scrubbing starts on the settled counter.
const spill = 42 / 30;

function scrubVideo(video: HTMLVideoElement, portrait: boolean) {
    let progress = 0;
    let desiredTime = 0;
    const seek = () => {
        if (video.readyState < 1 || video.seeking) return;
        if (Math.abs(video.currentTime - desiredTime) > 0.01) video.currentTime = desiredTime;
    };

    const opening = gsap
        .timeline({ paused: true })
        .to('.opening', { autoAlpha: 0, duration: 0.3 }, 0)
        .to('.loading-beans', { scale: 1.8, duration: 0.42, ease: 'power2.in' }, 0)
        .from(
            '.flight',
            {
                x: (_, element: HTMLElement) =>
                    window.innerWidth * (portrait ? 0.16 : 0.29) - element.parentElement!.offsetLeft,
                y: (_, element: HTMLElement) => window.innerHeight * 0.81 - element.parentElement!.offsetTop,
                rotation: -210,
                scale: 0.08,
                opacity: 0,
                ease: 'power2.out',
                stagger: 0.085,
                duration: 1.2,
            },
            0.72,
        );

    const beans = { time: 0 };
    const pour = gsap.to(beans, {
        paused: true,
        time: spill,
        duration: spill,
        ease: 'none',
        onUpdate() {
            desiredTime = beans.time;
            seek();
        },
        onComplete() {
            video.style.opacity = '0';
        },
    });

    const show = (position: number) => {
        progress = position;
        pour.pause();
        opening.progress(1);
        if (!Number.isFinite(video.duration) || video.error) return;
        desiredTime = spill + progress * (video.duration - 1 / 30 - spill);
        seek();
        video.style.opacity = progress > 0 && progress < 1 ? '1' : '0';
    };

    const fallback = gsap.delayedCall(1.6, () => opening.play());
    const loaded = () => {
        if (progress > 0 || opening.progress() > 0) {
            show(progress);
            return;
        }
        fallback.kill();
        video.style.opacity = '1';
        opening.play();
        pour.play();
    };
    const failed = () => {
        video.style.opacity = '0';
        opening.progress(1);
    };

    video.addEventListener('loadeddata', loaded, { once: true });
    video.addEventListener('error', failed);
    video.addEventListener('seeked', seek);
    video.preload = 'auto';
    video.src = portrait ? '/images/hero/pour-portrait.mp4' : '/images/hero/pour.mp4';

    return {
        show,
        dispose() {
            video.removeEventListener('loadeddata', loaded);
            video.removeEventListener('error', failed);
            video.removeEventListener('seeked', seek);
            video.removeAttribute('src');
            video.style.opacity = '0';
            video.load();
        },
    };
}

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
                    const video = root.querySelector('video')!;
                    const portrait = Boolean(context.conditions?.portrait);
                    const film = scrubVideo(video, portrait);
                    const playhead = { position: 0 };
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
                        .to(
                            '.bean',
                            {
                                y: (index) => (-(42 + (index % 3) * 25) * window.innerHeight) / 100,
                                rotation: (index) => (index % 2 ? 1 : -1) * 175,
                                xPercent: (index) => (index % 2 ? 1 : -1) * 75,
                                duration: 27,
                                stagger: 0.6,
                                ease: 'power1.in',
                            },
                            0,
                        )
                        .to('.floating', { autoAlpha: 0, duration: 5 }, 22)
                        .to('.home-mark', { autoAlpha: 1, duration: 3 }, 25)
                        .to(
                            playhead,
                            {
                                position: 1,
                                duration: 81,
                                onUpdate: () => film.show(playhead.position),
                            },
                            15,
                        )
                        .to('.bar video, .counter', { objectPosition: '50% 50%', duration: 19 }, 15)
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

                    return () => film.dispose();
                },
            );
            return () => media.revert();
        },
        { scope: story },
    );
}
