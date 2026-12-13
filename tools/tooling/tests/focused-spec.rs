use std::process::Command;

const SPEC: &str = "src/app/features/portfolio/sections/about/about.spec.ts";

#[test]
fn runs_one_spec_by_positional_path() {
    let output = Command::new("bun")
        .args(["run", "test", SPEC])
        .env_remove("CI")
        .env("NO_COLOR", "1")
        .output()
        .expect("start the portfolio test command from the repository root");
    let stdout = String::from_utf8_lossy(&output.stdout);
    let stderr = String::from_utf8_lossy(&output.stderr);

    assert!(output.status.success(), "{stdout}\n{stderr}");
    assert!(stdout.contains(SPEC), "{stdout}");
    assert!(stdout.contains("1 passed (1)"), "{stdout}");
    assert!(!stdout.contains("Coverage enabled"), "{stdout}");
}
