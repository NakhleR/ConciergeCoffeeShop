import { useEffect, useRef } from 'react';

import type { Shop } from './content';
interface ShopDialogProps {
    shop: Shop;
    onClose: () => void;
}

export function PhoneLink({ shop }: { shop: Shop }) {
    return <a href={'tel:' + shop.phone.replaceAll(' ', '')}>{shop.phone}</a>;
}

export function InstagramLink({ shop }: { shop: Shop }) {
    return (
        <a
            href={'https://www.instagram.com/' + encodeURIComponent(shop.instagram) + '/'}
            target="_blank"
            rel="noreferrer"
        >
            @{shop.instagram} ↗
        </a>
    );
}

export default function ShopDialog({ shop, onClose }: ShopDialogProps) {
    const dialog = useRef<HTMLDialogElement>(null);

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
                <h2 id="panel-title">Come by for a cup</h2>
                <address>
                    <p>
                        Concierge Coffee Shop
                        <br />
                        {shop.location}
                    </p>
                    <a
                        href={
                            'https://www.google.com/maps/search/?api=1&query=' +
                            encodeURIComponent('Concierge Coffee ' + shop.location)
                        }
                        target="_blank"
                        rel="noreferrer"
                    >
                        Directions ↗
                    </a>
                    <PhoneLink shop={shop} />
                    <InstagramLink shop={shop} />
                    <img src="/assets/images/mascot_mobile.svg" alt="" width="128" height="171" />
                </address>
            </div>
        </dialog>
    );
}
