import { type FormEvent, useEffect, useRef, useState } from "react";
import { tips } from "./tips";
import { call, type LoginKind, type Run, type User } from "./api";

type Props = {
  mode: "login" | "signup";
  kind: LoginKind;
  onMode: (mode: "login" | "signup") => void;
  onRun: (run: Run) => void;
  onDone: (user: User) => void;
  onClose: () => void;
};

export function AccountDialog({ mode, kind, onMode, onRun, onDone, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const signup = mode === "signup";

  // Not a modal, so the side panel stays in view and usable.
  useEffect(() => {
    ref.current?.show();
    ref.current?.querySelector("input")?.focus();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const reply = await call<User>("POST", signup ? "/signup" : "/login", {
        username: form.get("username"),
        password: form.get("password"),
        kind,
      });
      onRun(reply.run);
      if (reply.data) onDone(reply.data);
      else setError(reply.error!);
    } catch {
      setError("The site is not responding. Try again.");
    }
    setBusy(false);
  }

  return (
    <div className="shade" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <dialog ref={ref} aria-labelledby="account-title" onKeyDown={(e) => e.key === "Escape" && onClose()}>
        <button type="button" className="close" onClick={onClose} aria-label="Close">×</button>
        <h2 id="account-title">{signup ? "Create an account" : "Log in"}</h2>
        <form onSubmit={submit}>
          <label htmlFor="username">Username</label>
          <input id="username" name="username" autoComplete="username" autoCapitalize="none" required minLength={3} maxLength={20} />
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete={signup ? "new-password" : "current-password"} required minLength={8} maxLength={128} />
          {error && <p className="error" role="alert">{error}</p>}
          <button className="primary" disabled={busy} data-tip={signup ? tips.signUp : tips.logIn}>{signup ? "Sign up" : "Log in"}</button>
        </form>
        <button type="button" className="switch" onClick={() => { setError(""); onMode(signup ? "login" : "signup"); }}>
          {signup ? "I already have an account" : "Create an account"}
        </button>
      </dialog>
    </div>
  );
}
