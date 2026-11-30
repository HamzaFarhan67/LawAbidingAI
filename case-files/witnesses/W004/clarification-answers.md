# W004 — Mattias Holm — clarification answers

**Question:** When the cake was cut, where on the dance floor were you standing?

## Known answer (main run)

```text
I was near the bride's cousins at the edge of the dance floor.
```

Expected result: recorded as a clarification response with certainty `explicit`. The scene
specification places him at the edge of the dance floor.

## Unknown answer (unknown-handling run)

```text
I do not remember.
```

Expected result: recorded as `unknown`. The scene keeps his exact position unknown.

Use one answer per testimony. To test both paths, create a second testimony for the same
witness or run the case twice.
