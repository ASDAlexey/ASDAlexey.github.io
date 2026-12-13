use std::fs;
use std::path::PathBuf;
use std::process::{self, Command};

const TARGET: &str = "target.js";
const NEIGHBOR: &str = "neighbor.js";
const UNFIXED: &str = "const value = 1\n";
const FIXED: &str = "const value = 1;\n";

struct Fixture(PathBuf);

impl Fixture {
    fn new(name: &str) -> Self {
        let dir = std::env::temp_dir().join(format!("portfolio-eslint-{}-{name}", process::id()));
        fs::create_dir(&dir).expect("create isolated ESLint workspace");
        let fixture = Self(dir);
        fixture.write(
            "package.json",
            r#"{"scripts":{"eslint":"node \"$PORTFOLIO_TOOLING_CLI\" eslint"}}"#,
        );
        fixture.write(
            "eslint.config.mjs",
            "export default [{ rules: { semi: 'error' } }];\n",
        );
        fixture.write(TARGET, UNFIXED);
        fixture.write(NEIGHBOR, UNFIXED);
        fixture
    }

    fn write(&self, name: &str, content: &str) {
        fs::write(self.0.join(name), content).expect("write ESLint fixture");
    }

    fn lint(&self, args: &[&str], status: i32, target: &str) {
        let cli = std::env::current_dir()
            .expect("get the repository root")
            .join("tools/tooling/bin/tooling.js");
        let output = Command::new("bun")
            .args(["run", "eslint"])
            .args(args)
            .args(["--", "--no-cache", "--concurrency", "off"])
            .env("PORTFOLIO_TOOLING_CLI", cli)
            .current_dir(&self.0)
            .output()
            .expect("start the portfolio ESLint command");
        let stdout = String::from_utf8_lossy(&output.stdout);
        let stderr = String::from_utf8_lossy(&output.stderr);

        assert_eq!(output.status.code(), Some(status), "{stdout}\n{stderr}");
        if status == 1 {
            assert!(stdout.contains(TARGET), "{}", stdout);
            assert!(!stdout.contains(NEIGHBOR), "{}", stdout);
        }
        assert_eq!(fs::read_to_string(self.0.join(TARGET)).unwrap(), target);
        assert_eq!(fs::read_to_string(self.0.join(NEIGHBOR)).unwrap(), UNFIXED);
    }
}

impl Drop for Fixture {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

#[test]
fn fixes_only_the_selected_file_when_fix_precedes_the_path() {
    Fixture::new("before").lint(&["--fix", TARGET], 0, FIXED);
}

#[test]
fn fixes_only_the_selected_file_when_fix_follows_the_path() {
    Fixture::new("after").lint(&[TARGET, "--fix"], 0, FIXED);
}

#[test]
fn reports_without_fixing_when_fix_is_omitted() {
    Fixture::new("lint").lint(&[TARGET], 1, UNFIXED);
}
