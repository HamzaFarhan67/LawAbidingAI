# Riverside Gallery — After-Hours Theft

## Status

Fictional test case. Not a real incident. See [`source-notes.md`](source-notes.md).

## Summary

A small city gallery is closing for the evening when two men arrive at the staff entrance.
One claims to be with the police. The guards are restrained while the men move through the
galleries. A passerby sees two men load a flat object into a car and drive away.

The accounts agree on the broad shape of the incident but differ on clothing, vehicle,
direction and the number of people involved. That makes the case useful for testing
corroboration, conflict and uncertainty handling without deciding which account is correct.

## Witnesses

| ID | Display name | Vantage point | Account highlights |
|---|---|---|---|
| W001 | Front desk guard | Inside, at the front desk near the staff entrance | Two men in dark jackets; one claims police; guard escorted to back office; wrists taped; did not see departure or vehicle |
| W002 | East gallery guard | Inside, east gallery near the loading door | Two men in dark police-style uniforms and caps; one has a radio; hands tied; vehicle heard leaving toward the river; thinks light-coloured van |
| W003 | Passerby | Across the street | Two men in dark clothes; carrying a flat object; loaded into a dark car; drove toward the main road; possible third person; faces not seen |

## Expected tensions

These are intentional and should be preserved, not resolved:

- **Appearance conflict:** dark jackets (W001) vs dark police-style uniforms and caps (W002).
- **Vehicle conflict:** unknown (W001) vs light-coloured van (W002, uncertain) vs dark car
  (W003).
- **Direction conflict:** toward the river (W002) vs toward the main road (W003).
- **Number conflict / uncertainty:** two men (W001, W002) vs possible third person (W003).
- **Observation gap:** W001 did not see the departure; W003 did not see faces.
- **Corroboration:** two men, a vehicle, and an object or artwork being moved.

## Testing goals

1. Intake with pasted transcript and with uploaded audio.
2. Transcription status, immutable original transcript, correction versions.
3. Analysis output that separates explicit, uncertain and unknown attributes.
4. One neutral scene question per witness, with known and unknown answer paths.
5. Scene specification versioning with source and certainty on every attribute.
6. Reference images used as environment/context, never as proof of the incident.
7. Viewer read-only access with backend-enforced permissions.
8. Prepared material for later timeline correlation and comparison.
