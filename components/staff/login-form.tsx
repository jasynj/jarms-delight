"use client";

import { useActionState } from "react";
import { logIn, type LoginState } from "@/app/staff/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(logIn, { error: null });
  return (
    <form action={action} className="mt-5 space-y-4">
      <label className="block">
        <span className="text-sm font-semibold">Email</span>
        <input
          name="email"
          type="email"
          autoComplete="username"
          required
          // React clears the form after each try; keep the email so only the
          // password needs typing again.
          defaultValue={state.email}
          className="mt-1 w-full rounded-[12px] border border-line px-3 py-3 text-base"
        />
      </label>
      <label className="block">
        <span className="text-sm font-semibold">Password</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="mt-1 w-full rounded-[12px] border border-line px-3 py-3 text-base"
        />
      </label>
      {state.error && (
        <p role="alert" className="rounded-[10px] bg-[#fff1f8] p-3 text-sm text-brand-dark">
          {state.error}
        </p>
      )}
      <button
        disabled={pending}
        className="w-full rounded-full bg-brand py-3.5 font-bold text-white hover:bg-brand-dark disabled:opacity-60"
      >
        {pending ? "Logging in..." : "Log in"}
      </button>
    </form>
  );
}
