use laravel::prelude::*;

use crate::http::handlers::{home, revisions, sessions};
use laravel::auth::{Authenticate, RedirectIfAuthenticated};

pub fn routes(route: &mut Router) {
    route.get("/", home::show);
    route.get("/menu", home::menu);
    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/admin/login", sessions::create);
        route.post("/admin/login", sessions::store);
    });
    route.middleware(Authenticate).group(|route| {
        route.get("/admin", revisions::index);
        route.get("/admin/revisions/{site_revision}", revisions::show);
        route.get("/admin/preview/{site_revision}", home::preview);
        route.get("/admin/preview/{site_revision}/menu", home::preview_menu);
        route.post("/admin/revisions", revisions::store);
        route.post("/admin/logout", sessions::destroy);
    });

    route.fallback(async || laravel::abort(404));
}
