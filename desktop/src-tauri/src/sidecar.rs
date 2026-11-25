//! The backend bundled with the app (US-25): `backend.exe` (backend/sidecar.py, built by
//! backend/scripts/build_sidecar.py, `externalBin` in tauri.conf.json, copied next to the app's
//! exe). Started at start-up on 127.0.0.1:8000, the extension's default backend address, so the
//! extension's grammar features and notebook sync work while the app runs. Its data is in the
//! app data folder (backend.db); its output goes to backend.log in the app log folder.
//!
//! It runs in a Windows job object that kills it (and the process it starts: a PyInstaller
//! one-file exe is a launcher plus the real Python process) when the app exits, even on a crash.
//! When a backend already answers on the port (`uv run uvicorn` while developing), it is used.
use serde::Serialize;
use std::io::{Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager, Runtime, State};

pub const PORT: u16 = 8000;
/// The one-file exe unpacks itself on every start: 17–20 s on the test machine (US-25 notes).
/// Past this the Settings tab says it failed, but the app keeps waiting: a slow machine or an
/// antivirus scan of the 178 MB exe can take longer, and the extension can use it once it answers.
const START_TIMEOUT: Duration = Duration::from_secs(90);
const POLL: Duration = Duration::from_millis(500);
/// Origins of the app's windows (release build, `tauri dev`), allowed by the backend's CORS
/// together with its usual ones (frontend dev server). Extension pages are allowed by
/// `cors_origin_regex` in backend/app/core/config.py.
const CORS_ORIGINS: &[&str] = &[
    "http://tauri.localhost",
    "http://localhost:1420",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
];

/// What the Settings tab shows (desktop/src/backend-status.ts).
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase", tag = "state")]
pub enum BackendStatus {
    /// backend.exe was started and is not answering yet.
    Starting,
    /// Answering on `url`; `bundled`: false when it is a backend this app did not start.
    Running { url: String, bundled: bool },
    /// Something that is not the backend holds the port.
    PortTaken { port: u16 },
    Failed { message: String },
}

pub struct SidecarState(Mutex<BackendStatus>);

impl Default for SidecarState {
    fn default() -> Self {
        SidecarState(Mutex::new(BackendStatus::Starting))
    }
}

#[tauri::command]
pub fn backend_status(state: State<'_, SidecarState>) -> BackendStatus {
    state.0.lock().unwrap().clone()
}

pub fn url() -> String {
    format!("http://127.0.0.1:{PORT}")
}

/// SQLAlchemy URL of an SQLite file (backend/app/core/config.py `database_url`).
pub fn database_url(file: &Path) -> String {
    format!("sqlite:///{}", file.to_string_lossy().replace('\\', "/"))
}

/// Value of CORS_ORIGINS for the backend: a JSON list (`parse_cors_origins` in config.py).
pub fn cors_origins() -> String {
    serde_json::to_string(CORS_ORIGINS).expect("a list of strings")
}

/// An HTTP answer of `GET /api/health` from our backend: status 200 and its JSON body.
pub fn is_backend_health(response: &str) -> bool {
    let ok_status = response
        .lines()
        .next()
        .is_some_and(|line| line.starts_with("HTTP/1.") && line.split_whitespace().nth(1) == Some("200"));
    let body = response.split_once("\r\n\r\n").map_or("", |(_, body)| body);
    ok_status && body.contains("\"status\"") && body.contains("\"llm_provider\"")
}

enum Probe {
    /// Nothing listens on the port.
    Free,
    Backend,
    /// Something listens but does not answer like the backend.
    Other,
}

/// One `GET /api/health` over a plain TCP connection (no HTTP client crate for one request).
fn probe() -> Probe {
    let addr = SocketAddr::from(([127, 0, 0, 1], PORT));
    let Ok(mut stream) = TcpStream::connect_timeout(&addr, Duration::from_millis(500)) else {
        return Probe::Free;
    };
    let _ = stream.set_read_timeout(Some(Duration::from_secs(3)));
    let request = format!("GET /api/health HTTP/1.0\r\nHost: 127.0.0.1:{PORT}\r\nConnection: close\r\n\r\n");
    if stream.write_all(request.as_bytes()).is_err() {
        return Probe::Other;
    }
    let mut response = Vec::new();
    let _ = stream.take(64 * 1024).read_to_end(&mut response);
    if is_backend_health(&String::from_utf8_lossy(&response)) { Probe::Backend } else { Probe::Other }
}

fn set<R: Runtime>(app: &AppHandle<R>, status: BackendStatus) {
    *app.state::<SidecarState>().0.lock().unwrap() = status;
}

/// Next to the app's exe, where Tauri puts `externalBin` (without the target triple).
fn binary() -> std::io::Result<PathBuf> {
    let exe = std::env::current_exe()?;
    Ok(exe.with_file_name(if cfg!(windows) { "backend.exe" } else { "backend" }))
}

/// Starts the backend (or finds one already running), off the main thread; the status is
/// updated as it goes.
pub fn start<R: Runtime>(app: &AppHandle<R>) {
    let app = app.clone();
    std::thread::spawn(move || {
        let status = run(&app).unwrap_or_else(|message| BackendStatus::Failed { message });
        if let BackendStatus::Failed { message } = &status {
            eprintln!("backend: {message}");
        }
        set(&app, status);
    });
}

