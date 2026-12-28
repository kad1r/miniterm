//! How much RAM each pane's process tree holds, and miniterm itself without
//! them. Task Manager files everything a shell starts under miniterm, so its
//! single figure says little about either.

use serde::Serialize;
use std::collections::{HashMap, HashSet};

#[derive(Debug, Clone, Copy)]
pub struct Proc {
    pub pid: u32,
    pub parent: u32,
    /// Creation time in any monotonic unit; tells a real child from a process
    /// whose dead parent's pid was reused.
    pub created: i64,
    /// Private working set, the figure Task Manager shows.
    pub bytes: u64,
}

#[derive(Debug, Serialize, PartialEq)]
pub struct SessionMemory {
    pub id: u64,
    pub bytes: u64,
}

#[derive(Debug, Serialize, PartialEq)]
pub struct MemoryUsage {
    /// miniterm and its WebView, without the panes' processes.
    pub app: u64,
    pub sessions: Vec<SessionMemory>,
}

/// Sums each session's tree, then the rest of the tree under `own_pid`.
pub fn summarize(procs: &[Proc], own_pid: u32, sessions: &[(u64, u32)]) -> MemoryUsage {
    let by_pid: HashMap<u32, &Proc> = procs.iter().map(|p| (p.pid, p)).collect();
    let mut children: HashMap<u32, Vec<&Proc>> = HashMap::new();
    for p in procs {
        children.entry(p.parent).or_default().push(p);
    }

    // Shared by all walks: a process is counted once, and the session trees go
    // first so miniterm's own walk stops where a pane begins.
    let mut seen: HashSet<u32> = HashSet::new();
    let mut tree = |root: u32| -> u64 {
        let Some(root) = by_pid.get(&root) else { return 0 };
        let mut total = 0;
        let mut stack = vec![*root];
        while let Some(p) = stack.pop() {
            if !seen.insert(p.pid) {
                continue;
            }
            total += p.bytes;
            if let Some(kids) = children.get(&p.pid) {
                stack.extend(kids.iter().filter(|k| k.created >= p.created));
            }
        }
        total
    };

    let sessions = sessions
        .iter()
        .map(|&(id, pid)| SessionMemory { id, bytes: tree(pid) })
        .collect();
    MemoryUsage { app: tree(own_pid), sessions }
}

/// Every process on the machine from one system call. Opening a handle per
/// process would cost more and fail on the elevated ones.
#[cfg(windows)]
pub fn processes() -> Option<Vec<Proc>> {
    use std::ffi::c_void;

    const SYSTEM_PROCESS_INFORMATION: u32 = 5;
    const STATUS_INFO_LENGTH_MISMATCH: i32 = 0xC000_0004_u32 as i32;

    #[link(name = "ntdll")]
    extern "system" {
        fn NtQuerySystemInformation(class: u32, info: *mut c_void, len: u32, needed: *mut u32) -> i32;
    }

    /// The head of SYSTEM_PROCESS_INFORMATION; the rest is not read.
    #[repr(C)]
    #[derive(Clone, Copy)]
    struct Entry {
        next: u32,
        threads: u32,
        working_set_private: i64,
        hard_faults: u32,
        threads_high: u32,
        cycles: u64,
        create_time: i64,
        user_time: i64,
        kernel_time: i64,
        name_len: u16,
        name_max: u16,
        name: *const u16,
        base_priority: i32,
        pid: usize,
        parent: usize,
    }

    let mut len: usize = 1 << 20;
    // The list can grow between two calls, so the size asked for is a hint.
    for _ in 0..5 {
        // u64 elements keep the entries aligned.
        let mut buf = vec![0u64; len.div_ceil(8)];
        let size = buf.len() * 8;
        let mut needed = 0u32;
        // SAFETY: the buffer is writable for `size` bytes.
        let status = unsafe {
            NtQuerySystemInformation(
                SYSTEM_PROCESS_INFORMATION, buf.as_mut_ptr().cast(), size as u32, &mut needed,
            )
        };
        if status == STATUS_INFO_LENGTH_MISMATCH {
            len = (needed as usize).max(size) + (64 << 10);
            continue;
        }
        if status < 0 {
            return None;
        }
        let mut out = Vec::new();
        let mut at = 0usize;
        while at + std::mem::size_of::<Entry>() <= size {
            // SAFETY: the bounds are checked above, and every field is plain data.
            let e = unsafe { buf.as_ptr().cast::<u8>().add(at).cast::<Entry>().read_unaligned() };
            out.push(Proc {
                pid: e.pid as u32,
                parent: e.parent as u32,
                created: e.create_time,
                bytes: e.working_set_private.max(0) as u64,
            });
            if e.next == 0 {
                break;
            }
            at += e.next as usize;
        }
        return Some(out);
    }
    None
}

#[cfg(not(windows))]
pub fn processes() -> Option<Vec<Proc>> {
    None
}

/// None where the platform gives no figures; the UI then shows nothing.
pub fn usage(sessions: &[(u64, u32)]) -> Option<MemoryUsage> {
    Some(summarize(&processes()?, std::process::id(), sessions))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn p(pid: u32, parent: u32, created: i64, bytes: u64) -> Proc {
        Proc { pid, parent, created, bytes }
    }

    #[test]
    fn splits_the_panes_from_the_app() {
        let procs = [
            p(1, 0, 0, 1000), // unrelated
            p(10, 1, 1, 40),  // miniterm
            p(11, 10, 2, 100), // webview
            p(20, 10, 3, 5),  // pane 1
            p(21, 20, 4, 300), // claude in pane 1
            p(22, 21, 5, 7),
            p(30, 10, 3, 6),  // pane 2
        ];
        let u = summarize(&procs, 10, &[(1, 20), (2, 30)]);
        assert_eq!(u.app, 140);
        assert_eq!(
            u.sessions,
            [SessionMemory { id: 1, bytes: 312 }, SessionMemory { id: 2, bytes: 6 }]
        );
    }

    #[test]
    fn ignores_a_child_older_than_its_parent() {
        // Pid 20 was reused: 21 belonged to the process that had it before.
        let u = summarize(&[p(10, 1, 1, 1), p(20, 10, 9, 5), p(21, 20, 4, 300)], 10, &[(1, 20)]);
        assert_eq!(u.sessions[0].bytes, 5);
    }

    #[test]
    fn survives_a_parent_cycle_and_a_gone_session() {
        let u = summarize(&[p(10, 11, 1, 1), p(11, 10, 1, 2)], 10, &[(1, 99)]);
        assert_eq!(u.app, 3);
        assert_eq!(u.sessions[0].bytes, 0);
    }

    #[cfg(windows)]
    #[test]
    fn finds_this_process_with_its_memory() {
        let all = processes().unwrap();
        let me = all.iter().find(|p| p.pid == std::process::id()).unwrap();
        assert!(me.bytes > 0 && me.created > 0);
        assert!(all.iter().any(|p| p.pid == me.parent));
    }
}
