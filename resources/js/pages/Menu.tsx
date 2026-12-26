import { Head, Link } from '@inertiajs/react';
import { useRef, useState } from 'react';
import menu from '../coffee/menu.json';
import '../../css/menu.css';

const labels: Record<string, string> = {
    'Filtered Coffee': 'Filter',
    'Tea Selection': 'Tea',
    'Retail Coffee (250 g)': 'Coffee Bags',
};
const coffeeAndTea = new Set(['Hot Coffee', 'Filtered Coffee', 'Tea Selection', 'Retail Coffee (250 g)']);

const illustrations: Record<string, string> = {
    'Hot Coffee':
        'M6 17Q5 35 20 35T34 17Z M34 19C46 13 45 29 33 29M3 37Q20 43 38 37 M15 12C19 8 10 7 16 3M23 12C28 8 19 7 24 2',
    'Cold Drinks':
        'M10 12H35L32 40H13ZM8 12H37M25 12L29 3H37M12 23Q16 21 21 23T33 22 M16 18L20 16 23 21M20 30L26 27 28 32 22 35Z',
    'Filtered Coffee':
        'M4 7H36L24 24H16ZM33 11C44 6 42 19 29 18M12 24H29M12 29L9 35Q8 40 12 40H29Q33 40 32 36L29 29M11 35Q17 32 23 35T31 35M13 11L18 19M20 11L22 19',
    'Tea Selection':
        'M12 17Q4 28 15 36H31Q40 28 33 17ZM13 16Q22 6 32 16M21 11V8H25V11M34 19Q46 11 41 24Q39 29 35 29M10 27Q4 25 2 14L7 15L11 21M14 40H33',
    Refreshments:
        'M10 17H35L32 40H13ZM8 17H36M16 17L12 5H5M23 16A9 9 0 1 1 35 21M32 13L35 8M31 13L27 10M32 13L37 15M12 24Q19 21 23 24T34 24',
    'Retail Coffee (250 g)':
        'M9 5H35V11H9ZM11 11L7 38Q21 41 37 38L33 11M12 34H32M27 19C22 14 12 25 17 29C23 35 33 24 27 19ZM17 29C19 24 26 25 27 19',
    'Add-ons':
        'M10 41H29V23Q29 17 23 16V11H16V16Q10 17 10 23ZM15 11H24M19 10V5H30L35 9M15 5H22M10 24H29M10 35H29M36 15V18',
    Dessert:
        'M5 21L27 11Q36 12 39 21V36H5ZM5 21H39M5 27Q10 31 15 27T25 27T35 27L39 27 M19 12A4 4 0 1 1 27 12 M23 7Q24 3 29 2',
    Alcohol: 'M12 5H32L34 17C37 34 7 34 10 17ZM11 17Q16 14 22 17T34 17M22 29V40M13 40H31',
};

