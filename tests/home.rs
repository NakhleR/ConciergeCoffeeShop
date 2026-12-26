use laravel::testing::prelude::*;

#[laravel::test]
async fn guests_can_view_the_coffee_shop(app: Application) {
    app.get("/").await.assert_ok().assert_inertia().component("Home");
}

#[laravel::test]
async fn guests_can_open_the_menu_directly(app: Application) {
    app.get("/menu").await.assert_ok().assert_inertia().component("Menu");
}
