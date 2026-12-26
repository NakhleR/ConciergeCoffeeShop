use laravel::db::{self, Transaction};

pub async fn migrate(_tx: &mut Transaction<'_>) -> laravel::Result<()> {
    let content = include_str!("../seeders/initial-site.json");
    db::query!("INSERT INTO site_revisions (version, published, editor, content, created_at, updated_at) VALUES (1, TRUE, 'Concierge', {content}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)").insert().await?;
    Ok(())
}
