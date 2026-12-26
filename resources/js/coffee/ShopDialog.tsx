import { useEffect, useRef } from 'react';
import menu from './menu.json';

interface ShopDialogProps {
    panel: 'menu' | 'visit';
    onClose: () => void;
}

export function PhoneLink() {
    return <a href="tel:+96181309123">+961 81 309 123</a>;
}

export function InstagramLink() {
    return (
        <a href="https://www.instagram.com/concierge.coffee/" target="_blank" rel="noreferrer">
            @concierge.coffee ↗
        </a>
    );
}

export default function ShopDialog({ panel, onClose }: ShopDialogProps) {
    const dialog = useRef<HTMLDialogElement>(null);
    const isMenu = panel === 'menu';

    useEffect(() => {
        const element = dialog.current!;
        const trigger = document.activeElement;
        element.showModal();
        return () => {
            element.close();
            if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true });
        };
    }, []);

    return (
        <dialog
            ref={dialog}
            className="shop-dialog"
            aria-labelledby="panel-title"
            onCancel={onClose}
            onClick={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <div className="dialog-paper">
                <header>
                    <img src="/assets/icons/concierge.svg" width="140" height="27" alt="Concierge" />
                    <button type="button" onClick={onClose} aria-label="Close">
                        <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2">
                            <path d="m5 5 14 14m0-14L5 19" />
                        </svg>
                    </button>
                </header>
                <h2 id="panel-title">{isMenu ? 'Menu' : 'Come by for a cup'}</h2>
                {isMenu ? (
                    <>
                        <p>All prices in Lebanese pounds (LBP)</p>
                        {menu.map(({ title, items }, index) => (
                            <details
                                key={title}
                                name="category"
                                open={index === 0}
                                onToggle={(event) => {
                                    const section = event.currentTarget;
                                    if (section.open && section.getBoundingClientRect().top < 82)
                                        section.scrollIntoView({ block: 'start' });
                                }}
                            >
                                <summary>{title}</summary>
                                <ul>
                                    {items.map((item) => (
                                        <li key={item.name}>
                                            <strong>{item.name}</strong>
                                            <span>{item.price}</span>
                                            <p>{item.description}</p>
                                        </li>
                                    ))}
                                </ul>
                            </details>
                        ))}
                    </>
                ) : (
                    <address>
                        <p>
                            Concierge Coffee Shop
                            <br />
                            Badaro, Beirut, Lebanon
                        </p>
                        <a
                            href="https://www.google.com/maps/search/?api=1&query=Concierge+Coffee+Badaro+Beirut"
                            target="_blank"
                            rel="noreferrer"
                        >
                            Directions ↗
                        </a>
                        <PhoneLink />
                        <InstagramLink />
                        <img src="/assets/images/mascot_mobile.svg" alt="" width="128" height="171" />
                    </address>
                )}
            </div>
        </dialog>
    );
}
