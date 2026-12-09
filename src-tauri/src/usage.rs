//! Token usage of the Claude Code conversation running in a pane, tailed from
//! its transcript (`transcript_path` in the hook events, see `agent_status`).
//!
//! Only raw token counts per model leave Rust; prices and the context window
//! are the frontend's business, where they can change without a rebuild of the
//! parsing and where they are unit-tested.
//!
//! Subagents write their own transcripts under `<transcript>/subagents/`; they
//! count towards the cost but never towards the context, which is the main
//! conversation's alone.

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};

/// Bytes read per pass over a file. A resumed conversation can have a
/// transcript of tens of megabytes; reading it in slices keeps the peak memory
/// of the first pass flat.
const CHUNK: usize = 4 << 20;

#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModelTokens {
    pub model: String,
    pub input: u64,
    pub output: u64,
    pub cache_read: u64,
    /// All cache writes, 1-hour ones included.
    pub cache_write: u64,
    /// The part of `cache_write` that went to the 1-hour cache, which is
    /// priced higher. Claude Code writes there.
    pub cache_write_1h: u64,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UsageUpdate {
    pub id: u64,
    /// Model of the main conversation's latest reply.
    pub model: Option<String>,
    /// What the latest main-conversation request sent: input + cache read +
    /// cache write. Zero until the first reply.
    pub context_tokens: u64,
    pub models: Vec<ModelTokens>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Line {
    #[serde(rename = "type")]
    kind: Option<String>,
    is_sidechain: Option<bool>,
    message: Option<Msg>,
}

#[derive(Deserialize)]
struct Msg {
    id: Option<String>,
    model: Option<String>,
    usage: Option<Usage>,
}

#[derive(Deserialize, Clone, Copy, Default, PartialEq, Debug)]
struct Usage {
    input_tokens: Option<u64>,
    output_tokens: Option<u64>,
    cache_creation_input_tokens: Option<u64>,
    cache_read_input_tokens: Option<u64>,
    cache_creation: Option<CacheCreation>,
}

#[derive(Deserialize, Clone, Copy, Default, PartialEq, Debug)]
struct CacheCreation {
    ephemeral_1h_input_tokens: Option<u64>,
}

impl Usage {
    fn context(&self) -> u64 {
        self.input_tokens.unwrap_or(0)
            + self.cache_read_input_tokens.unwrap_or(0)
            + self.cache_creation_input_tokens.unwrap_or(0)
    }
}

#[derive(Default)]
struct FileTail {
    offset: u64,
    partial: Vec<u8>,
}

#[derive(Default)]
struct Conversation {
    transcript: PathBuf,
    files: HashMap<PathBuf, FileTail>,
    /// Message id -> (index into `models`, usage counted for it). One reply
    /// is written as several lines that repeat its usage; replacing rather
    /// than adding counts it once, with its final numbers.
    calls: HashMap<String, (usize, Usage)>,
    models: Vec<ModelTokens>,
    model: Option<String>,
    context: u64,
}

fn real_model(m: Option<String>) -> Option<String> {
    m.filter(|m| !m.is_empty() && !m.starts_with('<'))
}

fn add(t: &mut ModelTokens, u: &Usage, sign: i64) {
    let f = |v: u64, d: Option<u64>| (v as i64 + sign * d.unwrap_or(0) as i64).max(0) as u64;
    t.input = f(t.input, u.input_tokens);
    t.output = f(t.output, u.output_tokens);
    t.cache_read = f(t.cache_read, u.cache_read_input_tokens);
    t.cache_write = f(t.cache_write, u.cache_creation_input_tokens);
    t.cache_write_1h = f(t.cache_write_1h, u.cache_creation.and_then(|c| c.ephemeral_1h_input_tokens));
}

impl Conversation {
    fn new(transcript: PathBuf) -> Self {
        Conversation { transcript, ..Default::default() }
    }

    /// Folds one transcript line in. Returns true when a number changed.
    fn apply(&mut self, line: &str, main: bool) -> bool {
        // Most lines are tool results and user text; skip them unparsed.
        if !line.contains("\"usage\"") {
            return false;
        }
        let Ok(l) = serde_json::from_str::<Line>(line) else { return false };
        if l.kind.as_deref() != Some("assistant") {
            return false;
        }
        let Some(msg) = l.message else { return false };
        let Some(usage) = msg.usage else { return false };
        let Some(model) = real_model(msg.model) else { return false };

        let idx = match self.models.iter().position(|m| m.model == model) {
            Some(i) => i,
            None => {
                self.models.push(ModelTokens { model: model.clone(), ..Default::default() });
                self.models.len() - 1
            }
        };
        let mut changed = false;
        match msg.id {
            Some(id) => match self.calls.get(&id).copied() {
                Some((_, prev)) if prev == usage => {}
                Some((prev_idx, prev)) => {
                    add(&mut self.models[prev_idx], &prev, -1);
                    add(&mut self.models[idx], &usage, 1);
                    self.calls.insert(id, (idx, usage));
                    changed = true;
                }
                None => {
                    add(&mut self.models[idx], &usage, 1);
                    self.calls.insert(id, (idx, usage));
                    changed = true;
                }
            },
            None => {
                add(&mut self.models[idx], &usage, 1);
                changed = true;
            }
        }
        if main && l.is_sidechain != Some(true) {
            let ctx = usage.context();
            if ctx != self.context || self.model.as_deref() != Some(model.as_str()) {
                self.context = ctx;
                self.model = Some(model);
                changed = true;
            }
        }
        changed
    }

    fn files(&self) -> Vec<(PathBuf, bool)> {
        let mut out = vec![(self.transcript.clone(), true)];
        let sub = self.transcript.with_extension("").join("subagents");
        if let Ok(entries) = fs::read_dir(sub) {
            for e in entries.flatten() {
                let p = e.path();
                if p.extension().is_some_and(|x| x == "jsonl") {
                    out.push((p, false));
                }
            }
        }
        out
    }

    /// Reads whatever the files gained since the last pass.
    fn poll(&mut self) -> bool {
        let mut changed = false;
        for (path, main) in self.files() {
            let Ok(len) = fs::metadata(&path).map(|m| m.len()) else { continue };
            let mut tail = self.files.remove(&path).unwrap_or_default();
            if len < tail.offset {
                // Rewritten from scratch; nothing to do but start over.
                tail = FileTail::default();
            }
            if len > tail.offset {
                changed |= self.read_new(&path, main, &mut tail);
            }
            self.files.insert(path, tail);
        }
        changed
    }

    fn read_new(&mut self, path: &Path, main: bool, tail: &mut FileTail) -> bool {
        let Ok(mut f) = fs::File::open(path) else { return false };
        if f.seek(SeekFrom::Start(tail.offset)).is_err() {
            return false;
        }
        let mut changed = false;
        let mut buf = vec![0u8; CHUNK];
        loop {
            let n = match f.read(&mut buf) {
                Ok(0) | Err(_) => break,
                Ok(n) => n,
            };
            tail.offset += n as u64;
            tail.partial.extend_from_slice(&buf[..n]);
            let mut start = 0;
            while let Some(nl) = tail.partial[start..].iter().position(|&b| b == b'\n') {
                let end = start + nl;
                if let Ok(s) = std::str::from_utf8(&tail.partial[start..end]) {
                    changed |= self.apply(s.trim(), main);
                }
                start = end + 1;
            }
            tail.partial.drain(..start);
        }
        changed
    }

    fn update(&self, id: u64) -> UsageUpdate {
        UsageUpdate {
            id,
            model: self.model.clone(),
            context_tokens: self.context,
            models: self.models.clone(),
        }
    }
}

#[derive(Default)]
pub struct Tracker {
    convs: HashMap<u64, Conversation>,
}

impl Tracker {
    /// `targets`: each live session with the transcript its hooks last named.
    /// Sessions missing from the list are forgotten.
    pub fn tick(&mut self, targets: &[(u64, PathBuf)]) -> Vec<UsageUpdate> {
        self.convs.retain(|id, _| targets.iter().any(|(t, _)| t == id));
        let mut out = Vec::new();
        for (id, path) in targets {
            let conv = self.convs.entry(*id).or_insert_with(|| Conversation::new(path.clone()));
            // `/clear` starts a new conversation in a new file.
            if conv.transcript != *path {
                *conv = Conversation::new(path.clone());
            }
            if conv.poll() {
                out.push(conv.update(*id));
            }
        }
        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn reply(id: &str, model: &str, input: u64, out: u64, read: u64, write: u64) -> String {
        format!(
            r#"{{"type":"assistant","message":{{"id":"{id}","model":"{model}","usage":{{"input_tokens":{input},"output_tokens":{out},"cache_read_input_tokens":{read},"cache_creation_input_tokens":{write}}},"content":[]}}}}"#
        )
    }

    #[test]
    fn repeated_lines_of_one_reply_count_once_with_final_numbers() {
        let mut c = Conversation::default();
        assert!(c.apply(&reply("m1", "claude-opus-5-5", 10, 1, 100, 5), true));
        assert!(c.apply(&reply("m1", "claude-opus-5-5", 10, 40, 100, 5), true));
        assert!(!c.apply(&reply("m1", "claude-opus-5-5", 10, 40, 100, 5), true));
        assert_eq!(c.models[0].output, 40);
        assert_eq!(c.models[0].input, 10);
        assert_eq!(c.context, 115);
    }

    #[test]
    fn sidechain_and_synthetic_replies_do_not_move_the_context() {
        let mut c = Conversation::default();
        c.apply(&reply("m1", "claude-opus-5-5", 10, 1, 1000, 0), true);
        c.apply(&reply("s1", "claude-haiku-5-5", 5, 1, 0, 0), false);
        c.apply(&reply("x", "<synthetic>", 5, 1, 0, 0), true);
        assert_eq!(c.context, 1010);
        assert_eq!(c.models.len(), 2);
    }

    #[test]
    fn tracker_tails_a_transcript_across_ticks() {
        let dir = std::env::temp_dir().join(format!("miniterm-usage-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&dir).unwrap();
        let path = dir.join("s.jsonl");
        let mut f = fs::File::create(&path).unwrap();
        writeln!(f, "{}", reply("m1", "claude-opus-5-5", 1, 2, 3, 4)).unwrap();
        let mut t = Tracker::default();
        let ups = t.tick(&[(1, path.clone())]);
        assert_eq!(ups.len(), 1);
        assert!(t.tick(&[(1, path.clone())]).is_empty());
        writeln!(f, "{}", reply("m2", "claude-opus-5-5", 1, 2, 3, 4)).unwrap();
        let ups = t.tick(&[(1, path.clone())]);
        assert_eq!(ups[0].models[0].output, 4);
        let _ = fs::remove_dir_all(&dir);
    }
}
