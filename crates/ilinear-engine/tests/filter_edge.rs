// Edge-case tests for the filter command, through the library entry point.
use ilinear_engine::run;
use serde_json::json;

fn go(filter: serde_json::Value, issues: serde_json::Value) -> String {
    run("filter", &json!({"filter": filter, "issues": issues}).to_string()).expect("ok")
}

#[test]
fn empty_issue_list_gives_empty_ids_even_for_bad_op() {
    assert_eq!(go(json!({"field":"a","op":"zzz"}), json!([])), r#"{"ids":[]}"#);
}

#[test]
fn unknown_op_is_bad_input() {
    let problem =
        run("filter", r#"{"filter":{"field":"a","op":"zzz"},"issues":[{"id":"a"}]}"#).unwrap_err();
    assert_eq!(problem.exit_code(), 1);
}

#[test]
fn and_wins_over_or_when_both_present() {
    let out =
        go(json!({"and":[{"field":"a","op":"eq","value":1}],"or":[]}), json!([{"id":"x","a":1}]));
    assert_eq!(out, r#"{"ids":["x"]}"#);
}

#[test]
fn and_short_circuits_before_a_bad_child() {
    let out = go(
        json!({"and":[{"field":"a","op":"eq","value":2},{"op":"bad"}]}),
        json!([{"id":"x","a":1}]),
    );
    assert_eq!(out, r#"{"ids":[]}"#);
}

#[test]
fn nested_arrays_equal_deeply() {
    let out = go(
        json!({"field":"a","op":"eq","value":[[1,2],[3]]}),
        json!([{"id":"x","a":[[1.0,2],[3]]}]),
    );
    assert_eq!(out, r#"{"ids":["x"]}"#);
}

#[test]
fn arrays_of_different_length_not_equal() {
    let out = go(json!({"field":"a","op":"eq","value":[1]}), json!([{"id":"x","a":[1,2]}]));
    assert_eq!(out, r#"{"ids":[]}"#);
}

#[test]
fn arrays_holding_objects_never_equal() {
    let out =
        go(json!({"field":"a","op":"eq","value":[{"k":1}]}), json!([{"id":"x","a":[{"k":1}]}]));
    assert_eq!(out, r#"{"ids":[]}"#);
}

#[test]
fn neq_of_objects_is_true() {
    let out = go(json!({"field":"a","op":"neq","value":{"k":1}}), json!([{"id":"x","a":{"k":1}}]));
    assert_eq!(out, r#"{"ids":["x"]}"#);
}

#[test]
fn null_vs_zero_and_empty_string_not_equal() {
    let out = go(
        json!({"field":"a","op":"eq","value":null}),
        json!([{"id":"x","a":0},{"id":"y","a":""},{"id":"z","a":false}]),
    );
    assert_eq!(out, r#"{"ids":[]}"#);
}

#[test]
fn negative_zero_equals_zero() {
    let out = go(json!({"field":"a","op":"eq","value":0}), json!([{"id":"x","a":-0.0}]));
    assert_eq!(out, r#"{"ids":["x"]}"#);
}

#[test]
fn huge_integers_compare_as_doubles() {
    let document = concat!(
        r#"{"filter":{"field":"a","op":"eq","value":18446744073709551615},"#,
        r#""issues":[{"id":"x","a":18446744073709551614}]}"#
    );
    assert_eq!(run("filter", document).unwrap(), r#"{"ids":["x"]}"#);
}

#[test]
fn lt_gt_on_null_and_missing_are_false() {
    let out = go(
        json!({"or":[{"field":"a","op":"lt","value":5},{"field":"a","op":"gt","value":-5}]}),
        json!([{"id":"x"},{"id":"y","a":null}]),
    );
    assert_eq!(out, r#"{"ids":[]}"#);
}

#[test]
fn equal_strings_are_neither_lt_nor_gt() {
    let out = go(
        json!({"or":[{"field":"a","op":"lt","value":"b"},{"field":"a","op":"gt","value":"b"}]}),
        json!([{"id":"x","a":"b"}]),
    );
    assert_eq!(out, r#"{"ids":[]}"#);
}

#[test]
fn prefix_string_is_less() {
    let out = go(json!({"field":"a","op":"lt","value":"abc"}), json!([{"id":"x","a":"ab"}]));
    assert_eq!(out, r#"{"ids":["x"]}"#);
}

#[test]
fn contains_non_string_needle_on_string_is_false() {
    let out = go(json!({"field":"a","op":"contains","value":1}), json!([{"id":"x","a":"a1"}]));
    assert_eq!(out, r#"{"ids":[]}"#);
}

#[test]
fn contains_on_number_or_missing_is_false() {
    let out =
        go(json!({"field":"a","op":"contains","value":""}), json!([{"id":"x","a":5},{"id":"y"}]));
    assert_eq!(out, r#"{"ids":[]}"#);
}

#[test]
fn contains_null_in_list() {
    let out = go(json!({"field":"a","op":"contains","value":null}), json!([{"id":"x","a":[null]}]));
    assert_eq!(out, r#"{"ids":["x"]}"#);
}

#[test]
fn in_with_empty_list_matches_nothing() {
    let out = go(json!({"field":"a","op":"in","value":[]}), json!([{"id":"x","a":1}]));
    assert_eq!(out, r#"{"ids":[]}"#);
}

#[test]
fn in_with_null_matches_missing() {
    let out = go(json!({"field":"a","op":"in","value":[null]}), json!([{"id":"x"}]));
    assert_eq!(out, r#"{"ids":["x"]}"#);
}

#[test]
fn matching_issue_without_id_is_bad_input() {
    let problem = run("filter", r#"{"filter":{"and":[]},"issues":[{"n":1}]}"#).unwrap_err();
    assert_eq!(problem.exit_code(), 1);
}

#[test]
fn non_matching_issue_without_id_is_ignored() {
    assert_eq!(go(json!({"or":[]}), json!([{"n":1}])), r#"{"ids":[]}"#);
}

#[test]
fn issues_not_a_list_is_bad_input() {
    let problem = run("filter", r#"{"filter":{"and":[]},"issues":{}}"#).unwrap_err();
    assert_eq!(problem.exit_code(), 1);
}

#[test]
fn and_null_is_bad_input() {
    let problem = run("filter", r#"{"filter":{"and":null},"issues":[{"id":"a"}]}"#).unwrap_err();
    assert_eq!(problem.exit_code(), 1);
}

#[test]
fn duplicate_ids_are_kept() {
    assert_eq!(go(json!({"and":[]}), json!([{"id":"a"},{"id":"a"}])), r#"{"ids":["a","a"]}"#);
}

#[test]
fn unicode_and_escape_ids_roundtrip() {
    assert_eq!(go(json!({"and":[]}), json!([{"id":"é\"\n🎉"}])), r#"{"ids":["é\"\n🎉"]}"#);
}

#[test]
fn same_call_twice_is_identical() {
    let filter = json!({"field":"a","op":"eq","value":1});
    let issues = json!([{"id":"x","a":1}]);
    assert_eq!(go(filter.clone(), issues.clone()), go(filter, issues));
}

#[test]
fn deep_nesting_does_not_crash() {
    let mut filter = json!({"and":[]});
    for _ in 0..100 {
        filter = json!({"and":[filter]});
    }
    assert_eq!(go(filter, json!([{"id":"a"}])), r#"{"ids":["a"]}"#);
}

#[test]
fn field_named_like_prototype_key_is_missing() {
    let out = go(json!({"field":"constructor","op":"eq","value":null}), json!([{"id":"a"}]));
    assert_eq!(out, r#"{"ids":["a"]}"#);
}
