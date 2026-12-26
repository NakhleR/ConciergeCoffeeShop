export type MenuItem = { name: string; description: string; price: number; visible: boolean };
export type Category = { title: string; icon: string; visible: boolean; items: MenuItem[] };
export type Shop = { location: string; phone: string; instagram: string };
export type Story = {
    intro: string;
    grind: string;
    crema: string;
    light: string;
    medium: string;
    dark: string;
    espresso: string;
    filter: string;
    press: string;
    cold_brew: string;
};
export type SiteContent = { menu: Category[]; shop: Shop; story: Story };
