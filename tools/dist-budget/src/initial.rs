use std::{
    collections::{HashMap, HashSet},
    fs, io,
    path::{Path, PathBuf},
};

use anyhow::{Context, Result, ensure};
use flate2::{Compression, write::GzEncoder};
use scraper::{Html, Selector};
use serde::Deserialize;
use url::Url;

const DOCUMENT_ORIGIN: &str = "https://dist.invalid/";

#[derive(Deserialize)]
pub(crate) struct BrowserStats {
    outputs: HashMap<String, Output>,
}

#[derive(Deserialize)]
struct Output {
    imports: Vec<Import>,
}

#[derive(Deserialize)]
struct Import {
    path: String,
    kind: String,
    #[serde(default)]
    external: bool,
}

pub(crate) fn measure(root: &Path, locale: &str, html: &str, stats: &BrowserStats) -> Result<u64> {
    let base = locale_base(locale)?;
    let mut pending = html_entries(locale, html, &base)?;
    let mut visited = HashSet::new();
    let mut total = 0;

    while let Some(asset) = pending.pop() {
        if !visited.insert(asset.clone()) {
            continue;
        }

        let file = root.join(&asset);
        total += gzip_size(&file)?;
        let output_key = asset
            .strip_prefix(locale)
            .context("initial JavaScript must be part of the locale build")?;
        let key = output_key.to_str().context("non-UTF-8 bundle path")?;
        let output = stats
            .outputs
            .get(key)
            .with_context(|| format!("missing bundle in browser stats: {key}"))?;
        for import in &output.imports {
            if import.kind == "import-statement" {
                ensure!(!import.external, "external static import: {}", import.path);
                pending.push(local_path(&base, &import.path)?);
            }
        }
    }

    Ok(total)
}

fn html_entries(locale: &str, html: &str, document_url: &Url) -> Result<Vec<PathBuf>> {
    let document = Html::parse_document(html);
    let base_selector = Selector::parse("base[href]").expect("constant selector");
    let base = document
        .select(&base_selector)
        .next()
        .and_then(|element| element.attr("href"))
        .map_or(Ok(document_url.clone()), |href| document_url.join(href))?;
    let entry_selector =
        Selector::parse("script[src], link[href][rel]").expect("constant selector");
    let mut entries = Vec::new();

    for element in document.select(&entry_selector) {
        let reference = if element.value().name() == "script" {
            element.attr("src")
        } else {
            element
                .attr("rel")
                .filter(|rel| {
                    rel.split_ascii_whitespace()
                        .any(|value| value.eq_ignore_ascii_case("modulepreload"))
                        || (rel.eq_ignore_ascii_case("preload")
                            && element.attr("as") == Some("script"))
                })
                .and_then(|_| element.attr("href"))
        };
        if let Some(reference) = reference {
            entries.push(local_path(&base, reference)?);
        }
    }

    ensure!(
        !entries.is_empty(),
        "{locale}/index.html does not reference any initial JavaScript"
    );
    Ok(entries)
}

fn locale_base(locale: &str) -> Result<Url> {
    Ok(Url::parse(DOCUMENT_ORIGIN)?.join(&format!("{locale}/"))?)
}

fn local_path(base: &Url, reference: &str) -> Result<PathBuf> {
    let url = base.join(reference).context("invalid JavaScript URL")?;
    ensure!(
        url.origin() == Url::parse(DOCUMENT_ORIGIN)?.origin(),
        "external initial JavaScript URL: {reference}"
    );
    let asset = url.path().trim_start_matches('/');
    ensure!(
        !asset.is_empty() && !asset.contains('%'),
        "unsupported JavaScript path: {reference}"
    );
    Ok(PathBuf::from(asset))
}

fn gzip_size(path: &Path) -> Result<u64> {
    let mut file = fs::File::open(path)
        .with_context(|| format!("could not read JavaScript asset {}", path.display()))?;
    let mut gzip = GzEncoder::new(Vec::new(), Compression::default());
    io::copy(&mut file, &mut gzip)?;
    Ok(gzip.finish()?.len() as u64)
}
