import { Head, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import MenuEditor from '../coffee/MenuEditor';
import type { SiteContent, Story } from '../coffee/content';
import '../../css/admin.css';

type Revision = { id: number; version: number; published: boolean; editor: string; date: string };
type Snapshot = Omit<Revision, 'date'> & { content: SiteContent };
type Props = { current: Snapshot; history: Revision[]; live: number; editor: string };

const tabs = ['Menu', 'Café details', 'Coffee story', 'History'] as const;
const storyFields: Record<keyof Story, string> = {
    grind: 'Grinding caption',
    crema: 'Crema caption',
    intro: 'Introduction to roasts',
    light: 'Light roast',
    medium: 'Medium roast',
    dark: 'Dark roast',
    espresso: 'Espresso recipe',
    filter: 'Filter recipe',
    press: 'French press recipe',
    cold_brew: 'Cold brew recipe',
};

export default function Admin({ current, history, live, editor }: Props) {
    const [tab, setTab] = useState<(typeof tabs)[number]>('Menu');
    const [content, setContent] = useState(current.content);
    const [baseVersion, setBaseVersion] = useState(current.version);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState('');
    const [problem, setProblem] = useState('');
    const [reset, setReset] = useState(0);
    const dirty = JSON.stringify(content) !== JSON.stringify(current.content);
    const stale = baseVersion !== current.version;
    const { menu, shop, story } = content;
    const status = dirty ? 'Unsaved changes' : current.published ? 'Published' : 'Draft saved';

    useEffect(() => {
        if (!dirty) return;
        const warn = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            event.returnValue = true;
        };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [dirty]);

    function update(patch: Partial<SiteContent>) {
        setNotice('');
        setProblem('');
        setContent({ ...content, ...patch });
    }

    function save(published: boolean) {
        if (published && !window.confirm('Publish all changes to the live café and menu?')) return;
        setBusy(true);
        setProblem('');
        setNotice('');
        router.post(
            '/admin/revisions',
            { version: baseVersion, content, published },
            {
                preserveScroll: true,
                onSuccess: (page) => {
                    const saved = page.props.current as Snapshot;
                    setBaseVersion(saved.version);
                    setContent(saved.content);
                    setNotice(
                        published
                            ? 'The café and menu are live.'
                            : 'Draft saved. Visitors still see version ' + live + '.',
                    );
                },
                onError: (errors) => {
                    const section = Object.keys(errors)[0]?.split('.')[1];
                    if (section === 'shop') setTab('Café details');
                    if (section === 'story') setTab('Coffee story');
                    if (section === 'menu') setTab('Menu');
                    window.scrollTo(0, 0);
                    setProblem(
                        Object.entries(errors)
                            .map(([field, error]) => {
                                const parts = field.split('.');
                                if (field === 'content.shop.instagram')
                                    return 'Enter an Instagram username without @ or a link.';
                                if (field === 'content.shop.phone')
                                    return 'Enter a phone number using digits, spaces and an optional leading +.';
                                if (field === 'content.shop.location') return 'Enter the café location.';
                                if (parts[1] === 'story' && Object.hasOwn(storyFields, parts[2])) {
                                    return 'Check the text for “' + storyFields[parts[2] as keyof Story] + '”.';
                                }
                                if (parts[1] === 'menu' && parts[2]) {
                                    const group = menu[Number(parts[2])];
                                    const item = group?.items[Number(parts[4])];
                                    return [group?.title, item?.name, error].filter(Boolean).join(' · ');
                                }
                                return error;
                            })
                            .join(' '),
                    );
                },
                onFinish: () => setBusy(false),
            },
        );
    }
    function canDiscard() {
        return !dirty || window.confirm('Discard unsaved changes?');
    }

    async function restore(revision: Revision) {
        if (!canDiscard()) return;
        setBusy(true);
        setNotice('');
        setProblem('');
        try {
            const response = await fetch('/admin/revisions/' + revision.id, {
                headers: { Accept: 'application/json' },
            });
            if (!response.ok) throw new Error();
            const previous: Snapshot = await response.json();
            update(previous.content);
            setReset((n) => n + 1);
            setTab('Menu');
            setNotice('Loaded version ' + revision.version + '. Save a draft or publish to keep it.');
            window.scrollTo(0, 0);
        } catch {
            setProblem('Could not load that version. Check your connection and sign in again if needed.');
        } finally {
            setBusy(false);
        }
    }

    return (
        <main className="cms">
            <Head title="Site editor — Concierge" />
            <header className="cms-top">
                <img src="/assets/icons/concierge.svg" alt="Concierge" width="170" height="33" />
                <span>Site editor</span>
                <a href="/" target="_blank" rel="noreferrer">
                    View café ↗
                </a>
                <button
                    type="button"
                    disabled={busy}
                    title={editor}
                    onClick={() => {
                        if (canDiscard()) router.post('/admin/logout');
                    }}
                >
                    Sign out
                </button>
            </header>
            <div className="cms-paper">
                <nav aria-label="Editor sections">
                    {tabs.map((label) => (
                        <button type="button" key={label} aria-pressed={tab === label} onClick={() => setTab(label)}>
                            {label}
                        </button>
                    ))}
                </nav>
                <div className="cms-actions">
                    <div>
                        <h1>{tab}</h1>
                        <span className="cms-status" data-live={!dirty && current.published} role="status">
                            {busy ? 'Working…' : status} · v{current.version}
                        </span>
                    </div>
                    <div>
                        {!dirty && !current.published && (
                            <a
                                href={'/admin/preview/' + current.id + (tab === 'Menu' ? '/menu' : '')}
                                target="_blank"
                                rel="noreferrer"
                            >
                                Preview ↗
                            </a>
                        )}
                        {(dirty || stale) && (
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                    if (canDiscard()) {
                                        update(current.content);
                                        setBaseVersion(current.version);
                                        setReset((n) => n + 1);
                                    }
                                }}
                            >
                                Discard
                            </button>
                        )}
                        <button
                            className="cms-outline"
                            type="button"
                            disabled={busy || stale || !dirty}
                            onClick={() => save(false)}
                        >
                            Save draft
                        </button>
                        <button
                            className="cms-solid"
                            type="button"
                            disabled={busy || stale || (!dirty && current.published)}
                            onClick={() => save(true)}
                        >
                            Publish
                        </button>
                    </div>
                </div>
                {stale ? (
                    <p role="alert">
                        Another editor saved a newer version. Copy any changes you want to keep, then select Discard to
                        load their version.
                    </p>
                ) : (
                    problem && <p role="alert">{problem}</p>
                )}
                {notice && (
                    <p role="status" className="cms-notice">
                        {notice}
                    </p>
                )}
                <fieldset disabled={busy}>
                    <div hidden={tab !== 'Menu'}>
                        <MenuEditor key={reset} menu={menu} onChange={(next) => update({ menu: next })} />
                    </div>
                    {tab === 'Café details' && (
                        <section className="cms-fields">
                            <p>These details appear in the visit section, contact window and menu.</p>
                            <label>
                                Location
                                <input
                                    value={shop.location}
                                    maxLength={60}
                                    onChange={(e) => update({ shop: { ...shop, location: e.target.value } })}
                                />
                            </label>
                            <label>
                                Phone number
                                <input
                                    type="tel"
                                    value={shop.phone}
                                    maxLength={25}
                                    onChange={(e) => update({ shop: { ...shop, phone: e.target.value } })}
                                />
                            </label>
                            <label>
                                Instagram username without @
                                <input
                                    value={shop.instagram}
                                    maxLength={30}
                                    onChange={(e) => update({ shop: { ...shop, instagram: e.target.value } })}
                                />
                            </label>
                        </section>
                    )}
                    {tab === 'Coffee story' && (
                        <section className="cms-fields cms-copy">
                            {(Object.keys(storyFields) as (keyof Story)[]).map((key) => {
                                const limit = storyFields[key].endsWith('recipe') ? 350 : 180;
                                return (
                                    <label key={key}>
                                        <span>
                                            {storyFields[key]}
                                            <small>
                                                {story[key].length} / {limit}
                                            </small>
                                        </span>
                                        <textarea
                                            rows={limit === 350 ? 5 : 4}
                                            maxLength={limit}
                                            value={story[key]}
                                            onChange={(e) => update({ story: { ...story, [key]: e.target.value } })}
                                        />
                                    </label>
                                );
                            })}
                        </section>
                    )}
                    {tab === 'History' && (
                        <section>
                            <p className="cms-help">
                                Version {live} is live. Load a previous version to review it in the editor before
                                publishing.
                            </p>
                            {history.map((r) => (
                                <div className="cms-row" key={r.id}>
                                    <div>
                                        <strong>
                                            Version {r.version} ·{' '}
                                            {r.version === live ? 'Live' : r.published ? 'Published' : 'Draft'}
                                        </strong>
                                        <p>
                                            {r.editor} ·{' '}
                                            <time dateTime={r.date}>{r.date.replace('T', ' ').slice(0, 16)} UTC</time>
                                        </p>
                                    </div>
                                    {r.version === current.version ? (
                                        <strong>Current</strong>
                                    ) : (
                                        <button type="button" className="cms-outline" onClick={() => void restore(r)}>
                                            Load
                                        </button>
                                    )}
                                </div>
                            ))}
                        </section>
                    )}
                </fieldset>
            </div>
        </main>
    );
}
