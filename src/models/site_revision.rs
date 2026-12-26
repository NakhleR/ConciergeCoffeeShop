use super::User;
use laravel::auth::policy;
use laravel::db;
use laravel::model::model;
use laravel::time::Timestamp;
use serde::Serialize;

#[model]
pub struct SiteRevision {
    pub id: u64,
    pub version: i32,
    pub published: bool,
    pub editor: String,
    pub content: SiteContent,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl SiteRevision {
    pub async fn live() -> laravel::Result<SiteContent> {
        let revision = Self::query()
            .filter(Self::published.eq(true))
            .order_by(Self::version.desc())
            .first_or_fail()
            .await?;
        Ok(revision.content)
    }
}

pub struct SitePolicy;
#[policy]
impl SitePolicy {
    pub fn edit(user: &User) -> bool {
        user.is_admin
    }
}

#[laravel::input]
#[derive(Debug, Clone, PartialEq, Serialize, db::Json)]
pub struct SiteContent {
    #[validate(required, max_items(30))]
    pub menu: Vec<Category>,
    pub shop: Shop,
    pub story: Story,
}

#[laravel::input]
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Category {
    #[validate(required, max_length(42))]
    pub title: String,
    #[validate(one_of(["Hot Coffee","Cold Drinks","Filtered Coffee","Tea Selection","Refreshments","Retail Coffee (250 g)","Add-ons","Dessert","Alcohol"]))]
    pub icon: String,
    pub visible: bool,
    #[validate(max_items(100))]
    pub items: Vec<MenuItem>,
}

#[laravel::input]
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct MenuItem {
    #[validate(required, max_length(80))]
    pub name: String,
    #[validate(required, max_length(200))]
    pub description: String,
    #[validate(min_value(1), max_value(999999999))]
    pub price: u32,
    pub visible: bool,
}

#[laravel::input]
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Shop {
    #[validate(required, max_length(60))]
    pub location: String,
    #[validate(required, regex(r"\A\+?[0-9][0-9 ]{5,22}[0-9]\z"))]
    pub phone: String,
    #[validate(required, regex(r"\A[A-Za-z0-9_][A-Za-z0-9_.]{0,29}\z"))]
    pub instagram: String,
}

#[laravel::input]
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Story {
    #[validate(required, max_length(180))]
    pub intro: String,
    #[validate(required, max_length(180))]
    pub grind: String,
    #[validate(required, max_length(180))]
    pub crema: String,
    #[validate(required, max_length(180))]
    pub light: String,
    #[validate(required, max_length(180))]
    pub medium: String,
    #[validate(required, max_length(180))]
    pub dark: String,
    #[validate(required, max_length(350))]
    pub espresso: String,
    #[validate(required, max_length(350))]
    pub filter: String,
    #[validate(required, max_length(350))]
    pub press: String,
    #[validate(required, max_length(350))]
    pub cold_brew: String,
}
