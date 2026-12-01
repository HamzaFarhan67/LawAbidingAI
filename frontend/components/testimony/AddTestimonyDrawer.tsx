"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { ApiError, apiFetch } from "@/lib/api";
import { useRecorder } from "@/lib/useRecorder";
import type { MediaAsset, Testimony, Witness } from "@/types/api";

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

function RecordingPreview({ blob }: { blob: Blob }) {
  const url = useMemo(() => URL.createObjectURL(blob), [blob]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return (
    <audio controls src={url} className="w-full">
      Your browser cannot play this recording.
    </audio>
  );
}

export function AddTestimonyDrawer({
  open,
  onClose,
  caseId,
  caseTitle,
  witnesses,
  token,
  defaultWitnessId,
}: {
  open: boolean;
  onClose: () => void;
  caseId: string;
  caseTitle: string;
  witnesses: Witness[];
  token: string;
  defaultWitnessId?: string;
}) {
  const router = useRouter();
  const recorder = useRecorder();
  const [witnessId, setWitnessId] = useState(defaultWitnessId || witnesses[0]?.id || "");
  const [scenarioChoice, setScenarioChoice] = useState("auto");
  const [transcript, setTranscript] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [method, setMethod] = useState<"write" | "upload">("write");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const selectedWitness = witnesses.find((item) => item.id === witnessId);
  const selectedScenario = resolveScenario(caseTitle, selectedWitness?.identifier, scenarioChoice);
  const sampleTranscripts = selectedScenario?.startsWith("wedding")
    ? WEDDING_SAMPLE_TRANSCRIPTS
    : SHOP_SAMPLE_TRANSCRIPTS;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !witnessId) return;
    if (!transcript.trim() && !file) {
      setError("Provide a transcript, an audio recording, or both.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const testimony = await apiFetch<Testimony>(`/witnesses/${witnessId}/testimonies`, {
        method: "POST",
        token,
        body: {
          transcript: transcript.trim() || null,
          scenario_key: resolveScenario(caseTitle, selectedWitness?.identifier, scenarioChoice),
        },
      });

      if (file) {
        const form = new FormData();
        form.append("asset_type", "audio");
        form.append("file", file);
        try {
          await apiFetch<MediaAsset>(`/testimonies/${testimony.id}/media`, {
            method: "POST",
            token,
            formData: form,
          });
        } catch {
          // The testimony is saved; audio can be retried from the testimony page.
        }
      }

      onClose();
      router.push(`/cases/${caseId}/testimonies/${testimony.id}`);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not submit the testimony.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-testimony-title"
      className="fixed inset-0 z-50 flex justify-end bg-primary-container/20 backdrop-blur-[1px]"
      id="add-testimony-drawer-overlay"
    >
      <button type="button" aria-label="Close drawer" onClick={onClose} className="fixed inset-0" />
      <aside className="relative z-10 flex h-full w-[480px] max-w-full flex-col justify-between border-l border-[#D8C3A5] bg-[#FFFDF9] shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#D8C3A5]/50 px-6 py-5">
          <div className="flex flex-col">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#745853]">
              CASE MANAGEMENT
            </span>
            <h2 id="add-testimony-title" className="mt-1 font-serif text-[24px] font-semibold leading-tight text-[#3E2723]">
              Add testimony
            </h2>
            <p className="mt-1 text-[13px] text-[#534342]">Capture an account exactly as it was given.</p>
          </div>
          <button
            type="button"
            aria-label="Close drawer"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#534342] transition-colors hover:bg-[#F4EDE3] hover:text-[#1e1b15]"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <form id="add-testimony-form" onSubmit={handleSubmit} className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-semibold text-[#1e1b15]">
              Case <span className="text-[#ba1a1a]">*</span>
            </label>
            <select className="w-full appearance-none rounded border border-[#D8C3A5] bg-white px-3 py-2 text-[14px] text-[#1e1b15] focus:border-[#6B2C2C] focus:outline-none">
              <option>{caseTitle}</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-semibold text-[#1e1b15]" htmlFor="add-testimony-witness">
              Witness <span className="text-[#ba1a1a]">*</span>
            </label>
            <div className="relative">
              <select
                id="add-testimony-witness"
                className="w-full appearance-none rounded border border-[#D8C3A5] bg-white px-3 py-2 pr-9 text-[14px] text-[#1e1b15] focus:border-[#6B2C2C] focus:outline-none"
                value={witnessId}
                onChange={(event) => setWitnessId(event.target.value)}
                required
              >
                {witnesses.length === 0 ? <option value="">No witnesses registered</option> : null}
                {witnesses.map((witness) => (
                  <option key={witness.id} value={witness.id}>
                    {witness.display_name || witness.identifier} ({witness.identifier})
                  </option>
                ))}
              </select>
              <span className="material-symbols-outlined pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[18px] text-[#745853]">
                expand_more
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-semibold text-[#1e1b15]">Collection method</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMethod("write")}
                className={`flex items-center justify-center gap-1.5 rounded px-3 py-2 text-[13px] font-semibold shadow-sm ${
                  method === "write"
                    ? "bg-[#6B2C2C] text-white"
                    : "border border-[#D8C3A5] bg-white text-[#534342] hover:bg-[#FAF3E9]"
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">edit_note</span>
                <span>Write statement</span>
              </button>
              <button
                type="button"
                onClick={() => setMethod("upload")}
                className={`flex items-center justify-center gap-1.5 rounded px-3 py-2 text-[13px] font-semibold transition-colors ${
                  method === "upload"
                    ? "bg-[#6B2C2C] text-white"
                    : "border border-[#D8C3A5] bg-white text-[#534342] hover:bg-[#FAF3E9]"
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">upload_file</span>
                <span>Upload file</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[12px] font-semibold text-[#1e1b15]" htmlFor="add-testimony-statement">
                Original statement
              </label>
              {selectedWitness ? (
                <button
                  type="button"
                  onClick={() =>
                    setTranscript(
                      sampleTranscripts[selectedWitness.identifier] ?? sampleTranscripts.W001,
                    )
                  }
                  className="text-[11px] font-semibold text-[#6B2C2C] hover:underline"
                >
                  Fill {selectedWitness.identifier} sample
                </button>
              ) : null}
            </div>
            <textarea
              id="add-testimony-statement"
              className="w-full resize-y rounded border border-[#D8C3A5] bg-white p-3 text-[14px] leading-relaxed text-[#1e1b15] focus:border-[#6B2C2C] focus:outline-none"
              rows={method === "upload" ? 4 : 6}
              value={transcript}
              onChange={(event) => setTranscript(event.target.value)}
              placeholder="Record the witness's exact words…"
            />
            <p className="text-[12px] leading-snug text-[#745853]">
              Preserve the witness&apos;s exact words. Refinement happens in the next step; the
              original stays on record.
            </p>
          </div>

          <div className="flex flex-col gap-2 rounded-lg border border-[#D8C3A5]/60 bg-[#FAF3E9]/60 p-3">
            <label className="text-[12px] font-semibold text-[#1e1b15]" htmlFor="add-testimony-audio">
              Audio recording
            </label>
            <input
              id="add-testimony-audio"
              type="file"
              accept="audio/*,.wav,.mp3,.webm,.m4a,.ogg"
              className="block w-full text-[12px] text-[#534342] file:mr-3 file:rounded file:border file:border-[#D8C3A5] file:bg-white file:px-3 file:py-1.5 file:text-[12px] file:font-medium hover:file:border-[#6B2C2C]"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
            {file ? <p className="text-[11px] text-[#745853]">Attached: {file.name}</p> : null}

            <div className="flex flex-wrap items-center gap-2">
              {recorder.recording ? (
                <button
                  type="button"
                  onClick={recorder.stop}
                  className="rounded border border-[#6B2C2C] bg-[#F0E0DC] px-3 py-1.5 text-[12px] font-semibold text-[#6B2C2C]"
                >
                  Stop recording
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void recorder.start()}
                  className="rounded border border-[#D8C3A5] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#534342] hover:bg-[#F4EDE3]"
                >
                  Record in browser
                </button>
              )}
              {recorder.blob ? (
                <button
                  type="button"
                  onClick={() =>
                    setFile(
                      new File([recorder.blob as Blob], "recording.webm", {
                        type: recorder.blob?.type || "audio/webm",
                      }),
                    )
                  }
                  className="rounded bg-[#6B2C2C] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#552121]"
                >
                  Use recording
                </button>
              ) : null}
              {recorder.blob ? (
                <button
                  type="button"
                  onClick={recorder.reset}
                  className="text-[12px] font-medium text-[#745853] hover:text-[#3E2723]"
                >
                  Discard
                </button>
              ) : null}
            </div>
            {recorder.error ? <p className="text-[12px] text-[#6B2C2C]">{recorder.error}</p> : null}
            {recorder.blob ? <RecordingPreview blob={recorder.blob} /> : null}
          </div>

          <details className="rounded-lg border border-[#D8C3A5]/60 px-3 py-2">
            <summary className="cursor-pointer text-[12px] font-semibold text-[#745853]">
              Demo fixtures (mock providers)
            </summary>
            <div className="mt-2 flex flex-col gap-1.5">
              <select
                className="w-full appearance-none rounded border border-[#D8C3A5] bg-white px-3 py-2 text-[12px] text-[#1e1b15] focus:border-[#6B2C2C] focus:outline-none"
                value={scenarioChoice}
                onChange={(event) => setScenarioChoice(event.target.value)}
              >
                {FIXTURE_SCENARIOS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="text-[11px] leading-snug text-[#745853]">
                Auto selects fixtures by case title and witness identifier. Leave on Auto for the
                seeded demo case.
              </p>
            </div>
          </details>

          <div className="flex items-center gap-1.5 pt-1 text-[12px] text-[#745853]">
            <span className="material-symbols-outlined text-[15px]">calendar_today</span>
            <span>Collected on: {new Date().toLocaleDateString()}</span>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#D8C3A5]/60 bg-[#FAF3E9] p-3">
            <input defaultChecked className="mt-0.5 h-4 w-4 cursor-pointer rounded accent-[#6B2C2C]" type="checkbox" />
            <span className="text-[13px] font-medium text-[#1e1b15]">
              Permission to record this statement confirmed
            </span>
          </label>

          {error ? (
            <div className="rounded border border-[#6B2C2C]/30 bg-[#FBEDEA] px-3 py-2 text-[12px] text-[#6B2C2C]">
              {error}
            </div>
          ) : null}
        </form>

        <div className="flex items-center justify-between gap-3 border-t border-[#D8C3A5]/50 bg-[#FAF3E9]/60 px-6 py-4">
          <span className="text-[12px] text-[#745853]">* Required fields</span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-[#D8C3A5] bg-white px-4 py-2 text-[13px] font-semibold text-[#534342] transition-colors hover:bg-[#F4EDE3]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="add-testimony-form"
              disabled={submitting || !witnessId || (!transcript.trim() && !file)}
              className="rounded bg-[#6B2C2C] px-5 py-2 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-[#4f1718] disabled:opacity-50"
            >
              {submitting ? "Saving…" : "Save original & refine"}
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
