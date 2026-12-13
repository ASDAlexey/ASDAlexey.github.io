mod initial;

use std::{
    env,
    fmt::Write as _,
    fs::{self, OpenOptions},
    io::Write as _,
    path::Path,
    process::ExitCode,
};

use anyhow::{Context, Result, bail};

const BUILD_ROOT: &str = "dist/ngportfolio";
const KIB: u64 = 1024;
const MIB: u64 = 1024 * KIB;
const INITIAL_JS_LIMIT: u64 = 152 * KIB;
const LOCALE_BUNDLE_LIMIT: u64 = 1200 * KIB;

fn main() -> ExitCode {
    match run(Path::new(BUILD_ROOT)) {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("dist-budget: {error:#}");
            ExitCode::FAILURE
        }
    }
}

fn run(build: &Path) -> Result<()> {
    let root = build.join("browser");
    let stats = build.join("browser-stats.json");
    let stats = serde_json::from_slice(
        &fs::read(&stats).context("missing browser-stats.json; run bun run build:gh first")?,
    )
    .context("invalid browser-stats.json")?;
    let en = read_index(&root, "en")?;
    let ru = read_index(&root, "ru")?;

    let results = [
        Check("Deploy total", 64 * MIB / 10, dir_size(&root)?),
        Check(
            "Locale bundle (en)",
            LOCALE_BUNDLE_LIMIT,
            dir_size(&root.join("en"))?,
        ),
        Check(
            "Locale bundle (ru)",
            LOCALE_BUNDLE_LIMIT,
            dir_size(&root.join("ru"))?,
        ),
        Check(
            "Screenshots",
            36 * MIB / 10,
            dir_size(&root.join("my-projects"))?,
        ),
        Check(
            "index.html (worst locale)",
            176 * KIB,
            en.len().max(ru.len()) as u64,
        ),
        Check(
            "Initial JS gzip (en)",
            INITIAL_JS_LIMIT,
            initial::measure(&root, "en", &en, &stats)?,
        ),
        Check(
            "Initial JS gzip (ru)",
            INITIAL_JS_LIMIT,
            initial::measure(&root, "ru", &ru, &stats)?,
        ),
        Check(
            "og-image.png",
            56 * KIB,
            file_size(&root.join("og-image.png"))?,
        ),
        Check("Résumé PDFs", 330 * KIB, resume_size(&root)?),
    ];
    let mut table =
        String::from("| | Budget | Actual | Limit | Used |\n| --- | --- | ---: | ---: | ---: |\n");
    let mut exceeded = Vec::new();
    for Check(label, limit, actual) in results {
        let over = actual > limit;
        writeln!(
            table,
            "| {} | {label} | {} | {} | {}% |",
            if over { '✗' } else { '✓' },
            size(actual),
            size(limit),
            (actual * 100 + limit / 2) / limit
        )?;
        if over {
            exceeded.push(format!("{label} (+{})", size(actual - limit)));
        }
    }
    print!("{table}");
    if let Some(summary) = env::var_os("GITHUB_STEP_SUMMARY") {
        let mut file = OpenOptions::new().create(true).append(true).open(summary)?;
        writeln!(file, "### Weight budget\n\n{table}")?;
    }
    if !exceeded.is_empty() {
        bail!("over budget: {}", exceeded.join(", "));
    }
    Ok(())
}

struct Check(&'static str, u64, u64);

fn read_index(root: &Path, locale: &str) -> Result<String> {
    fs::read_to_string(root.join(locale).join("index.html"))
        .with_context(|| format!("could not read {locale}/index.html"))
}

fn dir_size(path: &Path) -> Result<u64> {
    if !path.exists() {
        return Ok(0);
    }
    let mut total = 0;
    for entry in fs::read_dir(path)? {
        let entry = entry?;
        total += if entry.file_type()?.is_dir() {
            dir_size(&entry.path())?
        } else {
            entry.metadata()?.len()
        };
    }
    Ok(total)
}

fn file_size(path: &Path) -> Result<u64> {
    if !path.exists() {
        return Ok(0);
    }
    Ok(fs::metadata(path)?.len())
}

fn resume_size(root: &Path) -> Result<u64> {
    let mut total = 0;
    for entry in fs::read_dir(root)? {
        let entry = entry?;
        if entry.file_type()?.is_file()
            && entry
                .path()
                .extension()
                .is_some_and(|extension| extension == "pdf")
        {
            total += entry.metadata()?.len();
        }
    }
    Ok(total)
}

fn size(bytes: u64) -> String {
    if bytes >= MIB {
        format!("{:.2} MiB", bytes as f64 / MIB as f64)
    } else {
        format!("{} KiB", bytes.div_ceil(KIB))
    }
}
