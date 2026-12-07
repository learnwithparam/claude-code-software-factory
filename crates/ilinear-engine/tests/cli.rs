// Runs the real binary: stdin in, stdout and exit code out.
use std::io::Write;
use std::process::{Command, Stdio};

struct Outcome {
    code: i32,
    stdout: String,
    stderr: String,
}

fn engine(arguments: &[&str], stdin: &str) -> Outcome {
    let mut child = Command::new(env!("CARGO_BIN_EXE_ilinear-engine"))
        .args(arguments)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .expect("the binary starts");
    let mut pipe = child.stdin.take().expect("stdin is piped");
    pipe.write_all(stdin.as_bytes()).expect("stdin takes the input");
    drop(pipe);
    let output = child.wait_with_output().expect("the binary finishes");
    Outcome {
        code: output.status.code().unwrap_or(-1),
        stdout: String::from_utf8_lossy(&output.stdout).into_owned(),
        stderr: String::from_utf8_lossy(&output.stderr).into_owned(),
    }
}

#[test]
fn an_unknown_command_exits_2_with_a_plain_message() {
    let outcome = engine(&["nope"], "{}");
    assert_eq!(outcome.code, 2);
    assert!(outcome.stderr.starts_with("unknown command `nope`"), "{}", outcome.stderr);
    assert_eq!(outcome.stdout, "");
}

#[test]
fn no_command_exits_2_with_usage() {
    let outcome = engine(&[], "");
    assert_eq!(outcome.code, 2);
    assert!(outcome.stderr.starts_with("usage: ilinear-engine <command>"), "{}", outcome.stderr);
}

#[test]
fn filter_prints_the_matching_ids_in_order() {
    let input = concat!(
        r#"{"filter":{"field":"state","op":"eq","value":"done"},"#,
        r#""issues":[{"id":"a","state":"done"},{"id":"b","state":"todo"},"#,
        r#"{"id":"c","state":"done"}]}"#
    );
    let outcome = engine(&["filter"], input);
    assert_eq!(outcome.code, 0, "{}", outcome.stderr);
    assert_eq!(outcome.stdout, "{\"ids\":[\"a\",\"c\"]}\n");
}

#[test]
fn filter_without_a_filter_exits_1() {
    let outcome = engine(&["filter"], r#"{"issues":[]}"#);
    assert_eq!(outcome.code, 1);
    assert!(outcome.stderr.starts_with("bad input:"), "{}", outcome.stderr);
}

#[test]
fn filter_takes_a_filter_nested_near_the_depth_limit() {
    let levels = 495;
    let filter = format!("{}{}", r#"{"and":["#.repeat(levels), "]}".repeat(levels));
    let input = format!(r#"{{"filter":{filter},"issues":[{{"id":"a"}}]}}"#);
    let outcome = engine(&["filter"], &input);
    assert_eq!(outcome.code, 0, "{}", outcome.stderr);
    assert_eq!(outcome.stdout, "{\"ids\":[\"a\"]}\n");
}

#[test]
fn filter_nested_past_the_depth_limit_exits_1() {
    let levels = 600;
    let filter = format!("{}{}", r#"{"and":["#.repeat(levels), "]}".repeat(levels));
    let input = format!(r#"{{"filter":{filter},"issues":[{{"id":"a"}}]}}"#);
    let outcome = engine(&["filter"], &input);
    assert_eq!(outcome.code, 1);
    assert!(outcome.stderr.starts_with("bad input:"), "{}", outcome.stderr);
}

#[test]
fn commands_prints_the_table_as_json() {
    let outcome = engine(&["commands"], "");
    assert_eq!(outcome.code, 0);
    let listed: serde_json::Value = serde_json::from_str(&outcome.stdout).expect("stdout is JSON");
    assert!(listed["commands"].is_array(), "{}", outcome.stdout);
}
