import { useEffect, useState } from "react";

export default function TypewriterText({ text, active, speedMs = 45, className = "" }) {
  const [shown, setShown] = useState("");

  useEffect(() => {
    if (!active || !text) {
      setShown(text || "");
      return undefined;
    }

    const words = text.split(/(\s+)/);
    let i = 0;
    setShown("");
    const id = setInterval(() => {
      i += 1;
      setShown(words.slice(0, i).join(""));
      if (i >= words.length) clearInterval(id);
    }, speedMs);

    return () => clearInterval(id);
  }, [text, active, speedMs]);

  return (
    <p className={`whitespace-pre-wrap leading-relaxed ${className}`}>
      {active ? shown : text}
      {active && shown.length < (text?.length || 0) && (
        <span className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-cyan-400 align-middle" />
      )}
    </p>
  );
}
