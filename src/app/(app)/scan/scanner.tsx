"use client";

import { useEffect, useRef, useState } from "react";
import { showDate, showRupees, showTime, todayInIndia } from "@/lib/members";
import { markEntry, type ScanResult } from "./actions";

// Each phone gets its own random name, so we can tell two phones apart.
function deviceName() {
  let name = localStorage.getItem("device");
  if (!name) {
    name = crypto.randomUUID();
    localStorage.setItem("device", name);
  }
  return name;
}

export function Scanner() {
  const video = useRef<HTMLVideoElement>(null);
  const [round, setRound] = useState(0); // goes up to scan the next card
  const [token, setToken] = useState("");
  const [answer, setAnswer] = useState<ScanResult | null>(null);
  const [problem, setProblem] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  async function mark(card: string, why: string) {
    setSaving(true);
    try {
      setAnswer(await markEntry(card, deviceName(), why));
    } catch {
      setAnswer({ result: "failed" });
    }
    setSaving(false);
  }

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout>;

    async function start() {
      if (!navigator.mediaDevices) {
        setProblem("The camera only works on a secure (https) address.");
        return;
      }
      try {
        const [{ default: readQr }, camera] = await Promise.all([
          import("jsqr"),
          navigator.mediaDevices.getUserMedia({
            video: { facingMode: "environment", width: { ideal: 1280 } },
          }),
        ]);
        stream = camera;
        if (stopped || !video.current) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        video.current.srcObject = stream;
        await video.current.play();

        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d", { willReadFrequently: true })!;
        const look = () => {
          const v = video.current;
          if (stopped || !v) return;
          if (v.videoWidth > 0) {
            const scale = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight));
            canvas.width = Math.round(v.videoWidth * scale);
            canvas.height = Math.round(v.videoHeight * scale);
            context.drawImage(v, 0, 0, canvas.width, canvas.height);
            const image = context.getImageData(0, 0, canvas.width, canvas.height);
            const code = readQr(image.data, image.width, image.height, {
              inversionAttempts: "dontInvert",
            });
            if (code?.data) {
              stopped = true;
              stream?.getTracks().forEach((track) => track.stop());
              setToken(code.data);
              mark(code.data, "");
              return;
            }
          }
          timer = setTimeout(look, 150);
        };
        look();
      } catch (error) {
        if (stopped) return;
        setProblem(
          (error as Error).name === "NotAllowedError"
            ? "Camera is blocked. Allow the camera for this site in your phone's browser settings."
            : "Could not open the camera. Close other camera apps and try again.",
        );
      }
    }
    start();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [round]);

  function next() {
    setToken("");
    setAnswer(null);
    setProblem("");
    setReason("");
    setRound(round + 1);
  }

  if (problem) {
    return (
      <div className="space-y-4">
        <p role="alert" className="font-semibold text-red-700">{problem}</p>
        <button className="button" onClick={next}>Try again</button>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="space-y-3">
        <video
          ref={video}
          muted
          playsInline
          className="aspect-square w-full rounded-xl bg-neutral-200 object-cover"
        />
        <p className="text-center text-neutral-600">Hold the member&apos;s QR code in front of the camera.</p>
      </div>
    );
  }

  if (!answer) return <p role="status" className="text-xl">Checking...</p>;

  const blocked = answer.result === "expired" || answer.result === "paused";
  const title = {
    ok: "Entry marked",
    already: "Already marked",
    expired: "Expired",
    paused: "Paused",
    unknown: "Not a member's QR code",
    failed: "Could not mark entry",
  }[answer.result];

  return (
    <div className="space-y-4" role="status">
      <p
        className={`rounded-xl p-6 text-center text-3xl font-bold text-white ${
          answer.result === "ok"
            ? "bg-accent"
            : answer.result === "already"
              ? "bg-neutral-700"
              : "bg-red-700"
        }`}
      >
        {title}
      </p>

      {answer.shared && (
        <p className="rounded-xl border border-red-300 bg-red-50 p-4 text-xl font-bold text-red-700">
          Card shared? This card was just used on another phone.
        </p>
      )}
      {answer.result === "failed" && <p>Check your internet and try again.</p>}

      {answer.name && (
        <div className="flex items-center gap-4">
          {answer.photo && (
            <img
              src={answer.photo}
              alt={`Photo of ${answer.name}`}
              className="size-28 shrink-0 rounded-xl object-cover"
            />
          )}
          <div className="min-w-0">
            <p className="text-2xl font-bold break-words">{answer.name}</p>
            {answer.at && <p>Entered at {showTime(answer.at)}</p>}
            {answer.plan_end && (
              <p>
                Plan {answer.plan_end < todayInIndia() ? "ended" : "ends"}{" "}
                {showDate(answer.plan_end)}
              </p>
            )}
            {(answer.due ?? 0) > 0 && (
              <p className="font-semibold">{showRupees(answer.due!)} due</p>
            )}
          </div>
        </div>
      )}

      <button
        className="button"
        onClick={answer.result === "failed" ? () => mark(token, reason) : next}
        disabled={saving}
      >
        {answer.result === "failed" ? "Try again" : "Scan next"}
      </button>

      {blocked && (
        <form
          className="space-y-3 border-t border-neutral-200 pt-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (reason.trim()) mark(token, reason);
          }}
        >
          <label className="block">
            <span className="mb-1.5 block text-base font-semibold">Reason to allow entry</span>
            <input
              className="field"
              required
              maxLength={200}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
          <button className="button-danger" disabled={saving}>
            {saving ? "Please wait..." : "Allow entry anyway"}
          </button>
        </form>
      )}
    </div>
  );
}
