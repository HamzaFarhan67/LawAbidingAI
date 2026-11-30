# W001 — Nadia Haddad — clarification answers

**Question:** From where you stood on the terrace, how much of the path down to the jetty could you see?

## Known answer (main run)

```text
I could see the lit path down to the jetty, but the shore path along the water was hidden by the bank.
```

Expected result: recorded as a clarification response with certainty `explicit`. The scene
specification shows the terrace view of the lit path.

## Unknown answer (unknown-handling run)

```text
I could not see the path clearly from where I stood.
```

Expected result: recorded as `unknown`. The scene keeps the terrace view unknown and must not
turn it into a fact.

Use one answer per testimony. To test both paths, create a second testimony for the same
witness or run the case twice.
