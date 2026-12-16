"use client";

import { useState } from "react";
import { useCountUp } from "@/components/celebrate/parts";
import { ConsentGate } from "@/components/consent/ConsentGate";

export function CountUpDemo() {
  const [run, setRun] = useState(0);
  return (
    <div key={run}>
      <CountUpValue />
      <button type="button" className="btn" onClick={() => setRun((n) => n + 1)} style={{ marginTop: 8 }}>
        Replay
      </button>
    </div>
  );
}

function CountUpValue() {
  const value = useCountUp(0, 1250, 200, 1200);
  return <p style={{ fontSize: 32, fontWeight: 700, margin: 0 }} className="num">{value.toLocaleString("en-US")}</p>;
}

export function ConsentGateDemo() {
  return (
    <ConsentGate category="analytics" fallback={<p>Hidden: you have not allowed analytics cookies (this is the fallback).</p>}>
      <p>Shown: you allowed analytics cookies, so the children render.</p>
    </ConsentGate>
  );
}
