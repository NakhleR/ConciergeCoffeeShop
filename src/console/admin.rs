use crate::models::User;
use laravel::console::{Console, command};
use laravel::model::create;
use laravel::validation::Validate;

#[derive(Validate)]
struct AdminEmail {
    #[validate(required, email, max_length(254), unique(User::email))]
    email: String,
}

/// Create a new administrator. Existing accounts cannot be promoted through this command.
#[command("cms:admin")]
pub async fn admin(console: &mut Console) -> laravel::Result<u8> {
    let email = match std::env::var("CMS_ADMIN_EMAIL") {
        Ok(email) => email,
        Err(_) => console.ask("Administrator email").required(true).await?,
    };
    let account = AdminEmail {
        email: email.trim().to_lowercase(),
    };
    account.validate().await?;
    let password = match std::env::var("CMS_ADMIN_PASSWORD") {
        Ok(password) => password,
        Err(_) => console.password("Password (12 to 72 bytes)").required(true).await?,
    };
    if !(12..=72).contains(&password.len()) {
        console.error("Enter a password between 12 and 72 bytes.");
        return Ok(1);
    }
    create!(User {
        name: "Concierge",
        email: &account.email,
        password: &password,
        is_admin: true
    })
    .await?;
    console.line("Admin created. Sign in at /admin.");
    Ok(0)
}
