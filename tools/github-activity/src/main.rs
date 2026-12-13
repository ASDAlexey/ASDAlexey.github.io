mod fetch;
mod parse;
mod snapshot;

use std::{env, ffi::OsString, future::Future, path::Path, process::ExitCode};

use anyhow::{Context, Result, bail};
use chrono::Utc;

fn main() -> ExitCode {
    match run(env::args_os().skip(1)) {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("github-activity: {error:#}");
            ExitCode::FAILURE
        }
    }
}

fn run(mut args: impl Iterator<Item = OsString>) -> Result<()> {
    let (Some(output), None) = (args.next(), args.next()) else {
        bail!("Usage: github-activity <output-path>");
    };
    tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
        .context("could not start HTTP runtime")?
        .block_on(generate(Path::new(&output), fetch::html()))
}

async fn generate(path: &Path, source: impl Future<Output = Result<String>>) -> Result<()> {
    let html = source.await?;
    let fetched_at = Utc::now();
    let days = parse::days(&html)?;
    parse::ensure_recent(&days, fetched_at.date_naive())?;
    snapshot::write(path, fetched_at, days)
}

#[cfg(test)]
mod tests {
    use std::{fs, future::ready};

    use super::*;

    #[test]
    fn rejected_response_leaves_fallback_untouched_and_never_prints_input() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("github-activity.json");
        let fallback = br#"{"status":"unavailable"}"#;
        fs::write(&path, fallback).unwrap();
        let runtime = tokio::runtime::Builder::new_current_thread()
            .build()
            .unwrap();
        let input = "raw input marker";

        let error = runtime
            .block_on(generate(&path, ready(Ok(format!("<h1>{input}</h1>")))))
            .unwrap_err();
        assert!(error.to_string().contains("complete year"));
        assert!(!format!("{error:#}").contains(input));
        assert_eq!(fs::read(&path).unwrap(), fallback);
        assert_eq!(fs::read_dir(directory.path()).unwrap().count(), 1);
    }
}
