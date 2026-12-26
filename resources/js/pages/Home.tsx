import { Head } from '@inertiajs/react';
import { useRef, useState } from 'react';
import ShopDialog from '../coffee/ShopDialog';
import { usePour } from '../coffee/usePour';

const beans = [
    { model: 0, left: 4, top: 65, size: 10, angle: -12 },
    { model: 2, left: 24, top: 32, size: 5.8, angle: 57 },
    { model: 3, left: 40, top: 61, size: 4.2, angle: -52 },
    { model: 1, left: 54, top: 41, size: 3.2, angle: 53 },
    { model: 0, left: 75, top: 94, size: 10.6, angle: 69 },
    { model: 4, left: 94, top: 62, size: 8.1, angle: 4 },
    { model: 2, left: 95, top: 24, size: 4.2, angle: -37 },
];

function Mascot() {
    return (
        <div className="mascot" aria-hidden="true">
            <div className="cartoon">
                <svg className="flourish" viewBox="0 0 300 100" fill="none">
                    <path
                        d="M293 83C252 8 142 38 175 65C204 89 212 19 129 15C82 12 33 36 8 86"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        pathLength="1"
                        strokeDasharray="1"
                        strokeDashoffset="1"
                    />
                </svg>
                <img alt="" className="concierge" src="/assets/images/mascot_right.svg" />
                <img alt="" className="tumbler" src="/assets/images/mascot_right.svg" />
            </div>
        </div>
    );
}

function Frame({ scene, alt }: { scene: 'counter' | 'crema'; alt: string }) {
    return (
        <picture>
            <source media="(max-aspect-ratio: 5/8)" srcSet={`/images/hero/${scene}-portrait.webp`} />
            <img
                className={scene}
                src={`/images/hero/${scene}.webp`}
                alt={alt}
                fetchPriority={scene === 'counter' ? 'high' : 'auto'}
            />
        </picture>
    );
}

function Arrow({ up = false }: { up?: boolean }) {
    return (
        <svg
            width="14"
            height="17"
            viewBox="0 0 14 17"
            fill="none"
            aria-hidden="true"
            style={{ rotate: up ? '180deg' : undefined }}
        >
            <path d="M7 0v15M1 9l6 6 6-6" stroke="currentColor" strokeWidth="1.65" />
        </svg>
    );
}

export default function Home() {
    const story = useRef<HTMLElement>(null);
    const [panel, setPanel] = useState<'menu' | 'visit' | null>(null);
    usePour(story);

    function goTo(progress: number) {
        const root = story.current!;
        const distance = root.offsetHeight - root.firstElementChild!.clientHeight;
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({
            top: root.offsetTop + distance * (reduced && progress > 0 ? 1 : progress),
            behavior: reduced ? 'instant' : 'smooth',
        });
    }

    return (
        <>
            <Head title="Concierge Coffee Shop — Badaro, Beirut" />
            <main ref={story} className="story">
                <div className="stage">
                    <div className="opening" aria-hidden="true">
                        <img src="/assets/icons/keyhole.svg" alt="" width="28" height="28" />
                        <div className="loading-beans">
                            {Array.from({ length: 12 }, (_, index) => (
                                <img
                                    key={index}
                                    src={`/images/hero/bean-${index % 4}.webp`}
                                    alt=""
                                    style={{ transform: `rotate(${30 * index}deg) translateY(-62px)` }}
                                />
                            ))}
                        </div>
                    </div>
                    <div className="bar">
                        <Frame
                            scene="counter"
                            alt="A Concierge espresso machine and an open sack of coffee beans on the wooden café bar."
                        />
                        <Frame scene="crema" alt="" />
                        <video muted playsInline preload="none" aria-hidden="true" />
                    </div>

                    <div className="masthead">
                        <h1>
                            <img src="/assets/icons/concierge.svg" alt="Concierge" width="388" height="75" />
                        </h1>
                        <Mascot />
                    </div>

                    <div className="floating" aria-hidden="true">
                        {beans.map(({ model, left, top, size, angle }, i) => (
                            <div
                                key={left}
                                className="bean"
                                style={{ left: left + '%', top: top + '%', width: size + 'vw' }}
                            >
                                <div className="flight">
                                    <img
                                        alt=""
                                        width="300"
                                        height="270"
                                        src={`/images/hero/bean-${model}.webp`}
                                        style={{ rotate: angle + 'deg', animationDelay: -i * 1.3 + 's' }}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="captions" aria-hidden="true">
                        <p className="ground">
                            Ground
                            <br />
                            fresh
                        </p>
                        <aside className="grind-note">
                            The aroma hits first. A fresh grind releases the oils inside each bean, just before the
                            water meets the coffee.
                        </aside>
                        <p className="shot">
                            The
                            <br />
                            shot
                        </p>
                        <p className="finish">
                            The
                            <br />
                            crema
                        </p>
                        <aside className="crema-note">
                            That golden layer is crema. Tiny bubbles rise through the espresso and settle on the surface
                            as the last drop falls.
                        </aside>
                    </div>
                    <p className="sr-only">
                        Freshly ground coffee, a double shot of espresso and a golden layer of crema.
                    </p>
                    <button className="home-mark" type="button" onClick={() => goTo(0)} aria-label="Back to Concierge">
                        <img src="/assets/icons/concierge.svg" alt="" width="95" height="19" />
                    </button>
                    <button type="button" className="cue forward" onClick={() => goTo(0.47)}>
                        Scroll <Arrow />
                    </button>
                    <button type="button" className="cue back" onClick={() => goTo(0)}>
                        Back to the bar <Arrow up />
                    </button>
                </div>
                <div className="still">
                    <Frame scene="crema" alt="The finished espresso in a Concierge cup." />
                    <button type="button" className="cue" onClick={() => goTo(0)}>
                        Back to the bar <Arrow up />
                    </button>
                </div>
            </main>
            <nav className="navigation" aria-label="Main">
                <button type="button" onClick={() => goTo(0.7)}>
                    The pour
                </button>
                <button type="button" onClick={() => setPanel('visit')} aria-haspopup="dialog">
                    Visit us
                </button>
                <button type="button" className="open-menu" onClick={() => setPanel('menu')} aria-haspopup="dialog">
                    Menu
                    <svg
                        width="15"
                        height="12"
                        viewBox="0 0 15 12"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        aria-hidden="true"
                    >
                        <path d="M0 3h15M0 9h15" />
                    </svg>
                </button>
            </nav>
            {panel && <ShopDialog panel={panel} onClose={() => setPanel(null)} />}
        </>
    );
}
