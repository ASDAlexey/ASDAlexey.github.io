use std::{
    fs, io,
    process::{Command, Output},
};

#[test]
fn rejects_missing_output_path() -> io::Result<()> {
    let dir = tempfile::tempdir()?;
    let output = Command::new(env!("CARGO_BIN_EXE_github-activity"))
        .current_dir(dir.path())
        .output()?;

    assert_usage_error(&output);
    Ok(())
}

#[test]
fn rejects_extra_argument_without_changing_existing_output() -> io::Result<()> {
    let dir = tempfile::tempdir()?;
    let path = dir.path().join("github activity.json");
    let fallback = b"{\"status\":\"unavailable\"}\n";
    fs::write(&path, fallback)?;

    let output = Command::new(env!("CARGO_BIN_EXE_github-activity"))
        .current_dir(dir.path())
        .arg(&path)
        .arg("extra")
        .output()?;

    assert_usage_error(&output);
    assert_eq!(fs::read(path)?, fallback);
    Ok(())
}

fn assert_usage_error(output: &Output) {
    let stderr = String::from_utf8_lossy(&output.stderr);
    assert!(
        output.status.code().is_some_and(|code| code != 0),
        "expected a nonzero exit code, got {}: {stderr}",
        output.status
    );
    assert!(
        stderr.to_ascii_lowercase().contains("usage:"),
        "expected a usage diagnostic, got: {stderr}"
    );
}
