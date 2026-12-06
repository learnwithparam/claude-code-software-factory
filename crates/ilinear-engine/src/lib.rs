//! The iLinear engine: fast Rust copies of TypeScript code that runs hot.
//! Each command takes one JSON document and gives back JSON text.
//! The TypeScript code stays the source of truth; `bun scripts/parity.ts` compares the two.
mod error;

pub use error::EngineError;
use serde_json::Value;

/// A command reads the parsed input and returns the JSON text to print.
type Handler = fn(&Value) -> Result<String, EngineError>;

/// Every command the engine knows. A port adds one line here.
const COMMANDS: &[(&str, Handler)] = &[];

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
    let document: Value = serde_json::from_str(input)
        .map_err(|problem| EngineError::BadInput(format!("stdin is not JSON: {problem}")))?;
    handler(&document)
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
    fn command_names_are_unique() {
        let mut names = command_names();
        let count = names.len();
        names.sort();
        names.dedup();
        assert_eq!(names.len(), count);
    }
}
