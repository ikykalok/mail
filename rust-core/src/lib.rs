pub mod cache;
pub mod crypto;
pub mod otp;
pub mod sanitizer;

uniffi::setup_scaffolding!();

pub use cache::CountdownBreakdown;
pub use otp::OtpExtractionResult;
pub use sanitizer::SanitizedEmailHtml;

#[uniffi::export]
pub fn extract_otp_from_email(
    subject: String,
    text_body: String,
    html_body: Option<String>,
) -> OtpExtractionResult {
    otp::extract_otp(&subject, &text_body, html_body.as_deref())
}

#[uniffi::export]
pub fn sanitize_html(html: String, allow_external_images: bool) -> SanitizedEmailHtml {
    sanitizer::sanitize_email_html(&html, allow_external_images)
}

#[uniffi::export]
pub fn compute_countdown(expires_at_epoch: i64, now_epoch: i64) -> CountdownBreakdown {
    cache::compute_countdown(expires_at_epoch, now_epoch)
}

#[uniffi::export]
pub fn hash_cache_key(input: String) -> String {
    crypto::hash_cache_key(&input)
}

#[uniffi::export]
pub fn score_email_match(
    query: String,
    subject: String,
    sender: String,
    snippet: String,
    otp_code: Option<String>,
) -> u32 {
    cache::search_emails_score(&query, &subject, &sender, &snippet, otp_code.as_deref())
}