function normalize(value: string) {
    return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

function Section({ title, items }: (typeof menu)[number]) {
    return (
        <section className="menu-section">
            <h2>
                <svg
                    viewBox="0 0 44 44"
                    width="40"
                    height="40"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.3"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    aria-hidden="true"
                >
                    <path d={illustrations[title]} />
                </svg>
                {title}
            </h2>
            <ul>
                {items.map(({ name, description, price }) => (
                    <li key={name}>
                        <div className="price-line">
                            <strong>{name}</strong>
                            <span className="leader" aria-hidden="true" />
                            <span className="price">
                                {price}
                                <span className="sr-only"> LBP</span>
                            </span>
                        </div>
                        <p>{description}</p>
                    </li>
                ))}
            </ul>
        </section>
    );
}

function SearchIcon() {
    return (
        <svg
            aria-hidden="true"
            width="21"
            height="21"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
        >
            <circle cx="10" cy="10" r="7.25" />
            <path d="M15.3 15.3L22 22" />
        </svg>
    );
}

export default function Menu() {
    const [category, setCategory] = useState('All');
    const [search, setSearch] = useState('');
    const [searching, setSearching] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const searchButton = useRef<HTMLButtonElement>(null);
    const mast = useRef<HTMLDivElement>(null);
    const rail = useRef<HTMLDivElement>(null);
    const terms = normalize(search).split(/\s+/);
    const groups = menu
        .filter((group) => category === 'All' || category === group.title)
        .map(({ title, items }) => ({
            title,
            items: items.filter(({ name, description }) => {
                const text = normalize([name, description, title].join(' '));
                return terms.every((term) => text.includes(term));
            }),
        }))
        .filter((group) => group.items.length)
        .sort((a, b) => Number(coffeeAndTea.has(b.title)) - Number(coffeeAndTea.has(a.title)));
    const count = groups.reduce((total, group) => total + group.items.length, 0);

    function resetScroll() {
        if (mast.current && window.scrollY > mast.current.offsetHeight) window.scrollTo(0, mast.current.offsetHeight);
    }

    function collapseCategories() {
        setExpanded(false);
        requestAnimationFrame(() => {
            const track = rail.current;
            const active = track?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
            if (track && active) track.scrollLeft = active.offsetLeft - (track.clientWidth - active.offsetWidth) / 2;
        });
    }

    function choose(title: string) {
        setCategory(title);
        collapseCategories();
        resetScroll();
    }

    function endSearch() {
        setSearch('');
        setSearching(false);
        requestAnimationFrame(() => searchButton.current?.focus({ preventScroll: true }));
    }

    return (
        <>
            <Head title="Menu — Concierge Coffee Shop" />
            <main className="menu-page">
                <header className="menu-top">
                    <Link href="/" className="cafe-link">
                        <svg
                            width="20"
                            height="17"
                            viewBox="0 0 20 17"
                            stroke="currentColor"
                            strokeWidth="1.9"
                            fill="none"
                            aria-hidden="true"
                        >
                            <path d="M20 8.5H2M9 1L1.5 8.5 9 16" />
                        </svg>
                        <span>
                            Back<span> to café</span>
                        </span>
                    </Link>
                    <Link href="/" className="menu-brand">
                        <img src="/assets/icons/concierge.svg" alt="Concierge" width="165" height="32" />
                    </Link>
                    <button
                        type="button"
                        ref={searchButton}
                        aria-expanded={searching}
                        className="find-drink"
                        onClick={() => {
                            setSearching(true);
                            collapseCategories();
                        }}
                        aria-label="Search menu"
                    >
                        <SearchIcon />
                        <span>Search</span>
                    </button>
                    {searching && (
                        <div className="menu-search" role="search">
                            <SearchIcon />
                            <input
                                type="search"
                                autoFocus
                                aria-label="Search the menu"
                                value={search}
                                placeholder="Search the menu"
                                onChange={(e) => {
                                    setSearch(e.target.value);
                                    choose('All');
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === 'Escape') {
                                        e.preventDefault();
                                        endSearch();
                                    }
                                }}
                            />
                            <button type="button" onClick={endSearch}>
                                Cancel
                            </button>
                        </div>
                    )}
                </header>
                <div className="menu-title" ref={mast}>
                    <span>Badaro, Beirut</span>
                    <div className="menu-lockup">
                        <img src="/assets/images/mascot_left.svg" alt="" width="232" height="283" />
                        <h1>Menu</h1>
                        <img src="/assets/images/mascot_right.svg" alt="" width="232" height="283" />
                    </div>
                    <span>Prices in LBP</span>
                </div>
                <div className="menu-filters">
                    <div
                        ref={rail}
                        role="group"
                        aria-label="Menu categories"
                        id="menu-categories"
                        className={expanded ? 'expanded' : ''}
                    >
                        {['All', ...menu.map((group) => group.title)].map((title) => (
                            <button
                                key={title}
                                type="button"
                                aria-pressed={category === title}
                                onClick={() => choose(title)}
                            >
                                {labels[title] ?? title}
                            </button>
                        ))}
                    </div>
                    <button
                        type="button"
                        className="more-categories"
                        aria-expanded={expanded}
                        aria-controls="menu-categories"
                        aria-label={expanded ? 'Collapse categories' : 'Show all categories'}
                        onClick={() => (expanded ? collapseCategories() : setExpanded(true))}
                    >
                        <svg
                            width="16"
                            height="10"
                            viewBox="0 0 16 10"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            aria-hidden="true"
                        >
                            <path d="M1 1.5 8 8.5 15 1.5" />
                        </svg>
                    </button>
                </div>
                <div className="menu-list" key={category}>
                    <p role="status" className={search && count ? 'match-count' : 'sr-only'}>
                        {count} {count === 1 ? 'item' : 'items'}
                        {search && ' matching “' + search + '”'}
                    </p>
                    {count === 0 ? (
                        <div className="menu-empty">
                            <h2>No matches here</h2>
                            <button
                                type="button"
                                onClick={() => {
                                    choose('All');
                                    endSearch();
                                }}
                            >
                                Show the full menu
                            </button>
                        </div>
                    ) : (
                        <div className={groups.length === 1 ? 'one-category' : 'menu-columns'}>
                            {groups.map((group) => (
                                <Section {...group} key={group.title} />
                            ))}
                        </div>
                    )}
                </div>
                <footer>
                    <img src="/assets/icons/keyhole.svg" alt="" width="25" height="25" />
                    <span>Concierge Coffee Shop · Badaro, Beirut</span>
                    <button
                        type="button"
                        onClick={() =>
                            window.scrollTo({
                                top: 0,
                                behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
                            })
                        }
                    >
                        Back to top ↑
                    </button>
                </footer>
            </main>
        </>
    );
}
