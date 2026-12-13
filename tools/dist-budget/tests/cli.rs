use std::{fs, path::Path, process::Command};

use serde_json::json;
use tempfile::TempDir;

const HTML: &str = r#"<base href="/en/">
    <link rel="modulepreload" href="shared.js">
    <link rel="preload" href="polyfill.js" as="script">
    <link rel="preload" href="font.woff2" as="font">
    <script src="./entry.js" type="module"></script>
    <script src="/en/polyfill.js"></script>
    <script type="application/ld+json">{}</script>"#;

fn fixture() -> TempDir {
    let directory = tempfile::tempdir().unwrap();
    let stats = json!({"outputs": {
        "entry.js": { "imports": [
            { "path": "shared.js", "kind": "import-statement" },
            { "path": "unlisted.js", "kind": "import-statement" },
            { "path": "lazy.js", "kind": "dynamic-import" }
        ] },
        "shared.js": { "imports": [{ "path": "unlisted.js", "kind": "import-statement" }] },
        "polyfill.js": { "imports": [] },
        "unlisted.js": { "imports": [{ "path": "shared.js", "kind": "import-statement" }] }
    }});
    let build = directory.path().join("dist/ngportfolio");
    fs::create_dir_all(&build).unwrap();
    fs::write(build.join("browser-stats.json"), stats.to_string()).unwrap();
    for locale in ["en", "ru"] {
        let root = build.join("browser").join(locale);
        fs::create_dir_all(&root).unwrap();
        fs::write(
            root.join("index.html"),
            HTML.replace("/en/", &format!("/{locale}/")),
        )
        .unwrap();
        for (name, size) in [
            ("entry.js", 32_000),
            ("shared.js", 27_000),
            ("polyfill.js", 5_000),
            ("unlisted.js", 14_000),
            ("lazy.js", 190_000),
        ] {
            fs::write(root.join(name), pseudorandom_bytes(size)).unwrap();
        }
    }
    directory
}

fn pseudorandom_bytes(size: usize) -> Vec<u8> {
    let mut seed = 911_741_u32;
    (0..size)
        .map(|_| {
            seed ^= seed << 13;
            seed ^= seed >> 17;
            seed ^= seed << 5;
            seed as u8
        })
        .collect()
}

fn run(root: &Path) -> std::process::Output {
    Command::new(env!("CARGO_BIN_EXE_dist-budget"))
        .current_dir(root)
        .env_remove("GITHUB_STEP_SUMMARY")
        .output()
        .unwrap()
}

#[test]
fn counts_each_initial_asset_once_and_excludes_lazy_assets() {
    let directory = fixture();
    let output = run(directory.path());
    assert!(
        output.status.success(),
        "{}",
        String::from_utf8_lossy(&output.stderr)
    );
    let stdout = String::from_utf8(output.stdout).unwrap();
    assert!(stdout.contains("Initial JS gzip (en) | 77 KiB"), "{stdout}");
    assert!(stdout.contains("Initial JS gzip (ru) | 77 KiB"), "{stdout}");
}

#[test]
fn fails_when_a_static_import_pushes_one_locale_over_budget() {
    let directory = fixture();
    let asset = directory
        .path()
        .join("dist/ngportfolio/browser/ru/unlisted.js");
    fs::write(asset, pseudorandom_bytes(110_000)).unwrap();
    let output = run(directory.path());
    assert!(!output.status.success());
    assert!(String::from_utf8_lossy(&output.stdout).contains("✗ | Initial JS gzip (ru)"));
    assert!(String::from_utf8_lossy(&output.stderr).contains("over budget: Initial JS gzip (ru)"));
}

#[test]
fn rejects_missing_output_files_and_external_references() {
    let directory = fixture();
    let root = directory.path().join("dist/ngportfolio/browser/en");
    fs::remove_file(root.join("unlisted.js")).unwrap();
    let output = run(directory.path());
    assert!(!output.status.success());
    assert!(String::from_utf8_lossy(&output.stderr).contains("could not read JavaScript asset"));

    fs::write(
        root.join("index.html"),
        r#"<script src="https://example.org/main.js"></script>"#,
    )
    .unwrap();
    let output = run(directory.path());
    assert!(!output.status.success());
    assert!(String::from_utf8_lossy(&output.stderr).contains("external initial JavaScript URL"));
}

#[test]
fn reports_published_images_and_root_resumes_in_the_actions_summary() {
    let directory = fixture();
    let root = directory.path().join("dist/ngportfolio/browser");
    fs::write(root.join("og-image.png"), vec![0; 3072]).unwrap();
    fs::write(root.join("resume.en.pdf"), vec![0; 4096]).unwrap();
    fs::write(root.join("en/draft.pdf"), vec![0; 8192]).unwrap();
    let summary = directory.path().join("summary.md");
    fs::write(&summary, "Existing summary\n").unwrap();
    let output = Command::new(env!("CARGO_BIN_EXE_dist-budget"))
        .current_dir(directory.path())
        .env("GITHUB_STEP_SUMMARY", &summary)
        .output()
        .unwrap();
    assert!(output.status.success());
    let text = fs::read_to_string(summary).unwrap();
    assert!(text.starts_with("Existing summary\n### Weight budget\n"));
    assert!(text.contains("og-image.png | 3 KiB"));
    assert!(text.contains("Résumé PDFs | 4 KiB"));
}

#[test]
fn fails_closed_without_browser_stats() {
    let directory = fixture();
    fs::remove_file(directory.path().join("dist/ngportfolio/browser-stats.json")).unwrap();
    let output = run(directory.path());
    assert!(!output.status.success());
    assert!(String::from_utf8_lossy(&output.stderr).contains("missing browser-stats.json"));
}
