import { Head } from '@inertiajs/react';
import { useRef, useState } from 'react';
import { Brewing, Roasts, BeanTray, Visit } from '../coffee/CoffeeStory';
import ShopDialog from '../coffee/ShopDialog';
import { usePour } from '../coffee/usePour';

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

function Arrow() {
    return (
        <svg width="14" height="17" viewBox="0 0 14 17" fill="none" aria-hidden="true">
            <path d="M7 0v15M1 9l6 6 6-6" stroke="currentColor" strokeWidth="1.65" />
        </svg>
    );
}

export default function Home() {
    const story = useRef<HTMLElement>(null);
    const [panel, setPanel] = useState<'menu' | 'visit' | null>(null);
    usePour(story);

    function show(section: string) {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        document.getElementById(section)?.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth' });
    }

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
            <main>
                <section ref={story} className="story">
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
                            <button hidden type="button" className="replay" aria-label="Replay the falling coffee sack">
                                <svg
                                    width="23"
                                    height="23"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    aria-hidden="true"
                                >
                                    <path d="M4 11a8 8 0 1 1 2.4 6.7M4 4v7h7" />
                                </svg>
                            </button>
                        </div>

                        <div className="masthead">
                            <h1>
                                <img src="/assets/icons/concierge.svg" alt="Concierge" width="388" height="75" />
                            </h1>
                            <Mascot />
                        </div>

                        <canvas className="cafe" aria-hidden="true" />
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
                                That golden layer is crema. Tiny bubbles rise through the espresso and settle on the
                                surface as the last drop falls.
                            </aside>
                        </div>
                        <p className="sr-only">
                            Freshly ground coffee, a double shot of espresso and a golden layer of crema.
                        </p>

                        <button type="button" className="cue forward" onClick={() => goTo(0.47)}>
                            Scroll <Arrow />
                        </button>
                        <button type="button" className="cue back" onClick={() => show('fresh')}>
                            Explore roasts <Arrow />
                        </button>
                    </div>
                    <div className="still">
                        <Frame scene="crema" alt="The finished espresso in a Concierge cup." />
                        <button type="button" className="cue" onClick={() => show('fresh')}>
                            Explore roasts <Arrow />
                        </button>
                    </div>
                    <button className="home-mark" type="button" onClick={() => goTo(0)} aria-label="Back to Concierge">
                        <img src="/assets/icons/concierge.svg" alt="" width="95" height="19" />
                    </button>
                </section>
                <Roasts />
                <Brewing />
                <BeanTray />
                <Visit onVisit={() => setPanel('visit')} onTop={() => goTo(0)} />
            </main>
            <footer className="colophon">
                <p>© Concierge Coffee Shop · Badaro, Beirut</p>
                <img src="/assets/icons/concierge.svg" alt="Concierge" width="388" height="75" />
            </footer>
            <nav className="navigation" aria-label="Main">
                <button type="button" onClick={() => goTo(0.7)}>
                    The pour
                </button>
                <button type="button" onClick={() => show('roasts')}>
                    Roasts
                </button>
                <button type="button" onClick={() => show('brewing')}>
                    Brewing
                </button>
                <button type="button" onClick={() => show('visit')}>
                    Visit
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
