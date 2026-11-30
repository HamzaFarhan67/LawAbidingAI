# W003 — Lovisa Wikström — clarification answers

**Question:** Where were you when you made the phone call to Simon?

## Known answer (main run)

```text
I was sitting on the bed in the bridal suite in the main house.
```

Expected result: recorded as a clarification response with certainty `explicit`. The scene
specification places the call in the bridal suite.

## Unknown answer (unknown-handling run)

```text
I prefer not to answer.
```

Expected result: recorded as `unknown`. The scene keeps the call location unknown.

Use one answer per testimony. To test both paths, create a second testimony for the same
witness or run the case twice.
