import { Head, Link } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import MenuMascot from '../coffee/MenuMascot';
import type { Category } from '../coffee/content';
import { illustrations } from '../coffee/illustrations';
import '../../css/menu.css';

const labels: Record<string, string> = {
    'Filtered Coffee': 'Filter',
    'Tea Selection': 'Tea',
    'Retail Coffee (250 g)': 'Coffee Bags',
};
const coffeeAndTea = new Set(['Hot Coffee', 'Filtered Coffee', 'Tea Selection', 'Retail Coffee (250 g)']);

function normalize(value: string) {
    return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

function Section({ title, items, icon }: Category) {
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
                    <path d={illustrations[icon]} />
                </svg>
                {title}
            </h2>
            <ul>
                {items.map(({ name, description, price }, index) => (
                    <li key={index}>
                        <div className="price-line">
                            <strong>{name}</strong>
                            <span className="leader" aria-hidden="true" />
                            <span className="price">
                                {price.toLocaleString('en-US')}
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

export default function Menu({
    menu,
    location,
    preview,
}: {
    menu: Category[];
    location: string;
    preview: number | null;
}) {
    const home = preview ? '/admin/preview/' + preview : '/';
    const titles = new Set(menu.map((group) => group.title.toLowerCase()));
    const [category, setCategory] = useState('All');
    const [search, setSearch] = useState('');
    const [searching, setSearching] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const searchButton = useRef<HTMLButtonElement>(null);
    const mast = useRef<HTMLDivElement>(null);
    const rail = useRef<HTMLDivElement>(null);
    const [overflow, setOverflow] = useState(false);
    useEffect(() => {
        const track = rail.current!;
        const container = track.parentElement!;
        const measure = () => {
            const needed = Array.from(track.children).reduce(
                (total, child) => total + child.getBoundingClientRect().width,
                0,
            );
            const crowded = needed > container.clientWidth + 1;
            setOverflow(crowded);
            if (!crowded) setExpanded(false);
        };
        const observer = new ResizeObserver(measure);
        observer.observe(container);
        for (const child of track.children) observer.observe(child);
        return () => observer.disconnect();
    }, [menu]);
    const terms = normalize(search).split(/\s+/);
    const groups = menu
        .filter((group) => category === 'All' || category === group.title)
        .map(({ items, ...group }) => ({
            ...group,
            items: items.filter(({ name, description }) => {
                const text = normalize([name, description, group.title].join(' '));
                return terms.every((term) => text.includes(term));
            }),
        }))
        .filter((group) => group.items.length)
        .sort((a, b) => Number(coffeeAndTea.has(b.icon)) - Number(coffeeAndTea.has(a.icon)));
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
            {preview && (
                <a href="/admin" className="preview-badge">
                    Preview · Editor ↗
                </a>
            )}
            <main className="menu-page">
                <header className="menu-top">
                    <Link href={home} className="cafe-link">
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
                    <Link href={home} className="menu-brand">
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
                    <span>{location}</span>
                    <div className="menu-lockup">
                        <MenuMascot side="left" category={category} />
                        <h1>Menu</h1>
                        <MenuMascot side="right" category={category} />
                    </div>
                    <span>Prices in LBP</span>
                </div>
                <div className={overflow ? 'menu-filters overflowed' : 'menu-filters'}>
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
                                {Object.hasOwn(labels, title) && !titles.has(labels[title].toLowerCase())
                                    ? labels[title]
                                    : title}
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
                    <span>Concierge Coffee Shop · {location}</span>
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
