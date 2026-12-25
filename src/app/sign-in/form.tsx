"use client";

import { useState } from "react";
import { ErrorText, Field, useSave } from "@/app/form-parts";
import { checkCode, sendCode } from "./actions";

export function SignInForm() {
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const { error, saving, save } = useSave();

  if (!sent) {
    return (
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          save(() => sendCode(phone), () => setSent(true));
        }}
      >
        <Field label="Phone number">
          <input
            type="tel"
            className="field"
            autoComplete="tel"
            maxLength={20}
            required
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
          />
        </Field>
        <ErrorText>{error}</ErrorText>
        <button className="button" disabled={saving}>
          {saving ? "Sending..." : "Send OTP"}
        </button>
      </form>
    );
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        save(() => checkCode(phone, code));
      }}
    >
      <p>OTP sent to {phone}</p>
      <Field label="OTP">
        <input
          className="field tracking-widest"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          required
          autoFocus
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
        />
      </Field>
      <ErrorText>{error}</ErrorText>
      <button className="button" disabled={saving}>
        {saving ? "Please wait..." : "Sign in"}
      </button>
      <button
        type="button"
        className="button-plain"
        disabled={saving}
        onClick={() => save(() => sendCode(phone), () => setCode(""))}
      >
        Send OTP again
      </button>
      <button
        type="button"
        className="button-plain"
        disabled={saving}
        onClick={() => {
          setCode("");
          setSent(false);
        }}
      >
        Change number
      </button>
    </form>
  );
}
