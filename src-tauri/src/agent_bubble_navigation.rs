use serde::Deserialize;

#[derive(Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct BubbleBounds {
    pub thread_id: String,
    pub left: f64,
    pub top: f64,
    pub right: f64,
    pub bottom: f64,
}

impl BubbleBounds {
    pub fn valid(&self) -> bool {
        codex_url(&self.thread_id).is_ok()
            && [self.left, self.top, self.right, self.bottom].iter().all(|v| v.is_finite())
            && self.right > self.left
            && self.bottom > self.top
    }

    pub fn contains(&self, x: f64, y: f64) -> bool {
        x >= self.left && x < self.right && y >= self.top && y < self.bottom
    }
}

pub(crate) fn sanitize_bounds(bounds: Vec<BubbleBounds>) -> Vec<BubbleBounds> {
    // Keep every visible pill interactive; matches AgentCompanionController.MAX_BUBBLES.
    bounds.into_iter().filter(|b| b.valid()).take(7).collect()
}

pub(crate) fn codex_url(thread_id: &str) -> Result<String, String> {
    let valid = thread_id.len() == 36 && thread_id.bytes().enumerate().all(|(i, c)| {
        if [8, 13, 18, 23].contains(&i) { c == b'-' } else { c.is_ascii_hexdigit() }
    });
    if !valid { return Err("无效的 Codex 会话 ID".into()); }
    Ok(format!("codex://threads/{thread_id}"))
}

pub(crate) fn open_conversation(thread_id: &str) -> Result<(), String> {
    let url = codex_url(thread_id)?;
    #[cfg(windows)]
    {
        use std::ptr::{null, null_mut};
        use windows_sys::Win32::UI::Shell::ShellExecuteW;
        use windows_sys::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;
        let op: Vec<u16> = "open\0".encode_utf16().collect();
        let target: Vec<u16> = url.encode_utf16().chain(std::iter::once(0)).collect();
        let result = unsafe {
            ShellExecuteW(null_mut(), op.as_ptr(), target.as_ptr(), null(), null(), SW_SHOWNORMAL)
        } as isize;
        if result <= 32 { return Err(format!("无法打开 Codex（系统错误 {result}）")); }
        Ok(())
    }
    #[cfg(not(windows))]
    {
        let _ = url;
        Err("当前仅支持 Windows Codex 客户端".into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const ID: &str = "01a23aef-6827-7303-8dd6-5c17cc4d7a16";

    #[test]
    fn opens_only_an_exact_thread_identity() {
        assert_eq!(codex_url(ID).unwrap(), format!("codex://threads/{ID}"));
        for value in [format!("{ID}?prompt=run"), format!("{ID}\0"), "cmd.exe".into(),
            format!("codex://threads/{ID}"), "同名聊天".into()] {
            assert!(codex_url(&value).is_err(), "{value}");
        }
    }

    #[test]
    fn hit_regions_use_viewport_logical_coordinates_including_the_top_apron() {
        let bounds = BubbleBounds { thread_id: ID.into(), left: 10.0, top: 6.0, right: 240.0, bottom: 36.0 };
        assert!(bounds.valid());
        assert!(bounds.contains(10.0, 6.0));
        assert!(bounds.contains(120.0, 20.0));
        assert!(!bounds.contains(9.0, 20.0));
        assert!(!bounds.contains(120.0, 36.0));
        assert!(!bounds.contains(f64::NAN, 20.0));
    }

    #[test]
    fn invalid_regions_are_not_installed() {
        for (left, right) in [(20.0, 10.0), (0.0, f64::INFINITY), (f64::NAN, 10.0)] {
            let bounds = BubbleBounds { thread_id: ID.into(), left, top: 0.0, right, bottom: 30.0 };
            assert!(!bounds.valid());
        }
    }

    #[test]
    fn every_visible_chat_keeps_its_hit_region_and_invalid_regions_use_no_slots() {
        let bounds: Vec<_> = (0..9).map(|i| BubbleBounds {
            thread_id: format!("01a23aef-6827-7303-8dd6-{:012x}", i),
            left: 10.0, top: i as f64 * 30.0, right: 240.0, bottom: (i + 1) as f64 * 30.0,
        }).collect();
        let mut incoming = vec![BubbleBounds { thread_id: "invalid".into(), ..bounds[0].clone() }];
        incoming.extend(bounds.clone());
        let installed = sanitize_bounds(incoming);
        assert_eq!(installed.len(), 7);
        for (i, expected) in bounds.iter().take(7).enumerate() {
            let hit = installed.iter().find(|b| b.contains(120.0, i as f64 * 30.0 + 15.0));
            assert_eq!(hit.map(|b| b.thread_id.as_str()), Some(expected.thread_id.as_str()));
        }
        assert!(!installed.iter().any(|b| b.contains(120.0, 225.0)));
        assert!(sanitize_bounds(Vec::new()).is_empty());
    }
}
