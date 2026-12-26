import { useEffect, useRef, useState } from 'react';
import type { Category, MenuItem } from './content';
import { illustrations } from './illustrations';

type Edit = { kind: 'item' | 'category'; index: number };
type Props = { menu: Category[]; onChange: (menu: Category[]) => void };

function place<T>(list: T[], from: number, to: number, value: T) {
    const next = list.slice();
    if (from >= 0) next.splice(from, 1);
    next.splice(to, 0, value);
    return next;
}

function MenuDialog({
    menu,
    selected,
    edit,
    onClose,
    onApply,
}: {
    menu: Category[];
    selected: number;
    edit: Edit;
    onClose: () => void;
    onApply: (next: Category[], index: number) => void;
}) {
    const dialog = useRef<HTMLDialogElement>(null);
    const isItem = edit.kind === 'item';
    const adding = edit.index === -1;
    const group = menu[selected];
    const item = isItem ? group.items[edit.index] : undefined;
    const existing = adding ? undefined : (item ?? group);
    const [icon, setIcon] = useState(adding ? 'Hot Coffee' : group.icon);
    const [error, setError] = useState('');
    const list = isItem ? group.items : menu;
    const name = item?.name ?? (adding ? '' : group.title);
    const title = (adding ? 'Add ' : 'Edit ') + edit.kind;

    useEffect(() => {
        const element = dialog.current!;
        element.showModal();
        return () => element.close();
    }, []);

    function remove() {
        const subject = isItem ? name : group.title + ' and all ' + group.items.length + ' items in it';
        if (!window.confirm('Remove ' + subject + '?')) return;
        if (isItem) {
            const items = group.items.filter((_, i) => i !== edit.index);
            onApply(menu.with(selected, { ...group, items }), selected);
        } else {
            onApply(
                menu.filter((_, i) => i !== selected),
                Math.max(0, selected - 1),
            );
        }
    }

    function apply(form: HTMLFormElement) {
        const data = new FormData(form);
        const title = (data.get('name') as string).trim();
        const position = Number(data.get('position'));
        const visible = data.has('visible');
        if (!title) return setError('Enter a name.');
        if (isItem) {
            const description = (data.get('description') as string).trim();
            if (!description) return setError('Enter a description.');
            const entry: MenuItem = { name: title, description, price: Number(data.get('price')), visible };
            const items = place(group.items, edit.index, position, entry);
            onApply(menu.with(selected, { ...group, items }), selected);
        } else {
            const key = title.toLowerCase();
            if (key === 'all' || menu.some((g, i) => i !== edit.index && g.title.toLowerCase() === key)) {
                return setError('Choose a unique category name other than All.');
            }
            const category = { title, visible, icon, items: adding ? [] : group.items };
            onApply(place(menu, edit.index, position, category), position);
        }
    }

    return (
        <dialog className="cms-modal" ref={dialog} onCancel={onClose} aria-labelledby="edit-title">
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    apply(e.currentTarget);
                }}
            >
                <h2 id="edit-title">{title}</h2>
                <label>
                    Name
                    <input required name="name" maxLength={isItem ? 80 : 42} defaultValue={name} />
                </label>
                {isItem ? (
                    <>
                        <label>
                            Description
                            <textarea
                                required
                                rows={3}
                                maxLength={200}
                                name="description"
                                defaultValue={item?.description}
                            />
                        </label>
                        <label>
                            Price in LBP
                            <input
                                required
                                name="price"
                                type="number"
                                inputMode="numeric"
                                min={1}
                                max={999999999}
                                step={1}
                                defaultValue={item?.price}
                            />
                        </label>
                    </>
                ) : (
                    <label>
                        Illustration
                        <span className="cms-icon-picker">
                            <svg
                                viewBox="0 0 44 44"
                                width="42"
                                height="42"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.3"
                                aria-hidden="true"
                            >
                                <path d={illustrations[icon]} />
                            </svg>
                            <select value={icon} onChange={(e) => setIcon(e.target.value)}>
                                {Object.keys(illustrations).map((label) => (
                                    <option key={label}>{label}</option>
                                ))}
                            </select>
                        </span>
                    </label>
                )}
                <label>
                    {isItem ? 'Position in ' + group.title : 'Position in the filters'}
                    <select name="position" defaultValue={adding ? list.length : edit.index}>
                        {Array.from({ length: list.length + Number(adding) }, (_, i) => (
                            <option key={i} value={i}>
                                {i + 1}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="cms-check">
                    <input type="checkbox" name="visible" defaultChecked={existing?.visible ?? true} />
                    Show on the menu
                </label>
                {error && <p role="alert">{error}</p>}
                <div className="cms-buttons">
                    {!adding && (
                        <button
                            type="button"
                            className="cms-danger"
                            disabled={!isItem && menu.length === 1}
                            onClick={remove}
                        >
                            Remove
                        </button>
                    )}
                    <button type="button" onClick={onClose}>
                        Cancel
                    </button>
                    <button type="submit" className="cms-solid">
                        {adding ? title : 'Apply'}
                    </button>
                </div>
            </form>
        </dialog>
    );
}

export default function MenuEditor({ menu, onChange }: Props) {
    const [selected, setSelected] = useState(0);
    const [edit, setEdit] = useState<Edit | null>(null);
    const group = menu[selected];
    return (
        <section>
            <div className="cms-categories">
                <label>
                    Category
                    <select value={selected} onChange={(e) => setSelected(Number(e.target.value))}>
                        {menu.map(({ title, items, visible }, i) => (
                            <option key={title} value={i}>
                                {title} ({items.length}){!visible ? ' · Hidden' : ''}
                            </option>
                        ))}
                    </select>
                </label>
                <button type="button" onClick={() => setEdit({ kind: 'category', index: selected })}>
                    Edit category
                </button>
                <button
                    type="button"
                    disabled={menu.length >= 30}
                    onClick={() => setEdit({ kind: 'category', index: -1 })}
                >
                    + Add category
                </button>
                <a href="/menu" rel="noreferrer" target="_blank">
                    Live menu ↗
                </a>
            </div>
            <div className="cms-heading">
                <svg
                    viewBox="0 0 44 44"
                    width="36"
                    height="36"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <path d={illustrations[group.icon]} />
                </svg>
                <h2>{group.title}</h2>
                <button
                    type="button"
                    className="cms-outline"
                    disabled={group.items.length >= 100}
                    onClick={() => setEdit({ kind: 'item', index: -1 })}
                >
                    + Add item
                </button>
            </div>
            {!group.visible && <p className="cms-help">This category is hidden. Edit the category to show it again.</p>}
            {!group.items.length && (
                <p className="cms-help">Add the first item. Empty categories stay off the public menu.</p>
            )}
            {group.items.map((item, index) => (
                <div className="cms-row" key={index}>
                    <div>
                        <strong>{item.name}</strong>
                        <p>{item.description}</p>
                    </div>
                    <span className="cms-price">{item.price.toLocaleString('en-US')} LBP</span>
                    <label className="cms-check">
                        <input
                            type="checkbox"
                            checked={item.visible}
                            aria-label={'Show ' + item.name}
                            onChange={(e) =>
                                onChange(
                                    menu.with(selected, {
                                        ...group,
                                        items: group.items.with(index, { ...item, visible: e.target.checked }),
                                    }),
                                )
                            }
                        />
                        {item.visible ? 'Visible' : 'Hidden'}
                    </label>
                    <button
                        className="cms-outline"
                        type="button"
                        aria-label={'Edit ' + item.name}
                        onClick={() => setEdit({ kind: 'item', index })}
                    >
                        Edit
                    </button>
                </div>
            ))}
            {edit && (
                <MenuDialog
                    menu={menu}
                    selected={selected}
                    edit={edit}
                    onClose={() => setEdit(null)}
                    onApply={(next, index) => {
                        onChange(next);
                        setSelected(index);
                        setEdit(null);
                    }}
                />
            )}
        </section>
    );
}
