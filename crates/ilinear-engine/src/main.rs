// ilinear-engine <command>: reads one JSON document on stdin, prints JSON on stdout.
// Exit codes: 0 done, 1 the input was not right, 2 no such command.
use std::io::Read;
use std::process::ExitCode;

use ilinear_engine::{EngineError, command_names, run};

fn main() -> ExitCode {
    let Some(command) = std::env::args().nth(1) else {
        return fail(&EngineError::NoCommand);
    };
    if command == "commands" {
        let names = serde_json::json!({ "commands": command_names() });
        println!("{names}");
        return ExitCode::SUCCESS;
    }
    let mut input = String::new();
    if let Err(problem) = std::io::stdin().read_to_string(&mut input) {
        return fail(&EngineError::BadInput(format!("could not read stdin: {problem}")));
    }
    match run(&command, &input) {
        Ok(output) => {
            println!("{output}");
            ExitCode::SUCCESS
        }
        Err(problem) => fail(&problem),
    }
}

fn fail(problem: &EngineError) -> ExitCode {
    eprintln!("{problem}");
    ExitCode::from(problem.exit_code())
}
