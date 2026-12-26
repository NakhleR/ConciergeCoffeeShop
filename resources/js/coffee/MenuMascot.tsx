import { useEffect, useRef } from 'react';

export default function MenuMascot({ side, category }: { side: 'left' | 'right'; category: string }) {
    const portrait = useRef<SVGSVGElement>(null);
    const cups = useRef<SVGGElement>(null);
    const previous = useRef(category);
    const mirrored = side === 'right';

    useEffect(() => {
        const svg = portrait.current!;
        const reduced = matchMedia('(prefers-reduced-motion: reduce)');
        let frame = 0;
        let cursor: { x: number; y: number } | null = null;
        const reset = () => {
            cursor = null;
            svg.style.removeProperty('--look-x');
            svg.style.removeProperty('--look-y');
        };
        function look() {
            frame = 0;
            if (!cursor || reduced.matches) return;
            const box = svg.getBoundingClientRect();
            if (box.bottom < 0 || box.top > innerHeight || !box.width) return;
            const x = (cursor.x - box.left) / box.width;
            const dx = (mirrored ? 1 - x : x) * 232 - 112;
            const dy = ((cursor.y - box.top) / box.height) * 283 - 104;
            const length = Math.hypot(dx, dy, 85);
            svg.style.setProperty('--look-x', String(dx / length));
            svg.style.setProperty('--look-y', String(dy / length));
        }
        function schedule() {
            if (!frame && cursor) frame = requestAnimationFrame(look);
        }
        function follow(e: PointerEvent) {
            if (e.pointerType === 'touch' || reduced.matches) return;
            cursor = { x: e.clientX, y: e.clientY };
            schedule();
        }
        const controller = new AbortController();
        const { signal } = controller;
        window.addEventListener('pointermove', follow, { signal });
        window.addEventListener('scroll', schedule, { signal, passive: true });
        window.addEventListener('resize', schedule, { signal });
        document.documentElement.addEventListener('pointerleave', reset, { signal });
        window.addEventListener('blur', reset, { signal });
        reduced.addEventListener('change', reset, { signal });
        return () => {
            controller.abort();
            cancelAnimationFrame(frame);
        };
    }, [mirrored]);

    useEffect(() => {
        if (previous.current === category) return;
        previous.current = category;
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const wobble = cups.current!.animate(
            [0, -6, 4.5, -2.7, 1.5, -0.6, 0].map((angle) => ({
                transform: 'rotate(' + angle + 'deg)',
                easing: 'ease-in-out',
            })),
            { duration: 650, delay: mirrored ? 60 : 0 },
        );
        return () => wobble.cancel();
    }, [category, mirrored]);

    // Clip the original ink drawing into independently movable layers in its native coordinates.
    const art = 'mascot-' + side;
    const outline =
        'M168 36H232V101L224 105L219 134Q219 139 214 139L196 141L184 139L175 131L169 126L165 120L177 111L184 111L181 93L168 58Z';
    return (
        <svg ref={portrait} viewBox="0 0 232 283" width="232" height="283" aria-hidden="true">
            <defs>
                <image id={art} href="/assets/images/mascot_left.svg" width="232" height="283" />
                <clipPath id={art + '-cups'}>
                    <path d={outline} />
                </clipPath>
                <clipPath id={art + '-face'}>
                    <path
                        clipRule="evenodd"
                        d={'M0 0H232V283H0Z ' + outline + ' M97 99H109V113H97Z M130 98H138V108H130Z'}
                    />
                </clipPath>
            </defs>
            <g transform={mirrored ? 'translate(232 0) scale(-1 1)' : undefined}>
                <use href={'#' + art} clipPath={'url(#' + art + '-face)'} />
                <ellipse className="near-eye" cx="103" cy="106" rx="4.8" ry="6.1" />
                <ellipse className="far-eye" cx="134" cy="103" rx="3" ry="3.9" />
                <g ref={cups} style={{ transformOrigin: '201px 139px' }}>
                    <use href={'#' + art} clipPath={'url(#' + art + '-cups)'} />
                </g>
            </g>
        </svg>
    );
}
