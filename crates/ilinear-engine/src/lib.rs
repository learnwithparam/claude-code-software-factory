//! The iLinear engine: fast Rust copies of TypeScript code that runs hot.
//! Each command takes one JSON document and gives back JSON text.
//! The TypeScript code stays the source of truth; `bun scripts/parity.ts` compares the two.
mod error;
mod filter;

pub use error::EngineError;
use serde::Deserialize;
use serde_json::Value;

/// A command reads the parsed input and returns the JSON text to print.
type Handler = fn(&Value) -> Result<String, EngineError>;

/// Every command the engine knows. A port adds one line here.
const COMMANDS: &[(&str, Handler)] = &[("filter", filter::command)];

/// The names of the commands this build supports, in table order.
pub fn command_names() -> Vec<&'static str> {
    COMMANDS.iter().map(|(name, _)| *name).collect()
}

/// Run one command on one JSON document.
pub fn run(command: &str, input: &str) -> Result<String, EngineError> {
    let handler = COMMANDS
        .iter()
        .find(|(name, _)| *name == command)
        .map(|(_, handler)| *handler)
        .ok_or_else(|| EngineError::UnknownCommand(command.to_string()))?;
    let depth = nesting_depth(input);
    if depth > MAX_DEPTH {
        return Err(EngineError::BadInput(format!(
            "stdin nests {depth} levels deep; the most is {MAX_DEPTH}"
        )));
    }
    let mut deserializer = serde_json::Deserializer::from_str(input);
    deserializer.disable_recursion_limit();
    let not_json = |problem| EngineError::BadInput(format!("stdin is not JSON: {problem}"));
    let document = Value::deserialize(&mut deserializer).map_err(not_json)?;
    deserializer.end().map_err(not_json)?;
    handler(&document)
}

/// How deep a document may nest. serde_json's own limit is 128, which is lower than
/// what JSON.parse takes; this one still keeps the stack safe for the recursive code.
const MAX_DEPTH: usize = 1000;

/// The deepest run of open `[` and `{`, skipping any inside strings.
fn nesting_depth(input: &str) -> usize {
    let (mut depth, mut deepest) = (0usize, 0usize);
    let (mut in_string, mut escaped) = (false, false);
    for byte in input.bytes() {
        if in_string {
            match byte {
                _ if escaped => escaped = false,
                b'\\' => escaped = true,
                b'"' => in_string = false,
                _ => {}
            }
            continue;
        }
        match byte {
            b'"' => in_string = true,
            b'[' | b'{' => {
                depth += 1;
                deepest = deepest.max(depth);
            }
            b']' | b'}' => depth = depth.saturating_sub(1),
            _ => {}
        }
    }
    deepest
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_unknown_command_names_itself() {
        let problem = run("nope", "{}").unwrap_err();
        assert_eq!(problem, EngineError::UnknownCommand("nope".to_string()));
        assert_eq!(problem.exit_code(), 2);
        assert!(problem.to_string().starts_with("unknown command `nope`"));
    }

    #[test]
    fn nesting_depth_skips_brackets_in_strings() {
        assert_eq!(nesting_depth(r#"{"a":["[[{\"",{}]}"#), 3);
    }

    #[test]
    fn too_deep_a_document_is_bad_input() {
        let input = format!("{}{}", "[".repeat(MAX_DEPTH + 1), "]".repeat(MAX_DEPTH + 1));
        assert_eq!(run("filter", &input).unwrap_err().exit_code(), 1);
    }

    #[test]
    fn command_names_are_unique() {
        let mut names = command_names();
        let count = names.len();
        names.sort();
        names.dedup();
        assert_eq!(names.len(), count);
    }
}
