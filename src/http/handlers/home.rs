use crate::models::{SiteContent, SitePolicy, SiteRevision, User};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

pub async fn show() -> laravel::Result<Page> {
    Ok(render_home(SiteRevision::live().await?, None))
}

pub async fn menu() -> laravel::Result<Page> {
    Ok(render_menu(SiteRevision::live().await?, None))
}

pub async fn preview(user: Authenticated<User>, revision: SiteRevision) -> laravel::Result<Page> {
    user.authorize(SitePolicy::edit, ()).await?;
    Ok(render_home(revision.content, Some(revision.id)).encrypt_history(true))
}

pub async fn preview_menu(user: Authenticated<User>, revision: SiteRevision) -> laravel::Result<Page> {
    user.authorize(SitePolicy::edit, ()).await?;
    Ok(render_menu(revision.content, Some(revision.id)).encrypt_history(true))
}

fn render_home(content: SiteContent, preview: Option<u64>) -> Page {
    inertia::render("Home", props! {shop=>content.shop,storyCopy=>content.story,preview})
}

fn render_menu(mut content: SiteContent, preview: Option<u64>) -> Page {
    for category in &mut content.menu {
        category.items.retain(|item| item.visible);
    }
    content
        .menu
        .retain(|category| category.visible && !category.items.is_empty());
    inertia::render(
        "Menu",
        props! {menu=>content.menu, location=>content.shop.location,preview},
    )
}
