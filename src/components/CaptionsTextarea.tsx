import { Form } from 'react-bootstrap';
import { ChangeEvent, useCallback, useEffect, useRef, useState } from 'react';

const DEBOUNCE_MS = 300;

interface Props {
  disabled: boolean;
  setTranscript: (transcript: string) => void;
  transcript: string;
}

// Typing updates a local draft immediately and commits it upstream once input settles.
export default function CaptionsTextarea({
  disabled,
  setTranscript,
  transcript
}: Props) {
  const [draft, setDraft] = useState(transcript);
  const [syncedTranscript, setSyncedTranscript] = useState(transcript);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pendingRef = useRef<string>(undefined);

  // A new transcript arrived (or our own commit landed); show it.
  if (transcript !== syncedTranscript) {
    setSyncedTranscript(transcript);
    setDraft(transcript);
  }

  const handleChange = useCallback(
    (e: ChangeEvent<HTMLTextAreaElement>) => {
      const { value } = e.target;

      setDraft(value);
      pendingRef.current = value;
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        pendingRef.current = undefined;
        setTranscript(value);
      }, DEBOUNCE_MS);
    },
    [setTranscript]
  );

  // Don't drop the last few keystrokes if the textarea goes away mid-debounce.
  useEffect(
    () => () => {
      clearTimeout(timerRef.current);

      if (pendingRef.current !== undefined) {
        setTranscript(pendingRef.current);
      }
    },
    [setTranscript]
  );

  return (
    <Form.Control
      aria-label="Caption text"
      as="textarea"
      className="mt-2"
      // Locked while a new transcript is coming so edits don't get silently replaced.
      disabled={disabled}
      onChange={handleChange}
      rows={5}
      value={draft}
    />
  );
}
