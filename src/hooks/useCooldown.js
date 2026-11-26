import { useCallback, useEffect, useState } from 'react';

// Countdown (in seconds) used to throttle "resend code" buttons.
export function useCooldown(initialSeconds = 0) {
    const [secondsLeft, setSecondsLeft] = useState(initialSeconds);

    useEffect(() => {
        if (secondsLeft <= 0) return undefined;
        const id = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
        return () => clearTimeout(id);
    }, [secondsLeft]);

    const start = useCallback((seconds = 60) => setSecondsLeft(seconds), []);

    return { secondsLeft, isCoolingDown: secondsLeft > 0, start };
}
