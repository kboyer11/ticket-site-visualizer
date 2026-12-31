import { useState } from "react";
import { switchServer } from "./api";
import { copyName, SERVERS } from "./layout";
import { tips } from "./tips";

type Props = { stopped: string | null; onChange: (stopped: string | null) => void };

// Really stops one server. The others can't be stopped until it is back.
export function ServerSwitches({ stopped, onChange }: Props) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function flip(name: string) {
    setBusy(true);
    setFailed(false);
    try {
      onChange(await switchServer(name, stopped === name));
    } catch {
      setFailed(true);
    }
    setBusy(false);
  }

  return (
    <div className="switches" role="group" aria-label="API copies">
      {SERVERS.map((name) => (
        <button key={name} type="button" data-tip={stopped === name ? tips.startCopy : tips.stopCopy} className={stopped === name ? "off" : ""} disabled={busy || (stopped !== null && stopped !== name)} onClick={() => flip(name)}>
          {stopped === name ? "Start" : "Stop"} API {copyName(name)}
        </button>
      ))}
      {failed && <p role="alert">That didn't work. Try again.</p>}
    </div>
  );
}
