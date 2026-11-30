# W002 — Linnea Åkesson — clarification answers

**Question:** Did you adjust the camera's clock or time zone before the wedding?

## Known answer (main run)

```text
No, I did not change the camera clock. It was still on winter time.
```

Expected result: recorded as a clarification response with certainty `explicit`. The scene
specification records that the camera clock was not adjusted.

## Unknown answer (unknown-handling run)

```text
I do not remember.
```

Expected result: recorded as `unknown`. The scene keeps the camera-clock question unresolved.

Use one answer per testimony. To test both paths, create a second testimony for the same
witness or run the case twice.
