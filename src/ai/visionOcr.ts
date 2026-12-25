export interface HandPostureMetrics {
  handsDetected: number;
  wristAngleDeg: number;
  fingerArchScore: number; // 0..100
  feedback: string;
}

export interface HandTrackerSession {
  detectAndDraw: (video: HTMLVideoElement, overlay: HTMLCanvasElement, nowMs: number) => HandPostureMetrics;
  close: () => void;
}

interface LandmarkPoint {
  x: number;
  y: number;
  z?: number;
}

const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
];

/**
 * Lazily loads MediaPipe HandLandmarker (Tasks Vision) for real-time wrist/finger posture coaching.
 */
export async function createHandTracker(): Promise<HandTrackerSession> {
  const vision = await import('@mediapipe/tasks-vision');
  const fileset = await vision.FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm'
  );
  let landmarker: Awaited<ReturnType<typeof vision.HandLandmarker.createFromOptions>>;
  try {
    landmarker = await vision.HandLandmarker.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath:
          'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numHands: 2,
    });
  } catch {
    landmarker = await vision.HandLandmarker.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath:
          'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
        delegate: 'CPU',
      },
      runningMode: 'VIDEO',
      numHands: 2,
    });
  }

  return {
    detectAndDraw(video: HTMLVideoElement, overlay: HTMLCanvasElement, nowMs: number): HandPostureMetrics {
      const ctx = overlay.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, overlay.width, overlay.height);
      }
      if (video.readyState < 2) {
        return { handsDetected: 0, wristAngleDeg: 0, fingerArchScore: 0, feedback: 'Waiting for camera frames…' };
      }

      const result = landmarker.detectForVideo(video, nowMs);
      const hands = (result.landmarks ?? []) as LandmarkPoint[][];

      if (ctx && hands.length > 0) {
        ctx.save();
        // Mirror horizontally to match mirrored posture video
        ctx.translate(overlay.width, 0);
        ctx.scale(-1, 1);

        for (const lm of hands) {
          ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
          ctx.lineWidth = 2;
          for (const [a, b] of HAND_CONNECTIONS) {
            const pa = lm[a];
            const pb = lm[b];
            if (!pa || !pb) continue;
            ctx.beginPath();
            ctx.moveTo(pa.x * overlay.width, pa.y * overlay.height);
            ctx.lineTo(pb.x * overlay.width, pb.y * overlay.height);
            ctx.stroke();
          }

          ctx.fillStyle = '#f472b6';
          for (const pt of lm) {
            ctx.beginPath();
            ctx.arc(pt.x * overlay.width, pt.y * overlay.height, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      if (hands.length === 0) {
        return {
          handsDetected: 0,
          wristAngleDeg: 0,
          fingerArchScore: 0,
          feedback: 'Place hands in frame to measure wrist angle & finger arch.',
        };
      }

      // Compute wrist tilt (landmark 0 -> 9) and finger arch curvature (5 -> 6 -> 8)
      const h = hands[0];
      const wrist = h[0];
      const midMcp = h[9];
      const indexMcp = h[5];
      const indexPip = h[6];
      const indexTip = h[8];

      const dx = midMcp.x - wrist.x;
      const dy = midMcp.y - wrist.y;
      const wristAngleDeg = Math.round(Math.abs((Math.atan2(dx, -dy) * 180) / Math.PI));

      const v1x = indexPip.x - indexMcp.x;
      const v1y = indexPip.y - indexMcp.y;
      const v2x = indexTip.x - indexPip.x;
      const v2y = indexTip.y - indexPip.y;
      const dot = v1x * v2x + v1y * v2y;
      const mag = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y) + 1e-6;
      const cos = Math.max(-1, Math.min(1, dot / mag));
      const bendDeg = (Math.acos(cos) * 180) / Math.PI;
      // Ideal relaxed curve is ~25-55 degrees
      const archScore = Math.max(10, Math.min(100, Math.round(100 - Math.abs(bendDeg - 38) * 1.4)));

      let feedback = 'Great neutral wrist and relaxed finger arch!';
      if (wristAngleDeg > 28) {
        feedback = `Wrist tilted ${wristAngleDeg}° — straighten your wrist to reduce tendon tension.`;
      } else if (archScore < 55) {
        feedback = 'Fingers look flat/collapsed — curve knuckles gently for cleaner articulation.';
      }

      return {
        handsDetected: hands.length,
        wristAngleDeg,
        fingerArchScore: archScore,
        feedback,
      };
    },
    close() {
      landmarker.close();
    },
  };
}

const CHORD_TOKEN_RE = /\b([A-G](?:#|b)?(?:maj7|min7|m7|m9|maj9|m|dim|aug|sus2|sus4|add9|7|9|6)?(?:\/[A-G](?:#|b)?)?)\b/g;

/**
 * Formats raw OCR text into Songbook bracketed chord format when a line is mostly chord symbols.
 */
export function formatOcrToSongbook(rawText: string): string {
  const lines = rawText
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  return lines
    .map(line => {
      const tokens = line.split(/\s+/);
      const chordMatches = tokens.filter(t => /^[A-G](?:#|b)?(?:maj7|min7|m7|m9|maj9|m|dim|aug|sus2|sus4|add9|7|9|6)?(?:\/[A-G](?:#|b)?)?$/.test(t));
      if (tokens.length > 0 && chordMatches.length / tokens.length >= 0.6) {
        return tokens.map(t => (chordMatches.includes(t) ? `[${t}]` : t)).join(' ');
      }
      // On prose/lyric lines, only bracket explicit multi-char chords (e.g. Am7, F#m, Cmaj7), never single English words like "A"
      return line.replace(CHORD_TOKEN_RE, m => (m.length >= 2 ? `[${m}]` : m));
    })
    .join('\n');
}

/**
 * Lazily loads Tesseract.js (WASM) to extract chord charts from a captured snapshot image.
 */
export async function runOfflineChartOcr(
  imageDataUrl: string,
  onProgress?: (pct: number) => void
): Promise<{ rawText: string; formatted: string }> {
  const Tesseract = await import('tesseract.js');
  const result = await Tesseract.recognize(imageDataUrl, 'eng', {
    logger: info => {
      if (info.status === 'recognizing text' && typeof info.progress === 'number') {
        onProgress?.(Math.round(info.progress * 100));
      }
    },
  });
  const rawText = (result.data.text || '').trim();
  return {
    rawText,
    formatted: formatOcrToSongbook(rawText),
  };
}
