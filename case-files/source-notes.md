# Source notes and fictionalisation

## Source

This test case is adapted from the fictional murder-mystery game **For Better, For Worse — A
Murder Case in Three Envelopes**. The supplied PDF is a 45-page case file containing a cast
list, a document list, a timeline worksheet, three envelopes of documents and hints. The
material here extracts the witness accounts and the evidence needed to test LawAbidingAI.

The game's solution file is not part of the supplied PDF. The tester's answer key in
[`solution-notes.md`](solution-notes.md) is reconstructed from the case material and the
hints. It is not app output and is not a finding by the application.

## What is fictional

Everything in this folder is fictional:

- The people, their relationships and their accounts.
- Lövnäs gård, Vallby, Eskilstuna and every location.
- Sörmlands Catering, Lind Fastighetsutveckling, Ankarliv and every company.
- Every transcript, text message, call log, photograph, till entry, coffee-machine log,
  forensic report and document.
- The specific times, amounts and physical details.

No real person is represented, and no claim is made about any real case or about any
person's guilt, credibility or the truth of any account.

## How the material is used

- The six witness transcripts are extracted from the police interviews and the law firm's
  material. They are edited only to read as first-person accounts and to fit the two-minute
  intake flow. The substance, times and quoted phrases are preserved.
- The mock analysis, clarification, scene and event fixtures are written to match those
  transcripts so the deterministic demo is coherent.
- Reference images are generated diagrams, not photographs of any real place.
- The WAV files are synthesized readings of the transcripts using the operating system's
  built-in speech synthesis. They contain no recordings of real people.

## What the app must not do

The app does not decide what happened. It organises what each witness described, keeps the
accounts separate, and labels conflicts and uncertainty. Generated scene specifications and
videos are illustrative and must not be presented as reconstructions or footage. The
answer key in `solution-notes.md` is for the human tester only.