fn run<R: Runtime>(app: &AppHandle<R>) -> Result<BackendStatus, String> {
    match probe() {
        Probe::Backend => return Ok(BackendStatus::Running { url: url(), bundled: false }),
        Probe::Other => return Ok(BackendStatus::PortTaken { port: PORT }),
        Probe::Free => {}
    }
    let paths = app.path();
    let data = paths.app_data_dir().map_err(|e| e.to_string())?;
    let logs = paths.app_log_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&data).map_err(|e| format!("{}: {e}", data.display()))?;
    std::fs::create_dir_all(&logs).map_err(|e| format!("{}: {e}", logs.display()))?;
    let exe = binary().map_err(|e| e.to_string())?;
    if !exe.exists() {
        return Err(format!("{} is missing (build it: backend/scripts/build_sidecar.py)", exe.display()));
    }
    let log = std::fs::File::create(logs.join("backend.log")).map_err(|e| e.to_string())?;
    let log_err = log.try_clone().map_err(|e| e.to_string())?;

    let mut command = std::process::Command::new(&exe);
    command
        .current_dir(&data) // no stray .env from another folder
        .env("TC_BACKEND_PORT", PORT.to_string())
        .env("DATABASE_URL", database_url(&data.join("backend.db")))
        // Caches next to the uploads (data\uploads, from current_dir), not in the temporary
        // folder backend.exe unpacks into, which is emptied on exit (US-26).
        .env("DATA_DIR", data.join("data"))
        .env("CORS_ORIGINS", cors_origins())
        .env("LLM_PROVIDER", "mock") // AI stays off (AGENTS.md, invariant 6)
        .env("DEBUG", "false")
        .stdin(std::process::Stdio::null())
        .stdout(log)
        .stderr(log_err);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }
    let mut child = command.spawn().map_err(|e| format!("{}: {e}", exe.display()))?;
    #[cfg(windows)]
    if let Err(e) = win::kill_with_app(&child) {
        // Outside the job it would outlive the app and keep the port.
        let _ = child.kill();
        return Err(format!("job object: {e}"));
    }

    let start = Instant::now();
    let mut late = false;
    loop {
        if let Ok(Some(exit)) = child.try_wait() {
            return Err(format!("backend.exe stopped ({exit}); see {}", logs.join("backend.log").display()));
        }
        if let Probe::Backend = probe() {
            return Ok(BackendStatus::Running { url: url(), bundled: true });
        }
        if !late && start.elapsed() > START_TIMEOUT {
            late = true;
            let message = format!("no answer after {} s, still waiting", START_TIMEOUT.as_secs());
            eprintln!("backend: {message}");
            set(app, BackendStatus::Failed { message });
        }
        std::thread::sleep(POLL);
    }
}

#[cfg(windows)]
mod win {
    use std::os::windows::io::AsRawHandle;
    use windows::Win32::Foundation::HANDLE;
    use windows::Win32::System::JobObjects::{
        AssignProcessToJobObject, CreateJobObjectW, JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE, JOBOBJECT_EXTENDED_LIMIT_INFORMATION,
        JobObjectExtendedLimitInformation, SetInformationJobObject,
    };

    /// Puts `child` in a new job that ends with this process: the job handle is never closed,
    /// so Windows closes it when the app exits (normally or not) and kills every process in it.
    /// Processes the child starts later join the job too.
    pub fn kill_with_app(child: &std::process::Child) -> windows::core::Result<()> {
        unsafe {
            let job = CreateJobObjectW(None, None)?;
            let mut limits = JOBOBJECT_EXTENDED_LIMIT_INFORMATION::default();
            limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
            SetInformationJobObject(
                job,
                JobObjectExtendedLimitInformation,
                &limits as *const _ as *const core::ffi::c_void,
                std::mem::size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
            )?;
            AssignProcessToJobObject(job, HANDLE(child.as_raw_handle()))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sqlite_url_of_a_windows_path() {
        let path = Path::new(r"C:\Users\Lê Văn\AppData\Roaming\com.textchecker.desktop\backend.db");
        assert_eq!(database_url(path), "sqlite:///C:/Users/Lê Văn/AppData/Roaming/com.textchecker.desktop/backend.db");
    }

    #[test]
    fn cors_origins_are_a_json_list_with_the_app_windows() {
        let list: Vec<String> = serde_json::from_str(&cors_origins()).unwrap();
        assert!(list.contains(&"http://tauri.localhost".to_string()));
        assert!(list.contains(&"http://localhost:5173".to_string()));
    }

    #[test]
    fn recognises_the_backend_health_answer() {
        let ok = "HTTP/1.1 200 OK\r\ncontent-type: application/json\r\n\r\n{\"status\":\"healthy\",\"llm_provider\":\"mock\"}";
        assert!(is_backend_health(ok));
        assert!(!is_backend_health("HTTP/1.1 404 Not Found\r\n\r\n{\"detail\":\"Not Found\"}"));
        assert!(!is_backend_health("HTTP/1.1 200 OK\r\n\r\n<html>another server</html>"));
        assert!(!is_backend_health(""));
    }

    #[test]
    fn status_as_the_page_reads_it() {
        let running = serde_json::to_value(BackendStatus::Running { url: url(), bundled: true }).unwrap();
        assert_eq!(running, serde_json::json!({ "state": "running", "url": "http://127.0.0.1:8000", "bundled": true }));
        let taken = serde_json::to_value(BackendStatus::PortTaken { port: 8000 }).unwrap();
        assert_eq!(taken, serde_json::json!({ "state": "portTaken", "port": 8000 }));
    }
}
