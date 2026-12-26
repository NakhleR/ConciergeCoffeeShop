use app::models::{SiteRevision, User};
use laravel::model::create;
use laravel::testing::prelude::*;
use serde_json::json;

#[laravel::test]
async fn only_an_administrator_can_sign_in(app: Application) {
    let editor = create!(User::factory(){is_admin:true}).await.unwrap();
    let member = User::factory().create().await.unwrap();
    app.post("/admin/login")
        .form([("email", member.email.as_str()), ("password", "password")])
        .await
        .assert_guest();
    app.post("/admin/login")
        .form([("email", editor.email.as_str()), ("password", "password")])
        .await
        .assert_redirect_to("/admin")
        .assert_authenticated_as(&editor);
    app.post("/admin/logout")
        .acting_as(&editor)
        .await
        .assert_redirect_to("/admin/login")
        .assert_guest();
}

#[laravel::test]
async fn only_admins_can_read_or_change_drafts(app: Application) {
    app.get("/admin").await.assert_redirect_to("/admin/login");
    app.get("/admin/revisions/1").await.assert_redirect_to("/admin/login");
    app.get("/admin/preview/1/menu")
        .await
        .assert_redirect_to("/admin/login");
    let member = User::factory().create().await.unwrap();
    app.get("/admin").acting_as(&member).await.assert_forbidden();
    app.get("/admin/preview/1").acting_as(&member).await.assert_forbidden();
    app.get("/admin/revisions/1")
        .acting_as(&member)
        .await
        .assert_forbidden();
    let content = SiteRevision::live().await.unwrap();
    app.post("/admin/revisions")
        .acting_as(&member)
        .json(json!({"version":1,"published":true,"content":content}))
        .await
        .assert_forbidden();
}

#[laravel::test]
async fn draft_publish_and_stale_edits(app: Application) {
    let editor = create!(User::factory(){is_admin:true}).await.unwrap();
    app.get("/admin")
        .acting_as(&editor)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Admin")
        .equals("live", 1);
    let mut content = SiteRevision::live().await.unwrap();
    assert_eq!(content.menu.iter().map(|c| c.items.len()).sum::<usize>(), 73);
    content.menu[0].items[0].price = 420001;
    content.menu[0].items[1].visible = false;
    content.menu[1].visible = false;
    content.story.grind = "Test note".into();
    content.shop.location = "Test location".into();
    app.post("/admin/revisions")
        .acting_as(&editor)
        .json(json!({"version":1,"published":false,"content":content}))
        .await
        .assert_redirect_to("/admin");
    app.get("/menu")
        .await
        .assert_ok()
        .assert_inertia()
        .equals("menu.0.items.0.price", 225000);
    app.get("/admin")
        .acting_as(&editor)
        .await
        .assert_ok()
        .assert_inertia()
        .equals("current.version", 2)
        .equals("live", 1);
    let draft = SiteRevision::query()
        .filter(SiteRevision::version.eq(2))
        .first_or_fail()
        .await
        .unwrap();
    app.get(format!("/admin/preview/{}/menu", draft.id))
        .acting_as(&editor)
        .await
        .assert_ok()
        .assert_inertia()
        .equals("menu.0.items.0.price", 420001)
        .has_count("menu", 8);
    app.get("/admin/revisions/1")
        .acting_as(&editor)
        .await
        .assert_ok()
        .assert_json_path("content.menu.0.items.0.price", 225000);
    app.post("/admin/revisions")
        .acting_as(&editor)
        .json(json!({"version":2,"published":true,"content":content}))
        .await
        .assert_redirect_to("/admin");
    app.get("/menu")
        .await
        .assert_ok()
        .assert_inertia()
        .equals("menu.0.items.0.price", 420001)
        .has_count("menu.0.items", 13)
        .has_count("menu", 8);
    app.get("/")
        .await
        .assert_ok()
        .assert_inertia()
        .equals("storyCopy.grind", "Test note")
        .equals("shop.location", "Test location");
    app.post("/admin/revisions")
        .acting_as(&editor)
        .json(json!({"version":2,"published":true,"content":content}))
        .await
        .assert_invalid(&["version"]);
}

#[laravel::test]
async fn invalid_content_cannot_publish(app: Application) {
    let editor = create!(User::factory(){is_admin:true}).await.unwrap();
    let mut content = SiteRevision::live().await.unwrap();
    content.menu[0].items[0].price = 0;
    content.shop.instagram = "https://example.org".into();
    app.post("/admin/revisions")
        .acting_as(&editor)
        .json(json!({"version":1,"published":true,"content":content}))
        .await
        .assert_invalid(&["content.menu.0.items.0.price", "content.shop.instagram"]);
    assert_eq!(SiteRevision::live().await.unwrap().menu[0].items[0].price, 225000);
}

#[laravel::test]
async fn menu_must_have_distinct_categories_and_something_to_show(app: Application) {
    let editor = create!(User::factory(){is_admin:true}).await.unwrap();
    let mut content = SiteRevision::live().await.unwrap();
    content.menu.truncate(1);
    content.menu[0].visible = false;
    app.post("/admin/revisions")
        .acting_as(&editor)
        .json(json!({"version":1,"published":true,"content":content}))
        .await
        .assert_invalid(&["content.menu"]);
    content.menu.push(content.menu[0].clone());
    app.post("/admin/revisions")
        .acting_as(&editor)
        .json(json!({"version":1,"published":false,"content":content}))
        .await
        .assert_invalid(&["content.menu.1.title"]);
    content.menu.clear();
    app.post("/admin/revisions")
        .acting_as(&editor)
        .json(json!({"version":1,"published":false,"content":content}))
        .await
        .assert_invalid(&["content.menu"]);
}
