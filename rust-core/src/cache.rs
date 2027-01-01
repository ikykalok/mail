#[derive(Debug, Clone, PartialEq, Eq, uniffi::Record)]
pub struct CountdownBreakdown {
    pub days: u32,
    pub hours: u32,
    pub minutes: u32,
    pub seconds: u32,
    pub expired: bool,
}

pub fn compute_countdown(expires_at_epoch: i64, now_epoch: i64) -> CountdownBreakdown {
    let diff = expires_at_epoch - now_epoch;
    if diff <= 0 {
        return CountdownBreakdown {
            days: 0,
            hours: 0,
            minutes: 0,
            seconds: 0,
            expired: true,
        };
    }

    let total = diff as u64;
    let days = (total / 86_400) as u32;
    let hours = ((total % 86_400) / 3_600) as u32;
    let minutes = ((total % 3_600) / 60) as u32;
    let seconds = (total % 60) as u32;

    CountdownBreakdown {
        days,
        hours,
        minutes,
        seconds,
        expired: false,
    }
}

pub fn search_emails_score(
    query: &str,
    subject: &str,
    sender: &str,
    snippet: &str,
    otp_code: Option<&str>,
) -> u32 {
    let q = query.trim().to_lowercase();
    if q.is_empty() {
        return 100;
    }

    let mut score = 0u32;
    if let Some(otp) = otp_code {
        if otp.to_lowercase().contains(&q) {
            score += 120;
        }
    }
    if subject.to_lowercase().contains(&q) {
        score += 80;
    }
    if sender.to_lowercase().contains(&q) {
        score += 60;
    }
    if snippet.to_lowercase().contains(&q) {
        score += 30;
    }
    score
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn countdown_breaks_down_days_hours_minutes() {
        let c = compute_countdown(1_000_000 + 604_800 - 1, 1_000_000);
        assert_eq!(c.days, 6);
        assert_eq!(c.hours, 23);
        assert_eq!(c.minutes, 59);
        assert!(!c.expired);
    }

    #[test]
    fn search_prioritizes_otp_match() {
        let s = search_emails_score("4829", "Verify", "GitHub", "Use code", Some("482910"));
        assert!(s >= 120);
    }
}
