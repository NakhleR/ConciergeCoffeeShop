use laravel::testing::prelude::*;

#[laravel::test]
async fn guests_can_view_the_coffee_shop(app: Application) {
    app.get("/").await.assert_ok().assert_inertia().component("Home");
}
