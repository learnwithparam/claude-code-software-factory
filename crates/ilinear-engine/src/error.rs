//! What can go wrong, in plain words, with the exit code for each.
use std::fmt;

#[derive(Debug, PartialEq, Eq)]
pub enum EngineError {
    /// No command was given on the command line.
    NoCommand,
    /// The command is not in the table (yet).
    UnknownCommand(String),
    /// The input was not JSON, or not the shape the command needs.
    BadInput(String),
}

impl EngineError {
    pub fn exit_code(&self) -> u8 {
        match self {
            EngineError::BadInput(_) => 1,
            EngineError::NoCommand | EngineError::UnknownCommand(_) => 2,
        }
    }
}

impl fmt::Display for EngineError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        let known = crate::command_names().join(", ");
        let known = if known.is_empty() { "none yet".to_string() } else { known };
        match self {
            EngineError::NoCommand => {
                write!(formatter, "usage: ilinear-engine <command>. Known commands: {known}")
            }
            EngineError::UnknownCommand(name) => {
                write!(formatter, "unknown command `{name}`. Known commands: {known}")
            }
            EngineError::BadInput(detail) => write!(formatter, "bad input: {detail}"),
        }
    }
}
