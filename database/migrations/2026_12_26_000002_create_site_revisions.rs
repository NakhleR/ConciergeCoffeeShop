use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("site_revisions", |table| {
            table.id();
            table.integer("version").unique();
            table.boolean("published");
            table.string("editor");
            table.json("content");
            table.timestamps();
            table.index(["published", "version"]);
        })
        .await
}
