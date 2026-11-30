"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorNote,
  Field,
  Notice,
  Spinner,
  inputClass,
} from "@/components/ui/primitives";
import { ApiError, apiFetch } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useRecorder } from "@/lib/useRecorder";
import type { CaseSummary, MediaAsset, Testimony, Witness } from "@/types/api";

const SHOP_SAMPLE_TRANSCRIPTS: Record<string, string> = {
  W001:
    "I was standing outside the shop when a dark car pulled up near the entrance. A man got out and started arguing with another man who was already there. After a while the first man hit him, then ran off towards the north end of the street.",
  W002:
    "I was across the road from the shop. A car arrived and two men were shouting at each other. I saw one of them push the other, and then the man in the dark jacket walked away east. I did not see the car leave.",
};

const WEDDING_SAMPLE_TRANSCRIPTS: Record<string, string> = {
  W001:
    "I work with Sara at Mälarsjukhuset. I was going home early, so just before half past ten I went out onto the terrace to have a smoke and book a taxi. Jonas came out of the barn with a drink in his hand and stood at the railing a little way from me, looking out over the lake. After a few minutes, just after half past ten, he went down the path. He was alone. He did not say anything and he looked determined. A few minutes later I heard someone shout 'You promised!' down by the lake. It echoed across the water, so I could not hear who it was, not even whether it was a man or a woman. Straight after that I booked the taxi, the app says 22:39. I went back in about quarter to eleven to get my cardigan, but Sara was in the middle of the cake, so I just waved. The taxi came at five to eleven and I went home. I did not see anyone come up from the lake while I was standing there.",
  W002:
    "I was the wedding photographer. My usual camera was in for servicing, so I used my backup body. I bought it in February and it has mostly been sitting in my bag. It has no GPS and I have never connected it to my phone or my computer. The timestamps come straight from the camera and I have not changed anything. The last time I saw Jonas he was standing with Mattias at the bar. That is photo 0611, 21:20. They did not look happy. When it was time to cut the cake everyone was looking for him. Sara was so upset. I took the pictures anyway. The cake pictures are 0640 to 0653. I also have a photo of Mattias alone at the bar at 21:54, and another at 22:05 with a rose on his lapel. I also have a photo of Sara and Mattias dancing on a packed floor at 22:31.",
  W003:
    "After dinner I spoke to Jonas on the terrace steps. In April, on Sara's birthday, he tried to kiss me in the hall. I told him he had to tell Sara before the wedding, and he promised. After dinner I said either he tells her tonight, or I will. He just laughed. He said I was drunk. I had had one glass of wine. I went inside for the first dance. Then the cake. I held the plates for Sara. Jonas never came. I said the cake was cut at half past ten, but I was not looking at the time. After the cake, maybe around eleven, I carried the box of spare roses up to the bridal suite. There was only one rose left in it. I sat in the suite and rang Simon, my boyfriend. I was so angry. I have not been down to the lake all evening, not once. I wrote to Moa that I was not going to let him get away with this. I meant that Sara would find out, not this.",
  W004:
    "I have known Jonas since we were seven. He was my best friend. Photo 0611 shows the two of us at the bar, talking about my speech. I had said too much in my speech. I thought he had gone to the toilet. When the cake was cut I was on the dance floor. I am not really one for cake, and I had promised the bride's cousins a dance. I did not go outside after dinner, not even for a smoke. I have given up. My buttonhole rose has been on my jacket all evening. I do not know the waiter Kevin Larsson.",
  W005:
    "I was working at the bar, mostly. I took coffee out at the cake. You swipe your staff card in the till when you ring something up; mine is number 07. At quarter past one I was carrying empties to the bin by the path. I saw something pale in the water by the jetty and went down. It was Jonas Lind. I tried to get him out; he was so heavy. I could not get him out, so I rang 112. I had not been down to the jetty earlier. I swapped shifts to work here. That is private. I do not want to answer whether I knew Jonas Lind.",
  W006:
    "Jonas disappeared after he had been talking to Mattias at the bar. Then Fredrik called everyone in for the cake and I looked for him everywhere. Inside the barn, in the toilets, in the hall. In the end I cut it myself, with Lovisa and Dad next to me. Dad gave a little speech to save the mood. I have no idea what time it was. It was after the first dance. Lovisa and Jonas never got on; there is nothing strange about that. When I found Mattias after the cake he was completely pale. He said he had been feeling sick. He was so kind, he danced with me and said Jonas was probably sitting having a drink with some friends and would turn up. I wanted to believe that.",
};

