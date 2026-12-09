//! Small pieces of the outside world the panes need: opening a link from the
//! terminal, the workspace's git state, and whether a Claude conversation can
//! still be resumed.

use serde::Serialize;
use std::path::Path;
use std::process::{Command, Stdio};

/// Only plain web links, never a file, a `file:` URL or another protocol
/// handler: a link in terminal output is text a program printed.
pub fn is_web_url(url: &str) -> bool {
    let lower = url.to_ascii_lowercase();
    (lower.starts_with("http://") || lower.starts_with("https://"))
        && url.len() <= 4096
        && !url.chars().any(|c| c.is_control() || c == '"')
}

#[cfg(windows)]
pub fn open_url(url: &str) -> Result<(), String> {
    use std::ffi::c_void;
    use std::os::windows::ffi::OsStrExt;

    #[link(name = "shell32")]
    extern "system" {
        fn ShellExecuteW(
            hwnd: *mut c_void,
            op: *const u16,
            file: *const u16,
            params: *const u16,
            dir: *const u16,
            show: i32,
        ) -> isize;
    }

    if !is_web_url(url) {
        return Err("not a web link".into());
    }
    let wide = |s: &str| -> Vec<u16> { std::ffi::OsStr::new(s).encode_wide().chain([0]).collect() };
    let op = wide("open");
    let file = wide(url);
    // SAFETY: both strings are NUL-terminated and outlive the call; null
    // params/dir are allowed. 1 = SW_SHOWNORMAL.
    let r = unsafe {
        ShellExecuteW(std::ptr::null_mut(), op.as_ptr(), file.as_ptr(), std::ptr::null(), std::ptr::null(), 1)
    };
    if r > 32 {
        Ok(())
    } else {
        Err(format!("ShellExecuteW failed: {r}"))
    }
}

#[cfg(not(windows))]
pub fn open_url(url: &str) -> Result<(), String> {
    if !is_web_url(url) {
        return Err("not a web link".into());
    }
    let opener = if cfg!(target_os = "macos") { "open" } else { "xdg-open" };
    Command::new(opener).arg(url).spawn().map(|_| ()).map_err(|e| e.to_string())
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct GitStatus {
    /// The `# branch.*` header lines of `git status --porcelain=v2 --branch`,
    /// parsed on the frontend.
    pub headers: Vec<String>,
    /// Changed, staged, conflicted and untracked paths together.
    pub changed: u32,
}

pub fn parse_status(out: &str) -> GitStatus {
    let mut headers = Vec::new();
    let mut changed = 0;
    for line in out.lines() {
        if let Some(h) = line.strip_prefix("# ") {
            headers.push(h.to_string());
        } else if !line.is_empty() {
            changed += 1;
        }
    }
    GitStatus { headers, changed }
}

/// `None` outside a repository or when git is not installed.
pub fn git_status(dir: &str) -> Option<GitStatus> {
    if !Path::new(dir).is_dir() {
        return None;
    }
    let mut cmd = Command::new("git");
    // --no-optional-locks: an agent committing in the same repo must never
    // trip over an index.lock this poll took.
    cmd.args(["--no-optional-locks", "-C", dir, "status", "--porcelain=v2", "--branch"])
        .stdin(Stdio::null())
        .stderr(Stdio::null());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        // CREATE_NO_WINDOW: no console flashing up every few seconds.
        cmd.creation_flags(0x0800_0000);
    }
    let out = cmd.output().ok()?;
    if !out.status.success() {
        return None;
    }
    Some(parse_status(&String::from_utf8_lossy(&out.stdout)))
}

/// Whether `~/.claude/projects/*/<id>.jsonl` exists, i.e. `claude --resume <id>`
/// has something to resume.
pub fn claude_session_exists(projects: &Path, id: &str) -> bool {
    if !crate::agent_status::is_session_id(id) {
        return false;
    }
    let Ok(dirs) = std::fs::read_dir(projects) else { return false };
    let file = format!("{id}.jsonl");
    dirs.flatten().any(|d| d.path().join(&file).is_file())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_web_links_open() {
        assert!(is_web_url("https://example.com/a?b=c"));
        assert!(is_web_url("HTTP://example.com"));
        assert!(!is_web_url("file:///C:/Windows/System32/calc.exe"));
        assert!(!is_web_url("ms-settings:"));
        assert!(!is_web_url("https://x\"y"));
    }

    #[test]
    fn status_counts_entries_and_keeps_headers() {
        let s = parse_status("# branch.oid abc\n# branch.head main\n# branch.ab +1 -2\n1 .M N... a\n? b\n");
        assert_eq!(s.changed, 2);
        assert_eq!(s.headers, vec!["branch.oid abc", "branch.head main", "branch.ab +1 -2"]);
    }
}
