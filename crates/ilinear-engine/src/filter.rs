//! The `filter` command: a port of packages/filter/src/index.ts.
//! Input is `{"filter": <Filter>, "issues": [<Issue>...]}`; output is `{"ids":[...]}`.
//! Every rule is spelled out in the comment at the top of the TypeScript file.
use serde_json::{Map, Value};

use crate::EngineError;

fn bad(detail: &str) -> EngineError {
    EngineError::BadInput(detail.to_string())
}

/// Run the filter over every issue and print the matching ids, in input order.
pub fn command(document: &Value) -> Result<String, EngineError> {
    let filter = document.get("filter").ok_or_else(|| bad("`filter` is missing"))?;
    let issues = document
        .get("issues")
        .and_then(Value::as_array)
        .ok_or_else(|| bad("`issues` must be a list"))?;
    let mut ids = Vec::new();
    for issue in issues {
        let fields = issue.as_object().ok_or_else(|| bad("an issue must be an object"))?;
        if evaluate(filter, fields)? {
            let id = fields.get("id").and_then(Value::as_str);
            ids.push(id.ok_or_else(|| bad("an issue needs a string `id`"))?);
        }
    }
    Ok(serde_json::json!({ "ids": ids }).to_string())
}

fn evaluate(filter: &Value, issue: &Map<String, Value>) -> Result<bool, EngineError> {
    let node = filter.as_object().ok_or_else(|| bad("a filter must be an object"))?;
    if let Some(children) = node.get("and") {
        for child in children_of(children)? {
            if !evaluate(child, issue)? {
                return Ok(false);
            }
        }
        return Ok(true);
    }
    if let Some(children) = node.get("or") {
        for child in children_of(children)? {
            if evaluate(child, issue)? {
                return Ok(true);
            }
        }
        return Ok(false);
    }
    check_field(node, issue)
}

fn children_of(value: &Value) -> Result<&Vec<Value>, EngineError> {
    value.as_array().ok_or_else(|| bad("`and` and `or` must hold a list"))
}

fn check_field(
    check: &Map<String, Value>,
    issue: &Map<String, Value>,
) -> Result<bool, EngineError> {
    let field = check
        .get("field")
        .and_then(Value::as_str)
        .ok_or_else(|| bad("a field check needs a string `field`"))?;
    let operator = check
        .get("op")
        .and_then(Value::as_str)
        .ok_or_else(|| bad("a field check needs a string `op`"))?;
    let actual = issue.get(field).unwrap_or(&Value::Null);
    let expected = check.get("value").unwrap_or(&Value::Null);
    match operator {
        "eq" => Ok(equal(actual, expected)),
        "neq" => Ok(!equal(actual, expected)),
        "in" => Ok(expected
            .as_array()
            .is_some_and(|items| items.iter().any(|item| equal(actual, item)))),
        "gt" => Ok(is_ordered(expected, actual)),
        "lt" => Ok(is_ordered(actual, expected)),
        "contains" => Ok(contains(actual, expected)),
        other => Err(bad(&format!("unknown op `{other}`"))),
    }
}

fn equal(left: &Value, right: &Value) -> bool {
    match (left, right) {
        (Value::Array(left_items), Value::Array(right_items)) => {
            left_items.len() == right_items.len()
                && left_items.iter().zip(right_items).all(|(a, b)| equal(a, b))
        }
        (Value::Object(_), _) | (_, Value::Object(_)) => false,
        (Value::Null, Value::Null) => true,
        (Value::Bool(a), Value::Bool(b)) => a == b,
        (Value::Number(a), Value::Number(b)) => a.as_f64() == b.as_f64(),
        (Value::String(a), Value::String(b)) => a == b,
        _ => false,
    }
}

/// True when smaller < larger, for two numbers or two strings only.
fn is_ordered(smaller: &Value, larger: &Value) -> bool {
    match (smaller, larger) {
        (Value::Number(a), Value::Number(b)) => a.as_f64() < b.as_f64(),
        (Value::String(a), Value::String(b)) => a.encode_utf16().lt(b.encode_utf16()),
        _ => false,
    }
}

fn contains(actual: &Value, expected: &Value) -> bool {
    match actual {
        Value::String(text) => expected.as_str().is_some_and(|part| text.contains(part)),
        Value::Array(items) => items.iter().any(|item| equal(item, expected)),
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn ids(filter: Value, issues: Value) -> String {
        command(&json!({ "filter": filter, "issues": issues })).expect("valid input")
    }

    #[test]
    fn one_and_one_point_zero_are_equal() {
        let out = ids(json!({"field":"n","op":"eq","value":1.0}), json!([{"id":"a","n":1}]));
        assert_eq!(out, r#"{"ids":["a"]}"#);
    }

    #[test]
    fn a_missing_field_equals_null() {
        let out = ids(json!({"field":"x","op":"eq","value":null}), json!([{"id":"a"}]));
        assert_eq!(out, r#"{"ids":["a"]}"#);
    }

    #[test]
    fn an_object_equals_nothing() {
        let out =
            ids(json!({"field":"x","op":"eq","value":{"a":1}}), json!([{"id":"a","x":{"a":1}}]));
        assert_eq!(out, r#"{"ids":[]}"#);
    }

    #[test]
    fn strings_order_by_utf16_not_utf8() {
        let out = ids(json!({"field":"t","op":"lt","value":"ｱ"}), json!([{"id":"a","t":"🎉"}]));
        assert_eq!(out, r#"{"ids":["a"]}"#);
    }

    #[test]
    fn gt_on_mixed_types_is_false() {
        let out = ids(json!({"field":"t","op":"gt","value":1}), json!([{"id":"a","t":"x"}]));
        assert_eq!(out, r#"{"ids":[]}"#);
    }

    #[test]
    fn contains_is_case_sensitive_and_empty_is_in_everything() {
        let upper =
            ids(json!({"field":"t","op":"contains","value":"Fix"}), json!([{"id":"a","t":"fix"}]));
        assert_eq!(upper, r#"{"ids":[]}"#);
        let empty =
            ids(json!({"field":"t","op":"contains","value":""}), json!([{"id":"a","t":"fix"}]));
        assert_eq!(empty, r#"{"ids":["a"]}"#);
    }

    #[test]
    fn contains_on_a_list_checks_membership() {
        let out = ids(
            json!({"field":"l","op":"contains","value":"bug"}),
            json!([{"id":"a","l":["bug"]}]),
        );
        assert_eq!(out, r#"{"ids":["a"]}"#);
    }

    #[test]
    fn in_needs_a_list_value() {
        let out = ids(json!({"field":"s","op":"in","value":"x"}), json!([{"id":"a","s":"x"}]));
        assert_eq!(out, r#"{"ids":[]}"#);
    }

    #[test]
    fn an_empty_and_matches_and_an_empty_or_does_not() {
        let issues = json!([{"id":"a"}]);
        assert_eq!(ids(json!({"and":[]}), issues.clone()), r#"{"ids":["a"]}"#);
        assert_eq!(ids(json!({"or":[]}), issues), r#"{"ids":[]}"#);
    }

    #[test]
    fn a_filter_that_is_not_an_object_is_bad_input() {
        let problem = command(&json!({"filter": 3, "issues": [{"id": "a"}]})).unwrap_err();
        assert_eq!(problem.exit_code(), 1);
    }
}