function RecordingPreview({ blob }: { blob: Blob }) {
  const url = useMemo(() => URL.createObjectURL(blob), [blob]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return (
    <audio controls src={url} className="w-full">
      Your browser cannot play this recording.
    </audio>
  );
}

const FIXTURE_SCENARIOS = [
  { value: "auto", label: "Auto (by case title and witness)" },
  { value: "wedding-w1", label: "For Better, For Worse — W001 Nadia Haddad" },
  { value: "wedding-w2", label: "For Better, For Worse — W002 Linnea Åkesson" },
  { value: "wedding-w3", label: "For Better, For Worse — W003 Lovisa Wikström" },
  { value: "wedding-w4", label: "For Better, For Worse — W004 Mattias Holm" },
  { value: "wedding-w5", label: "For Better, For Worse — W005 Kevin Larsson" },
  { value: "wedding-w6", label: "For Better, For Worse — W006 Sara Wikström" },
  { value: "gallery-w1", label: "Riverside Gallery — W001 front desk guard" },
  { value: "gallery-w2", label: "Riverside Gallery — W002 east gallery guard" },
  { value: "gallery-w3", label: "Riverside Gallery — W003 passerby" },
  { value: "shop-w1", label: "Shop forecourt — W001" },
  { value: "shop-w2", label: "Shop forecourt — W002" },
  { value: "shop-missing-direction", label: "Shop — missing direction test" },
];

function resolveScenario(
  caseTitle: string,
  identifier: string | undefined,
  choice: string,
): string | null {
  if (choice !== "auto") return choice;
  if (!identifier) return null;
  if (/for better|wedding|wikstr|l.vn|vallby/i.test(caseTitle)) {
    const wedding: Record<string, string> = {
      W001: "wedding-w1",
      W002: "wedding-w2",
      W003: "wedding-w3",
      W004: "wedding-w4",
      W005: "wedding-w5",
      W006: "wedding-w6",
    };
    return wedding[identifier] ?? null;
  }
  const gallery = /gallery|riverside/i.test(caseTitle);
  const mapping: Record<string, string> = gallery
    ? { W001: "gallery-w1", W002: "gallery-w2", W003: "gallery-w3" }
    : { W001: "shop-w1", W002: "shop-w2" };
  return mapping[identifier] ?? null;
}

export default function IntakePage() {
  const params = useParams<{ caseId: string }>();
  const caseId = params.caseId;
  const router = useRouter();
  const { session } = useSession();

  const [caseItem, setCaseItem] = useState<CaseSummary | null>(null);
  const [witnesses, setWitnesses] = useState<Witness[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [witnessId, setWitnessId] = useState("");
  const [scenarioChoice, setScenarioChoice] = useState("auto");
  const [transcript, setTranscript] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<Testimony | null>(null);
  const recorder = useRecorder();

  const isOperator = caseItem?.role === "operator";

  useEffect(() => {
    if (!session) return;
    let active = true;
    Promise.all([
      apiFetch<CaseSummary>(`/cases/${caseId}`, { token: session.token }),
      apiFetch<Witness[]>(`/cases/${caseId}/witnesses`, { token: session.token }),
    ])
      .then(([loadedCase, loadedWitnesses]) => {
        if (!active) return;
        setCaseItem(loadedCase);
        setWitnesses(loadedWitnesses);
        const requested = new URLSearchParams(window.location.search).get("witness");
        const initial =
          loadedWitnesses.find((item) => item.id === requested)?.id ??
          loadedWitnesses[0]?.id ??
          "";
        setWitnessId(initial);
      })
      .catch((caught) => {
        if (active) {
          setError(caught instanceof ApiError ? caught.message : "Could not load intake.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [caseId, session]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !witnessId) return;
    if (!transcript.trim() && !file) {
      setError("Provide a transcript, an audio recording, or both.");
      return;
    }

    setSubmitting(true);
    setError(null);

    const selected = witnesses.find((item) => item.id === witnessId);
    const scenarioKey = resolveScenario(
      caseItem?.title ?? "",
      selected?.identifier,
      scenarioChoice,
    );

    try {
      const testimony = await apiFetch<Testimony>(
        `/witnesses/${witnessId}/testimonies`,
        {
          method: "POST",
          token: session.token,
          body: { transcript: transcript.trim() || null, scenario_key: scenarioKey },
        },
      );
      setCreated(testimony);

      if (file) {
        const form = new FormData();
        form.append("asset_type", "audio");
        form.append("file", file);
        try {
          await apiFetch<MediaAsset>(`/testimonies/${testimony.id}/media`, {
            method: "POST",
            token: session.token,
            formData: form,
          });
        } catch (caught) {
          setError(
            caught instanceof ApiError
              ? `The testimony was saved, but the audio upload failed: ${caught.message}`
              : "The testimony was saved, but the audio upload failed.",
          );
          return;
        }
      }

      router.push(`/cases/${caseId}/testimonies/${testimony.id}`);
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : "Could not submit the testimony.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="py-12">
        <Spinner label="Loading intake" />
      </div>
    );
  }

  if (!caseItem) {
    return <ErrorNote>{error ?? "Case not found."}</ErrorNote>;
  }

  const selectedWitness = witnesses.find((item) => item.id === witnessId);
  const selectedScenario = resolveScenario(
    caseItem.title,
    selectedWitness?.identifier,
    scenarioChoice,
  );
  const sampleTranscripts = selectedScenario?.startsWith("wedding")
    ? WEDDING_SAMPLE_TRANSCRIPTS
    : SHOP_SAMPLE_TRANSCRIPTS;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/cases/${caseId}`}
          className="text-xs font-medium text-slate-500 hover:text-slate-800"
        >
          ← {caseItem.title}
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">
          Testimony intake
        </h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">
          Record or upload one witness account. The original audio and transcript are
          preserved; later corrections are stored as separate versions.
        </p>
      </div>

      {!isOperator ? (
        <Notice>
          This page is for case operators. Your account can read the case but cannot submit
          testimony.
        </Notice>
      ) : null}

      {witnesses.length === 0 ? (
        <EmptyState
          title="Register a witness first"
          description="A testimony must belong to a witness record so it can be attributed and linked on the timeline."
          action={
            isOperator ? (
              <Link
                href={`/cases/${caseId}`}
                className="rounded-md bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-700"
              >
                Go to witnesses
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <Card className="p-5">
            {created ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Badge tone="green">Testimony saved</Badge>
                  <span className="font-mono text-xs text-slate-500">
                    {created.witness_identifier}
                  </span>
                </div>
                <p className="text-sm leading-6 text-slate-600">
                  {error
                    ? "The transcript is stored. You can retry the audio upload from the testimony page."
                    : "Redirecting to the testimony…"}
                </p>
                {error ? <ErrorNote>{error}</ErrorNote> : null}
                <Link
                  href={`/cases/${caseId}/testimonies/${created.id}`}
                  className="inline-flex rounded-md bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-700"
                >
                  Open testimony
                </Link>
              </div>
            ) : (
              <form className="space-y-5" onSubmit={handleSubmit}>
                <Field label="Witness" htmlFor="witness">
                  <select
                    id="witness"
                    className={inputClass}
                    value={witnessId}
                    onChange={(event) => setWitnessId(event.target.value)}
                    disabled={!isOperator}
                  >
                    {witnesses.map((witness) => (
                      <option key={witness.id} value={witness.id}>
                        {witness.identifier}
                        {witness.display_name ? ` — ${witness.display_name}` : ""}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field
                  label="Demo fixture scenario"
                  htmlFor="scenario"
                  hint="Mock providers only. Auto selects the For Better, For Worse fixtures when the case title contains “For Better”, “Wedding”, “Wikström”, “Lövnäs” or “Vallby”; the gallery fixtures for “Gallery” or “Riverside”; otherwise the shop demo."
                >
                  <select
                    id="scenario"
                    className={inputClass}
                    value={scenarioChoice}
                    onChange={(event) => setScenarioChoice(event.target.value)}
                    disabled={!isOperator}
                  >
                    {FIXTURE_SCENARIOS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field
                  label="Transcript"
                  htmlFor="transcript"
                  hint="Optional when audio is attached. Paste a transcript when audio is unavailable or for testing."
                >
                  <textarea
                    id="transcript"
                    className={`${inputClass} min-h-40`}
                    maxLength={100_000}
                    value={transcript}
                    onChange={(event) => setTranscript(event.target.value)}
                    disabled={!isOperator}
                    placeholder="Paste the witness's account here…"
                  />
                </Field>

                {selectedWitness ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-slate-500">Sample transcript:</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={!isOperator}
                      onClick={() =>
                        setTranscript(
                          sampleTranscripts[selectedWitness.identifier] ??
                            sampleTranscripts.W001,
                        )
                      }
                    >
                      Fill {selectedWitness.identifier} sample
                    </Button>
                  </div>
                ) : null}

                <Field
                  label="Record in the browser"
                  hint="Recording stays in this tab until you submit. The original audio is stored unchanged."
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {recorder.recording ? (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={recorder.stop}
                          disabled={!isOperator}
                        >
                          Stop recording
                        </Button>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => void recorder.start()}
                          disabled={!isOperator}
                        >
                          Start recording
                        </Button>
                      )}
                      {recorder.blob ? (
                        <Badge tone="green">
                          {(recorder.blob.size / 1024).toFixed(0)} KB recorded
                        </Badge>
                      ) : null}
                    </div>
                    {recorder.error ? <ErrorNote>{recorder.error}</ErrorNote> : null}
                    {recorder.blob ? <RecordingPreview blob={recorder.blob} /> : null}
                    {recorder.blob ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          onClick={() => {
                            setFile(
                              new File([recorder.blob as Blob], "recording.webm", {
                                type: recorder.blob?.type || "audio/webm",
                              }),
                            );
                          }}
                        >
                          Use this recording
                        </Button>
                        <Button variant="ghost" size="sm" onClick={recorder.reset}>
                          Discard
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </Field>

                <Field
                  label="Audio recording"
                  htmlFor="audio"
                  hint="WebM, WAV, MP3, M4A or OGG. The original file is stored unchanged."
                >
                  <input
                    id="audio"
                    type="file"
                    accept="audio/*,.wav,.mp3,.webm,.m4a,.ogg"
                    className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-md file:border file:border-stone-300 file:bg-white file:px-3 file:py-2 file:text-sm file:font-medium hover:file:border-slate-400"
                    disabled={!isOperator}
                    onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                  />
                  {file ? (
                    <p className="mt-1 text-xs text-slate-500">Attached: {file.name}</p>
                  ) : null}
                </Field>

                {error ? <ErrorNote>{error}</ErrorNote> : null}

                <div className="flex justify-end gap-2">
                  <Link
                    href={`/cases/${caseId}`}
                    className="inline-flex items-center rounded-md border border-stone-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 hover:bg-stone-50"
                  >
                    Cancel
                  </Link>
                  <Button
                    type="submit"
                    disabled={!isOperator || submitting || !witnessId}
                  >
                    {submitting ? "Submitting…" : "Submit testimony"}
                  </Button>
                </div>
              </form>
            )}
          </Card>

          <aside className="space-y-3">
            <Card className="p-4">
              <h2 className="text-sm font-semibold text-slate-800">What happens next</h2>
              <ol className="mt-3 space-y-2 text-xs leading-5 text-slate-600">
                <li>1. The testimony and original audio are stored.</li>
                <li>2. A transcript can be corrected without replacing the original.</li>
                <li>3. Analysis extracts scene details and may ask a few neutral questions.</li>
                <li>4. A scene specification is built; events enter the timeline only after approval.</li>
              </ol>
            </Card>
            <Card className="p-4">
              <h2 className="text-sm font-semibold text-slate-800">Preserved</h2>
              <ul className="mt-3 space-y-1.5 text-xs leading-5 text-slate-600">
                <li>Original audio file</li>
                <li>Original transcript</li>
                <li>Every correction version</li>
                <li>Uploader and timestamp</li>
              </ul>
            </Card>
          </aside>
        </div>
      )}
    </div>
  );
}
