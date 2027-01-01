use ammonia::Builder;
use once_cell::sync::Lazy;
use regex::Regex;
use std::collections::HashSet;

#[derive(Debug, Clone, PartialEq, Eq, uniffi::Record)]
pub struct SanitizedEmailHtml {
    pub safe_html: String,
    pub trackers_blocked: u32,
    pub external_images_blocked: u32,
}

static RE_IMG_TAG: Lazy<Regex> = Lazy::new(|| Regex::new(r"(?is)<img\b[^>]*>").unwrap());
static RE_SRC_ATTR: Lazy<Regex> =
    Lazy::new(|| Regex::new(r#"(?i)\bsrc\s*=\s*["']([^"']+)["']"#).unwrap());
static RE_PIXEL_DIM: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r#"(?i)(?:\b(?:width|height)\s*=\s*["']?(?:0|1)(?:px)?["']?|style\s*=\s*["'][^"']*(?:width\s*:\s*(?:0|1)px|height\s*:\s*(?:0|1)px|display\s*:\s*none))"#).unwrap()
});
static RE_TRACKER_URL: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"(?i)(/open|/track|/pixel|/beacon|mailtrack|sendgrid\.net/wf/open|mailchimp|hubspot|mandrillapp|list-manage\.com/track|doubleclick|google-analytics)").unwrap()
});

pub fn sanitize_email_html(html: &str, allow_external_images: bool) -> SanitizedEmailHtml {
    let mut trackers_blocked: u32 = 0;
    let mut external_images_blocked: u32 = 0;

    let preprocessed = RE_IMG_TAG.replace_all(html, |caps: &regex::Captures| {
        let tag = caps.get(0).map(|m| m.as_str()).unwrap_or("");
        let src = RE_SRC_ATTR
            .captures(tag)
            .and_then(|c| c.get(1))
            .map(|m| m.as_str())
            .unwrap_or("");

        let is_tracker = RE_PIXEL_DIM.is_match(tag) || RE_TRACKER_URL.is_match(src);
        if is_tracker {
            trackers_blocked += 1;
            return String::new();
        }

        if !allow_external_images && (src.starts_with("http://") || src.starts_with("https://")) {
            external_images_blocked += 1;
            return r#"<span style="display:inline-block;padding:4px 8px;border:1.5px solid #111111;border-radius:8px;background:#FFF3B0;font-size:12px;">[External image blocked]</span>"#.to_string();
        }

        tag.to_string()
    });

    let mut clean_tags: HashSet<&str> = ammonia::Builder::default().clone_tags();
    for tag in ["table", "thead", "tbody", "tr", "td", "th", "span", "div", "p", "br", "hr", "img", "a", "strong", "b", "em", "i", "u", "ul", "ol", "li", "h1", "h2", "h3", "h4", "blockquote", "pre", "code"] {
        clean_tags.insert(tag);
    }

    let safe_html = Builder::default()
        .tags(clean_tags)
        .add_generic_attributes(["style", "class"])
        .add_tag_attributes("a", ["href", "target", "rel"])
        .add_tag_attributes("img", ["src", "alt", "width", "height"])
        .link_rel(Some("noopener noreferrer nofollow"))
        .clean(&preprocessed)
        .to_string();

    SanitizedEmailHtml {
        safe_html,
        trackers_blocked,
        external_images_blocked,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn strips_scripts_and_tracking_pixels() {
        let html = r#"<div>Hello<script>alert(1)</script><img src="https://track.example.com/open?id=1" width="1" height="1"/><img src="https://cdn.example.com/logo.png"/></div>"#;
        let out = sanitize_email_html(html, false);
        assert!(!out.safe_html.contains("<script"));
        assert_eq!(out.trackers_blocked, 1);
        assert_eq!(out.external_images_blocked, 1);
    }
}
