use once_cell::sync::Lazy;
use regex::Regex;

#[derive(Debug, Clone, PartialEq, Eq, uniffi::Record)]
pub struct OtpExtractionResult {
    pub otp_code: Option<String>,
    pub verification_url: Option<String>,
}

static RE_HTML_STYLE_SCRIPT: Lazy<Regex> =
    Lazy::new(|| Regex::new(r"(?is)<(style|script)[^>]*>.*?</(style|script)>").unwrap());
static RE_HTML_TAGS: Lazy<Regex> = Lazy::new(|| Regex::new(r"<[^>]+>").unwrap());
static RE_WHITESPACE: Lazy<Regex> = Lazy::new(|| Regex::new(r"\s+").unwrap());

static RE_OTP_KEYWORDS: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"(?i)\b(otp|code|passcode|pin|verification|verify|confirm|2fa|mfa|security\s+code|login\s+code|auth|one[- ]time|token)\b").unwrap()
});

static RE_NEGATIVE_CONTEXT: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"(?i)\b(order|invoice|receipt|total|amount|price|usd|inr|rs\.?|year|copyright|zip|postal|phone|tel|street|apt|suite|tracking|ticket)\b").unwrap()
});

// Note: Rust `regex` crate does not support lookahead `(?=...)`, so we capture `[A-Z0-9]{4,8}|[0-9]{3}[-\s][0-9]{3}`
// and iterate all matches with `captures_iter`, filtering for at least one ASCII digit!
static RE_EXPLICIT_1: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"(?i)(?:verification\s+code|security\s+code|login\s+code|one[- ]time\s+(?:password|passcode|code)|passcode|otp(?:\s+code)?|pin(?:\s+code)?|2fa\s+code)\s*(?:is|:|=|-|\s)\s*\*{0,2}([0-9]{3}[-\s][0-9]{3}|[A-Z0-9]{4,8})\*{0,2}").unwrap()
});

static RE_EXPLICIT_2: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"(?i)\*{0,2}([0-9]{4,8})\*{0,2}\s+(?:is\s+your\s+(?:verification|security|login|otp|one[- ]time|confirmation)\s+code)").unwrap()
});

static RE_EXPLICIT_3: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"(?i)(?:use|enter|type)\s+(?:code\s+)?\*{0,2}([0-9]{4,8})\*{0,2}\s+(?:to\s+(?:verify|log\s*in|sign\s*in|confirm|continue))").unwrap()
});

static RE_DIGITS_4_8: Lazy<Regex> = Lazy::new(|| Regex::new(r"\b([0-9]{4,8})\b").unwrap());
static RE_YEAR: Lazy<Regex> = Lazy::new(|| Regex::new(r"^(19\d\d|20[0-3]\d)$").unwrap());
static RE_URL: Lazy<Regex> = Lazy::new(|| Regex::new(r#"https?://[^\s"'<>()]+"#).unwrap());
static RE_VERIFY_URL: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"(?i)(verify|confirm|activate|auth|login|magic|token|otp|validate|signin|sign-in)").unwrap()
});
static RE_SKIP_ASSET_URL: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"(?i)\.(png|jpg|jpeg|gif|svg|css|js|ico|woff2?)(\?|$)").unwrap()
});
static RE_SKIP_SOCIAL_URL: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"(?i)(unsubscribe|preferences|privacy|terms|facebook\.com|twitter\.com|instagram\.com)").unwrap()
});

fn strip_html(html: &str) -> String {
    let no_scripts = RE_HTML_STYLE_SCRIPT.replace_all(html, " ");
    let no_tags = RE_HTML_TAGS.replace_all(&no_scripts, " ");
    RE_WHITESPACE.replace_all(&no_tags, " ").trim().to_string()
}

fn is_likely_false_positive(code: &str, ctx: &str) -> bool {
    if RE_YEAR.is_match(code) && !RE_OTP_KEYWORDS.is_match(ctx) {
        return true;
    }
    if code.len() < 6 && code.chars().all(|c| c == '0') {
        return true;
    }
    if let Some(pos) = ctx.find(code) {
        let prefix = ctx[..pos].trim_end();
        if prefix.ends_with('$') || prefix.ends_with('€') || prefix.ends_with('£') || prefix.ends_with('₹') {
            return true;
        }
    }
    false
}

