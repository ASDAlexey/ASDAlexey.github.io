use std::collections::{BTreeMap, HashMap};

use anyhow::{Context, Result, bail, ensure};
use chrono::{Datelike, NaiveDate};
use scraper::{Html, Selector};
use serde::Serialize;

const MAX_SAFE_INTEGER: u64 = (1 << 53) - 1;

#[derive(Debug, Serialize)]
pub(super) struct Day {
    date: NaiveDate,
    count: u64,
    level: u8,
}

pub(super) fn days(html: &str) -> Result<Vec<Day>> {
    let document = Html::parse_document(html);
    let cells = Selector::parse("td[data-date], td[data-level]").expect("valid cell selector");
    let tips = Selector::parse("tool-tip").expect("valid tooltip selector");
    ensure!(
        (365..=366).contains(&document.select(&cells).count()),
        "expected a complete year of contribution cells"
    );

    let mut tooltips = HashMap::new();
    for tip in document.select(&tips) {
        let target = tip
            .attr("for")
            .filter(|target| !target.is_empty())
            .context("missing tooltip target")?;
        ensure!(
            tooltips
                .insert(target, tip.text().collect::<String>())
                .is_none(),
            "duplicate tooltip target"
        );
    }

    let mut by_date = BTreeMap::new();
    let mut total = 0;
    for cell in document.select(&cells) {
        let date = parse_date(cell.attr("data-date")).context("invalid contribution date")?;
        let level = match cell.attr("data-level") {
            Some(value @ ("0" | "1" | "2" | "3" | "4")) => value.as_bytes()[0] - b'0',
            _ => bail!("invalid contribution level"),
        };
        let id = cell.attr("id").context("missing contribution cell ID")?;
        let text = tooltips
            .remove(id)
            .context("missing tooltip or duplicate contribution cell ID")?;
        let count = parse_tooltip(&text, date).context("invalid English contribution tooltip")?;
        ensure!(
            (count == 0) == (level == 0),
            "contribution level does not match count"
        );
        total += count;
        ensure!(
            total <= MAX_SAFE_INTEGER,
            "contribution total exceeds JavaScript safe integer limit"
        );
        ensure!(
            by_date.insert(date, Day { date, count, level }).is_none(),
            "duplicate contribution date"
        );
    }
    ensure!(tooltips.is_empty(), "unmatched contribution tooltip");

    // GitHub renders weekday rows; chronological order runs down the columns.
    let days: Vec<_> = by_date.into_values().collect();
    ensure!(
        days.windows(2)
            .all(|pair| pair[0].date.succ_opt() == Some(pair[1].date)),
        "contribution dates are not consecutive"
    );
    Ok(days)
}

pub(super) fn ensure_recent(days: &[Day], today: NaiveDate) -> Result<()> {
    let last = days.last().context("missing final contribution date")?;
    let age = (today - last.date).num_days();
    ensure!(
        (-1..=2).contains(&age),
        "contribution calendar is not current"
    );
    Ok(())
}

#[cfg(test)]
mod freshness_tests {
    use super::*;

    #[test]
    fn rejects_stale_or_missing_dates_but_allows_server_timezone_offsets() {
        let today = NaiveDate::from_ymd_opt(2025, 1, 5).unwrap();
        let day = |offset| Day {
            date: today + chrono::Duration::days(offset),
            count: 0,
            level: 0,
        };
        assert!(ensure_recent(&[day(1)], today).is_ok());
        assert!(ensure_recent(&[day(-2)], today).is_ok());
        assert!(ensure_recent(&[day(-3)], today).is_err());
        assert!(ensure_recent(&[day(2)], today).is_err());
        assert!(ensure_recent(&[], today).is_err());
    }
}

fn parse_date(value: Option<&str>) -> Option<NaiveDate> {
    let value = value?;
    let date = NaiveDate::parse_from_str(value, "%Y-%m-%d").ok()?;
    (value.len() == 10 && date.year() > 0 && date.format("%Y-%m-%d").to_string() == value)
        .then_some(date)
}

fn parse_tooltip(text: &str, date: NaiveDate) -> Option<u64> {
    let (prefix, day_label) = text.trim().split_once(" on ")?;
    let day = date.day();
    let ordinal = match (day % 100, day % 10) {
        (11..=13, _) => "th",
        (_, 1) => "st",
        (_, 2) => "nd",
        (_, 3) => "rd",
        _ => "th",
    };
    if day_label != format!("{} {day}{ordinal}.", date.format("%B")) {
        return None;
    }
    match prefix {
        "No contributions" => Some(0),
        "1 contribution" => Some(1),
        prefix => parse_number(prefix.strip_suffix(" contributions")?).filter(|&count| count != 1),
    }
}

fn parse_number(value: &str) -> Option<u64> {
    let mut groups = value.split(',');
    let first = groups.next()?;
    if first.is_empty()
        || (first.starts_with('0') && value != "0")
        || !first.bytes().all(|byte| byte.is_ascii_digit())
    {
        return None;
    }
    let mut number = first.parse::<u64>().ok()?;
    for group in groups {
        if first.len() > 3 || group.len() != 3 || !group.bytes().all(|byte| byte.is_ascii_digit()) {
            return None;
        }
        number = number.checked_mul(1000)?.checked_add(group.parse().ok()?)?;
    }
    (number <= MAX_SAFE_INTEGER).then_some(number)
}

#[cfg(test)]
#[path = "parse_tests.rs"]
pub(super) mod tests;
