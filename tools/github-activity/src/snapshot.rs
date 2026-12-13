use std::{fs::Permissions, io::Write, os::unix::fs::PermissionsExt, path::Path};

use anyhow::{Context, Result};
use chrono::{DateTime, SecondsFormat, Utc};
use serde::Serialize;

use crate::parse::Day;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Snapshot {
    status: &'static str,
    fetched_at: String,
    days: Vec<Day>,
}

pub(super) fn write(path: &Path, fetched_at: DateTime<Utc>, days: Vec<Day>) -> Result<()> {
    let snapshot = Snapshot {
        status: "available",
        fetched_at: fetched_at.to_rfc3339_opts(SecondsFormat::Secs, true),
        days,
    };
    let mut json =
        serde_json::to_vec(&snapshot).context("could not serialize contribution snapshot")?;
    json.push(b'\n');

    let parent = path
        .parent()
        .filter(|parent| !parent.as_os_str().is_empty())
        .unwrap_or_else(|| Path::new("."));
    let mut file = tempfile::Builder::new()
        .permissions(Permissions::from_mode(0o644))
        .tempfile_in(parent)
        .context("could not create temporary snapshot in output directory")?;
    file.write_all(&json)
        .context("could not write temporary snapshot")?;
    file.as_file()
        .sync_all()
        .context("could not sync temporary snapshot")?;
    file.persist(path)
        .map_err(|error| error.error)
        .context("could not replace output snapshot")?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use std::fs;

    use chrono::TimeZone;

    use super::*;

    #[test]
    fn unsuccessful_rename_cleans_up_temporary_file() {
        let directory = tempfile::tempdir().unwrap();
        let output = directory.path().join("snapshot.json");
        fs::create_dir(&output).unwrap();
        fs::write(output.join("existing"), "keep").unwrap();

        let error = write(&output, Utc::now(), vec![]).unwrap_err();
        assert_eq!(error.to_string(), "could not replace output snapshot");
        assert_eq!(fs::read_to_string(output.join("existing")).unwrap(), "keep");
        assert_eq!(fs::read_dir(directory.path()).unwrap().count(), 1);
    }

    #[test]
    fn unavailable_output_directory_is_not_created() {
        let directory = tempfile::tempdir().unwrap();
        let parent = directory.path().join("missing");
        assert!(write(&parent.join("snapshot.json"), Utc::now(), vec![]).is_err());
        assert!(!parent.exists());
    }

    #[test]
    fn snapshot_has_exact_wire_shape_and_replaces_fallback() {
        let directory = tempfile::tempdir().unwrap();
        let output = directory.path().join("snapshot.json");
        fs::write(&output, br#"{"status":"unavailable"}"#).unwrap();
        let days = crate::parse::days(&crate::parse::tests::calendar(2024, 366)).unwrap();
        let timestamp = Utc.with_ymd_and_hms(2025, 1, 1, 2, 3, 4).unwrap();
        write(&output, timestamp, days).unwrap();

        let json: serde_json::Value = serde_json::from_slice(&fs::read(&output).unwrap()).unwrap();
        assert_eq!(json.as_object().unwrap().len(), 3);
        assert_eq!(json["status"], "available");
        assert_eq!(json["fetchedAt"], "2025-01-01T02:03:04Z");
        assert_eq!(json["days"].as_array().unwrap().len(), 366);
        assert_eq!(
            json["days"][0],
            serde_json::json!({"date":"2024-01-01","count":0,"level":0})
        );
        assert_eq!(
            json["days"][2],
            serde_json::json!({"date":"2024-01-03","count":1234,"level":4})
        );
        assert_eq!(fs::read_dir(directory.path()).unwrap().count(), 1);
    }
}
