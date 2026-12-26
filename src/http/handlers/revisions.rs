use crate::models::{SiteContent, SitePolicy, SiteRevision, User};
use laravel::inertia::{self, Page, props};
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::invalid;

#[laravel::auth::page(home)]
pub async fn index(user: Authenticated<User>) -> laravel::Result<Page> {
    user.authorize(SitePolicy::edit, ()).await?;
    let recent = SiteRevision::query()
        .order_by(SiteRevision::version.desc())
        .limit(10)
        .get()
        .await?;
    let live = SiteRevision::query()
        .filter(SiteRevision::published.eq(true))
        .order_by(SiteRevision::version.desc())
        .first_or_fail()
        .await?;
    let history = recent
        .iter()
        .chain(std::iter::once(&live).filter(|_| !recent.iter().any(|r| r.id == live.id)))
        .map(|r| {
            serde_json::json!({
                "id":r.id,"version":r.version,"published":r.published,"editor":r.editor,"date":r.created_at,
            })
        })
        .collect::<Vec<_>>();
    Ok(inertia::render(
        "Admin",
        props! { current=>&recent[0], editor=>&user.email, live=>live.version, history },
    )
    .encrypt_history(true))
}

pub async fn show(user: Authenticated<User>, revision: SiteRevision) -> laravel::Result<Json<SiteRevision>> {
    user.authorize(SitePolicy::edit, ()).await?;
    Ok(Json(revision))
}

#[laravel::input]
#[validate(authenticated)]
pub struct Change {
    #[validate(min_value(1))]
    version: i32,
    published: bool,
    content: SiteContent,
}

pub async fn store(user: Authenticated<User>, Valid(change): Valid<Change>) -> laravel::Result<Redirect> {
    user.authorize(SitePolicy::edit, ()).await?;
    let mut titles = std::collections::HashSet::new();
    for (i, section) in change.content.menu.iter().enumerate() {
        let title = section.title.to_lowercase();
        if title == "all" || !titles.insert(title) {
            invalid!(format!("content.menu.{i}.title") => "Use a unique category name other than All.");
        }
    }
    if change.published
        && !change
            .content
            .menu
            .iter()
            .any(|c| c.visible && c.items.iter().any(|item| item.visible))
    {
        invalid!("content.menu" => "Publish at least one visible item in a visible category.");
    }
    let latest = SiteRevision::query()
        .order_by(SiteRevision::version.desc())
        .first_or_fail()
        .await?;
    if change.version != latest.version {
        invalid!(version => "The site changed in another tab. Reload before editing further.");
    }
    // The unique version also guards two editors saving the same base revision concurrently.
    match create!(SiteRevision {
        version: latest.version + 1,
        editor: &user.email,
        published: change.published,
        content: change.content,
    })
    .await
    {
        Ok(_) => Ok(Redirect::to("/admin")),
        Err(error) if laravel::db::is_unique_violation(&error) => {
            invalid!(version => "Another editor saved first. Reload to see their changes.");
        }
        Err(error) => Err(error),
    }
}
