use std::fmt::Write;

use chrono::Days;

use super::*;

pub(crate) fn calendar(year: i32, length: u64) -> String {
    let start = NaiveDate::from_ymd_opt(year, 1, 1).unwrap();
    let mut rows = String::new();
    let mut tooltips = String::new();
    for weekday in 0..7 {
        rows.push_str("<tr><td class=\"weekday\"></td>");
        for offset in (0..length).filter(|offset| {
            (start.weekday().num_days_from_sunday() as u64 + offset) % 7 == weekday
        }) {
            let date = start.checked_add_days(Days::new(offset)).unwrap();
            let (level, prefix) = match offset {
                1 => (1, "1 contribution"),
                2 => (4, "1,234 contributions"),
                _ => (0, "No contributions"),
            };
            let ordinal = ["st", "nd", "rd", "th"];
            let day = date.day();
            let suffix = if (11..=13).contains(&day) {
                "th"
            } else {
                ordinal[((day + 9) % 10).min(3) as usize]
            };
            write!(rows, r#"<td tabindex="-1" aria-describedby="tip-{offset}" data-date="{date}" id="sample-{offset}" data-level="{level}" role="gridcell" class="ContributionCalendar-day"></td>"#).unwrap();
            writeln!(tooltips, "<tool-tip id=\"tip-{offset}\" for=\"sample-{offset}\" popover=\"manual\">{prefix} on {} {day}{suffix}.</tool-tip>", date.format("%B")).unwrap();
        }
        rows.push_str("</tr>\n");
    }
    include_str!("../tests/fixtures/calendar.html")
        .replace("<!--rows-->", &rows)
        .replace("<!--tooltips-->", &tooltips)
}

#[test]
fn sorts_weekday_rows_for_ordinary_and_leap_years() {
    for (year, length) in [(2023, 365), (2024, 366)] {
        let result = days(&calendar(year, length)).unwrap();
        assert_eq!(result.len() as u64, length);
        assert_eq!(
            result.first().unwrap().date,
            NaiveDate::from_ymd_opt(year, 1, 1).unwrap()
        );
        assert_eq!(
            result.last().unwrap().date,
            NaiveDate::from_ymd_opt(year, 12, 31).unwrap()
        );
        assert_eq!(result[0].count, 0);
        assert_eq!((result[1].count, result[1].level), (1, 1));
        assert_eq!((result[2].count, result[2].level), (1234, 4));
    }
}

#[test]
fn accepts_a_completely_inactive_year() {
    let html = calendar(2023, 365)
        .replace("1 contribution on", "No contributions on")
        .replace("1,234 contributions on", "No contributions on")
        .replace("data-level=\"1\"", "data-level=\"0\"")
        .replace("data-level=\"4\"", "data-level=\"0\"");
    assert!(
        days(&html)
            .unwrap()
            .iter()
            .all(|day| day.count == 0 && day.level == 0)
    );
}

#[test]
fn rejects_drift_and_bad_links_without_echoing_markup() {
    let html = calendar(2023, 365);
    for (from, to, reason) in [
        ("data-date=\"2023-01-03\"", "", "invalid contribution date"),
        (
            "data-date=\"2023-01-03\"",
            "data-date=\"2023-02-29\"",
            "invalid contribution date",
        ),
        (
            "data-date=\"2023-01-03\"",
            "data-date=\"2023-1-03\"",
            "invalid contribution date",
        ),
        (
            "data-level=\"4\"",
            "data-level=\"5\"",
            "invalid contribution level",
        ),
        ("id=\"sample-2\"", "", "missing contribution cell ID"),
        (
            "id=\"sample-2\"",
            "id=\"sample-1\"",
            "duplicate contribution cell ID",
        ),
        (
            "for=\"sample-2\"",
            "for=\"sample-1\"",
            "duplicate tooltip target",
        ),
        (
            "for=\"sample-2\"",
            "for=\"wrong-target\"",
            "missing tooltip",
        ),
        ("for=\"sample-2\"", "", "missing tooltip target"),
        (
            "on January 3rd.",
            "on January 2nd.",
            "invalid English contribution tooltip",
        ),
        (
            "1,234 contributions",
            "-1,234 contributions",
            "invalid English contribution tooltip",
        ),
        (
            "1,234 contributions",
            "sentinel input",
            "invalid English contribution tooltip",
        ),
        (
            "1,234 contributions",
            "No contributions",
            "contribution level does not match count",
        ),
        (
            "</div>",
            "<tool-tip for=\"orphan\">unused</tool-tip></div>",
            "unmatched contribution tooltip",
        ),
    ] {
        let error = days(&html.replace(from, to)).unwrap_err().to_string();
        assert!(error.contains(reason), "expected {reason:?}, got {error:?}");
        assert!(!error.contains("sentinel input"));
    }
}

#[test]
fn rejects_duplicate_dates_gaps_and_wrong_lengths() {
    let html = calendar(2023, 365);
    let duplicate = html
        .replace("data-date=\"2023-01-02\"", "data-date=\"2023-01-03\"")
        .replace("on January 2nd.", "on January 3rd.");
    assert_eq!(
        days(&duplicate).unwrap_err().to_string(),
        "duplicate contribution date"
    );

    let gap = html
        .replace("data-date=\"2023-12-31\"", "data-date=\"2024-01-01\"")
        .replace("on December 31st.", "on January 1st.");
    assert_eq!(
        days(&gap).unwrap_err().to_string(),
        "contribution dates are not consecutive"
    );

    for length in [364, 367] {
        assert!(
            days(&calendar(2023, length))
                .unwrap_err()
                .to_string()
                .contains("complete year")
        );
    }
}

#[test]
fn enforces_javascript_safe_daily_and_total_counts() {
    for input in [
        "",
        "00",
        "01",
        "1,00",
        "1,00a",
        "1000,000",
        "1,",
        "9,007,199,254,740,992",
        "18446744073709551616",
        "18,446,744,073,709,551,616",
    ] {
        assert_eq!(parse_number(input), None, "accepted {input:?}");
    }
    assert_eq!(
        parse_number("9,007,199,254,740,991"),
        Some(MAX_SAFE_INTEGER)
    );
    assert_eq!(parse_number("1234"), Some(1234));
    let html =
        calendar(2023, 365).replace("1,234 contributions", "9,007,199,254,740,991 contributions");
    assert!(
        days(&html)
            .unwrap_err()
            .to_string()
            .contains("total exceeds JavaScript safe integer")
    );
}
