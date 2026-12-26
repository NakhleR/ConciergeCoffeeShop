import { useEffect, useRef, useState } from 'react';
import { InstagramLink, PhoneLink } from './ShopDialog';

const statement =
    'A cup of coffee starts with a cherry. Where it grew, how we roast it and the way you brew it all leave a trace in the cup.';

const roasts = [
    [
        'Light',
        'A short roast keeps the fruit in focus. Look for a little citrus, floral aromas and the clean finish of a cup of tea.',
    ],
    [
        'Medium',
        'A little longer in the drum brings out a rounder sweetness. Think toasted almonds, milk chocolate and a hint of ripe fruit.',
    ],
    [
        'Dark',
        'A deep roast gives the cup its weight. The fruit takes a back seat to bittersweet cocoa and a long, smoky finish.',
    ],
];

const methods = [
    [
        'Espresso',
        'Fine',
        'Tamp the grounds evenly. For a double shot, start with 18 g of coffee and aim for 36 g in the cup in about 25 to 30 seconds.',
    ],
    [
        'Filter',
        'Medium',
        'Rinse the paper, then add 15 g of coffee. Wet the grounds and wait 30 seconds. Slowly pour in circles until you’ve used 250 ml of water.',
    ],
    [
        'French press',
        'Coarse',
        'Pour 500 ml of hot water over 30 g of coffee. Steep for four minutes, press the plunger gently and pour the coffee straight into your cups.',
    ],
    [
        'Cold brew',
        'Extra coarse',
        'Stir 60 g of coffee into 600 ml of cold water. Let it steep overnight in the fridge, then strain and serve over ice.',
    ],
];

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

export function Roasts() {
    const section = useScene('roasts');
    return (
        <>
            <div id="fresh">
                <p>
                    {statement.split(' ').map((word, index) => (
                        <span
                            key={index}
                            style={{ animationRange: 'entry ' + index * 1.94 + '% entry ' + (index * 1.94 + 13) + '%' }}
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

export function Brewing() {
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

export function Visit({ onTop, onVisit }: { onTop: () => void; onVisit: () => void }) {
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
                        Badaro, Beirut ↗
                    </button>
                </div>
                <div>
                    <span>Call us</span>
                    <PhoneLink />
                </div>
                <div>
                    <span>Instagram</span>
                    <InstagramLink />
                </div>
            </address>
            <button type="button" className="to-top" onClick={onTop}>
                Back to the top ↑
            </button>
        </section>
    );
}
