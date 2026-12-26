import { useEffect, useRef, useState } from 'react';
import { InstagramLink, PhoneLink } from './ShopDialog';

import type { Shop, Story } from './content';

function useScene(kind: 'roasts' | 'tray') {
    const section = useRef<HTMLElement>(null);
    useEffect(() => {
        const root = section.current!;
        const reduced = matchMedia('(prefers-reduced-motion: reduce)');
        let controller: AbortController | undefined;
        function load() {
            controller?.abort();
            if (kind === 'roasts' && reduced.matches) return;
            controller = new AbortController();
            const { signal } = controller;
            void import('./beanScenes')
                .then((scenes) => {
                    if (!signal.aborted) return scenes[kind](root, signal);
                })
                .catch((error: unknown) => {
                    if (!signal.aborted) console.warn('Using the illustrated beans.', error);
                });
        }
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (!entry.isIntersecting) return;
                observer.disconnect();
                reduced.addEventListener('change', load);
                load();
            },
            { rootMargin: '80% 0px' },
        );
        observer.observe(root);
        return () => {
            observer.disconnect();
            reduced.removeEventListener('change', load);
            controller?.abort();
        };
    }, [kind]);
    return section;
}

export function Roasts({ copy }: { copy: Story }) {
    const roasts = [
        ['Light', copy.light],
        ['Medium', copy.medium],
        ['Dark', copy.dark],
    ];
    const words = copy.intro.split(/\s+/);
    const step = 55 / words.length;
    const section = useScene('roasts');
    return (
        <>
            <div id="fresh">
                <p>
                    {words.map((word, index) => (
                        <span
                            key={index}
                            style={{ animationRange: 'entry ' + index * step + '% entry ' + (index * step + 13) + '%' }}
                        >
                            {word}{' '}
                        </span>
                    ))}
                </p>
            </div>
            <section id="roasts" ref={section} aria-labelledby="roasts-title">
                <div className="roast-stage">
                    <h2 id="roasts-title">Three roasts</h2>
                    <canvas aria-hidden="true" />
                    {roasts.map(([name, description], i) => (
                        <article key={name}>
                            <img loading="lazy" alt="" src={'/images/hero/bean-' + i + '.webp'} />
                            <div>
                                <h3>{name}</h3>
                                <p>{description}</p>
                            </div>
                        </article>
                    ))}
                </div>
            </section>
        </>
    );
}

export function Brewing({ copy }: { copy: Story }) {
    const methods = [
        ['Espresso', 'Fine', copy.espresso],
        ['Filter', 'Medium', copy.filter],
        ['French press', 'Coarse', copy.press],
        ['Cold brew', 'Extra coarse', copy.cold_brew],
    ];
    const [selected, setSelected] = useState<string | null>('Espresso');
    return (
        <section id="brewing" aria-labelledby="brewing-title">
            <h2 id="brewing-title">Brew it your way</h2>
            <p>One bag of beans, four ways to brew. Choose a method to find the grind and a recipe to start with.</p>
            {methods.map(([name, grind, recipe], i) => {
                const open = selected === name;
                return (
                    <div className="method" key={name}>
                        <h3>
                            <button
                                type="button"
                                aria-expanded={open}
                                aria-controls={'recipe-' + i}
                                onClick={() => setSelected(open ? null : name)}
                            >
                                {name}
                                <span>{grind} grind</span>
                            </button>
                        </h3>
                        <div className="recipe" id={'recipe-' + i} aria-hidden={!open}>
                            <div>
                                <p>{recipe}</p>
                                <img
                                    loading="lazy"
                                    width="840"
                                    height="300"
                                    src={'/images/grinds/' + grind.toLowerCase().replace(' ', '-') + '.webp'}
                                    alt={grind + ' coffee grounds'}
                                />
                            </div>
                        </div>
                    </div>
                );
            })}
        </section>
    );
}

export function BeanTray() {
    const section = useScene('tray');
    return (
        <section id="tray" ref={section} aria-labelledby="tray-title">
            <div className="tray-copy">
                <h2 id="tray-title">
                    Stir the
                    <br />
                    beans
                </h2>
                <p>Push them around, pick one up and throw it.</p>
            </div>
            <canvas aria-hidden="true" />
            <button type="button" className="shake">
                Shake the tray
            </button>
        </section>
    );
}

export function Visit({ shop, onTop, onVisit }: { shop: Shop; onTop: () => void; onVisit: () => void }) {
    return (
        <section id="visit" aria-labelledby="visit-title">
            <h2 id="visit-title">
                Come by
                <br />
                for a cup
            </h2>
            <address>
                <div>
                    <span>Find us</span>
                    <button type="button" aria-haspopup="dialog" onClick={onVisit}>
                        {shop.location} ↗
                    </button>
                </div>
                <div>
                    <span>Call us</span>
                    <PhoneLink shop={shop} />
                </div>
                <div>
                    <span>Instagram</span>
                    <InstagramLink shop={shop} />
                </div>
            </address>
            <button type="button" className="to-top" onClick={onTop}>
                Back to the top ↑
            </button>
        </section>
    );
}