pub fn extract_otp(subject: &str, text_body: &str, html_body: Option<&str>) -> OtpExtractionResult {
    let mut parts = vec![subject.to_string(), text_body.to_string()];
    if let Some(html) = html_body {
        parts.push(strip_html(html));
    }
    let combined = parts.join("\n");

    let mut otp_code: Option<String> = None;

    for re in [&*RE_EXPLICIT_1, &*RE_EXPLICIT_2, &*RE_EXPLICIT_3] {
        for caps in re.captures_iter(&combined) {
            if let Some(m) = caps.get(1) {
                let cleaned: String = m.as_str().chars().filter(|c| !c.is_whitespace() && *c != '-').collect();
                if cleaned.len() >= 4 && cleaned.len() <= 8 && cleaned.chars().any(|c| c.is_ascii_digit()) {
                    otp_code = Some(cleaned);
                    break;
                }
            }
        }
        if otp_code.is_some() {
            break;
        }
    }

    if otp_code.is_none() && RE_OTP_KEYWORDS.is_match(subject) {
        if let Some(caps) = RE_DIGITS_4_8.captures(subject) {
            if let Some(m) = caps.get(1) {
                if !is_likely_falsePositive_helper(m.as_str(), subject) {
                    otp_code = Some(m.as_str().to_string());
                }
            }
        }
    }

    if otp_code.is_none() && RE_OTP_KEYWORDS.is_match(&combined) {
        let mut best_score = -1;
        for caps in RE_DIGITS_4_8.captures_iter(&combined) {
            if let Some(m) = caps.get(1) {
                let candidate = m.as_str();
                let start = m.start().saturating_sub(60);
                let end = (m.end() + 60).min(combined.len());
                let start_b = combined.floor_char_boundary_compat(start);
                let end_b = combined.ceil_char_boundary_compat(end);
                let ctx = &combined[start_b..end_b];

                if is_likely_false_positive(candidate, ctx) {
                    continue;
                }
                let mut score: i32 = 0;
                if RE_OTP_KEYWORDS.is_match(ctx) {
                    score += 5;
                }
                if candidate.len() == 6 {
                    score += 3;
                } else if matches!(candidate.len(), 4 | 5 | 8) {
                    score += 2;
                }
                if RE_NEGATIVE_CONTEXT.is_match(ctx) {
                    score -= 4;
                }
                if score > best_score && score >= 4 {
                    best_score = score;
                    otp_code = Some(candidate.to_string());
                }
            }
        }
    }

    let mut url_sources = Vec::new();
    if let Some(html) = html_body {
        url_sources.push(html);
    }
    url_sources.push(text_body);
    let url_source = url_sources.join("\n");

    let mut verification_url: Option<String> = None;
    for m in RE_URL.find_iter(&url_source) {
        let cleaned = m.as_str().trim_end_matches(|c| matches!(c, '.' | ',' | ';' | '!' | '?'));
        if RE_VERIFY_URL.is_match(cleaned)
            && !RE_SKIP_ASSET_URL.is_match(cleaned)
            && !RE_SKIP_SOCIAL_URL.is_match(cleaned)
        {
            verification_url = Some(cleaned.chars().take(1024).collect());
            break;
        }
    }

    OtpExtractionResult {
        otp_code,
        verification_url,
    }
}

#[allow(non_snake_case)]
fn is_likely_falsePositive_helper(code: &str, ctx: &str) -> bool {
    is_likely_false_positive(code, ctx)
}

trait StrBoundaryCompat {
    fn floor_char_boundary_compat(&self, index: usize) -> usize;
    fn ceil_char_boundary_compat(&self, index: usize) -> usize;
}

impl StrBoundaryCompat for str {
    fn floor_char_boundary_compat(&self, mut index: usize) -> usize {
        if index >= self.len() {
            return self.len();
        }
        while index > 0 && !self.is_char_boundary(index) {
            index -= 1;
        }
        index
    }

    fn ceil_char_boundary_compat(&self, mut index: usize) -> usize {
        if index >= self.len() {
            return self.len();
        }
        while index < self.len() && !self.is_char_boundary(index) {
            index += 1;
        }
        index
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_six_digit_otp_and_link() {
        let res = extract_otp(
            "Verify your My Mail account",
            "Copyright 2026. Total $99.00. Your verification code is 482910. Click https://itsalok.in/verify?token=xyz",
            None,
        );
        assert_eq!(res.otp_code.as_deref(), Some("482910"));
        assert_eq!(res.verification_url.as_deref(), Some("https://itsalok.in/verify?token=xyz"));
    }

    #[test]
    fn ignores_receipt_numbers_and_years() {
        let res = extract_otp(
            "Invoice 2026 Receipt",
            "Thank you for order 981234. Total amount ₹1299.",
            None,
        );
        assert_eq!(res.otp_code, None);
    }

    #[test]
    fn extracts_hyphenated_otp() {
        let res = extract_otp(
            "Login code",
            "Your login passcode is 123-456 and expires in 10 minutes.",
            None,
        );
        assert_eq!(res.otp_code.as_deref(), Some("123456"));
    }
}
