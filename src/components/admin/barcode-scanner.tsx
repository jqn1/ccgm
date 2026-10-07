"use client";

import {
  Camera,
  CheckCircle2,
  LoaderCircle,
  TriangleAlert,
  Upload,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDetected: (code: string) => void;
};

const DETECT_INTERVAL_MS = 300;
const SLOW_FRAME_MS = 5000;
const MAX_FRAME_WIDTH = 1280;

function describeError(err: unknown): string {
  if (err instanceof DOMException) {
    return `${err.name}: ${err.message}`;
  }
  if (err instanceof Error) return err.message;
  return String(err);
}

function ScannerSession({
  onDetected,
  onClose,
}: {
  onDetected: (code: string) => void;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);
  const doneRef = useRef(false);
  const errorCountRef = useRef(0);
  const [error, setError] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [starting, setStarting] = useState(true);
  const [attempts, setAttempts] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [detectedCode, setDetectedCode] = useState<string | null>(null);
  const [uploadLoading, setUploadLoading] = useState(false);

  const onDetectedRef = useRef(onDetected);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onDetectedRef.current = onDetected;
    onCloseRef.current = onClose;
  });

  const stop = useCallback(() => {
    if (intervalRef.current) {
      clearTimeout(intervalRef.current);
      clearInterval(intervalRef.current);
    }
    intervalRef.current = null;
    if (elapsedRef.current) clearInterval(elapsedRef.current);
    elapsedRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  const handleFileUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadLoading(true);
    console.info("[scanner] Archivo seleccionado para escanear:", {
      name: file.name,
      size: `${(file.size / 1024).toFixed(1)} KB`,
      type: file.type,
    });
    try {
      const { readBarcodes } = await import("zxing-wasm/reader");
      const results = await readBarcodes(file, {
        tryHarder: true,
        tryRotate: true,
        tryInvert: true,
        tryDownscale: true,
      });
      console.info("[scanner] Resultados de la foto subida:", {
        count: results.length,
        results: results.map((r) => ({
          text: r.text,
          format: r.format,
          symbology: r.symbology,
          isValid: r.isValid,
        })),
      });

      const match =
        results.find((r) => r.isValid && r.text?.trim()) ?? results[0];
      const raw = match?.text?.trim();
      if (raw) {
        stop();
        setDetectedCode(raw);
        closeTimerRef.current = setTimeout(() => {
          onDetectedRef.current(raw);
          onCloseRef.current();
        }, 600);
      } else {
        setError(
          "No se detectó ningún código de barras en la foto subida. Asegúrate de que las barras se vean nítidas y derechas.",
        );
      }
    } catch (err) {
      console.error("[scanner] Error leyendo foto subida:", err);
      setError("Error al procesar la imagen: " + describeError(err));
    } finally {
      setUploadLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  useEffect(() => {
    let cancelled = false;
    doneRef.current = false;
    busyRef.current = false;
    errorCountRef.current = 0;

    (async () => {
      try {
        console.info("[scanner] 1/3 Cargando módulo ZXing WASM...");
        const { prepareZXingModule, readBarcodes } = await import(
          "zxing-wasm/reader"
        );
        await prepareZXingModule({
          overrides: {
            locateFile: (path: string) =>
              path.endsWith(".wasm") ? "/zxing/zxing_reader.wasm" : path,
          },
          fireImmediately: true,
        });
        console.info("[scanner] ZXing WASM listo. 2/3 Solicitando cámara...");

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        const track = stream.getVideoTracks()[0];
        if (track) {
          console.info("[scanner] 3/3 Cámara conectada:", {
            label: track.label,
            settings: track.getSettings?.(),
            capabilities:
              typeof track.getCapabilities === "function"
                ? track.getCapabilities()
                : null,
          });

          if ("applyConstraints" in track) {
            try {
              const capabilities =
                typeof track.getCapabilities === "function"
                  ? (track.getCapabilities() as Record<string, unknown>)
                  : null;
              if (
                capabilities &&
                Array.isArray(capabilities.focusMode) &&
                capabilities.focusMode.includes("continuous")
              ) {
                await track.applyConstraints({
                  advanced: [
                    { focusMode: "continuous" } as unknown as MediaTrackConstraintSet,
                  ],
                });
                console.info("[scanner] Enfoque continuo habilitado");
              }
            } catch {
              // Ignorar si el dispositivo no soporta control programático de enfoque
            }
          }
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        if (cancelled) return;
        setStarting(false);
        console.info("[scanner] Video reproduciéndose:", {
          videoWidth: video.videoWidth,
          videoHeight: video.videoHeight,
          readyState: video.readyState,
        });

        const startedAt = Date.now();
        elapsedRef.current = setInterval(() => {
          setElapsed(Math.floor((Date.now() - startedAt) / 1000));
        }, 1000);

        let frameCounter = 0;
        const scanLoop = async () => {
          if (cancelled || doneRef.current) return;

          const currentVideo = videoRef.current;
          const canvas = canvasRef.current;
          if (!currentVideo || !canvas) {
            intervalRef.current = setTimeout(scanLoop, DETECT_INTERVAL_MS);
            return;
          }

          if (currentVideo.readyState < 2 || currentVideo.videoWidth === 0) {
            console.log("[scanner] Esperando señal de video...", {
              readyState: currentVideo.readyState,
              videoWidth: currentVideo.videoWidth,
            });
            intervalRef.current = setTimeout(scanLoop, 200);
            return;
          }

          frameCounter += 1;
          const currentFrame = frameCounter;
          setAttempts(currentFrame);
          const detectStartedAt = Date.now();

          try {
            const videoW = currentVideo.videoWidth;
            const videoH = currentVideo.videoHeight;
            const scale = videoW > MAX_FRAME_WIDTH ? MAX_FRAME_WIDTH / videoW : 1;
            const width = Math.round(videoW * scale);
            const height = Math.max(1, Math.round(videoH * scale));

            if (canvas.width !== width) canvas.width = width;
            if (canvas.height !== height) canvas.height = height;

            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            if (!ctx) {
              intervalRef.current = setTimeout(scanLoop, DETECT_INTERVAL_MS);
              return;
            }

            ctx.drawImage(currentVideo, 0, 0, width, height);
            const imageData = ctx.getImageData(0, 0, width, height);

            const results = await readBarcodes(imageData, {
              tryHarder: true,
              tryRotate: true,
              tryInvert: true,
              tryDownscale: true,
            });

            const took = Date.now() - detectStartedAt;
            errorCountRef.current = 0;

            console.log(
              `[scanner] Frame #${currentFrame} (${width}x${height}, ${took}ms): ${results.length} código(s)`,
              results.length > 0
                ? results.map((r) => ({
                    texto: r.text,
                    formato: r.format,
                    valido: r.isValid,
                  }))
                : "",
            );

            const match =
              results.find((r) => r.isValid && r.text?.trim()) ?? results[0];
            const raw = match?.text?.trim();

            if (raw && !doneRef.current) {
              console.info("[scanner] 🎉 ¡CÓDIGO DETECTADO Y ACEPTADO!", {
                raw,
                match,
              });
              doneRef.current = true;
              stop();
              setDetectedCode(raw);
              closeTimerRef.current = setTimeout(() => {
                onDetectedRef.current(raw);
                onCloseRef.current();
              }, 600);
              return;
            }
          } catch (err) {
            const took = Date.now() - detectStartedAt;
            errorCountRef.current += 1;
            const message = describeError(err);
            console.error(`[scanner] Error en Frame #${currentFrame} (${took}ms):`, {
              message,
              attempt: errorCountRef.current,
              err,
            });
            if (errorCountRef.current >= 5) {
              setScanError(message);
            }
          }

          if (!cancelled && !doneRef.current) {
            intervalRef.current = setTimeout(scanLoop, DETECT_INTERVAL_MS);
          }
        };

        // Iniciar loop de escaneo continuo
        intervalRef.current = setTimeout(scanLoop, 150);
      } catch (err) {
        if (!cancelled) {
          setStarting(false);
          console.error("[scanner] camera error", err);
          setError(
            "No pudimos acceder a la cámara. Revisa los permisos del navegador (requiere HTTPS o localhost) o ingresa el ISBN a mano.",
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      doneRef.current = true;
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      stop();
    };
  }, [stop]);

  return (
    <>
      <div className="relative overflow-hidden rounded-lg border bg-black">
        <video
          ref={videoRef}
          playsInline
          muted
          className="aspect-[4/3] w-full object-cover"
        />
        <canvas ref={canvasRef} className="hidden" aria-hidden />
        {starting && !error ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/60 text-sm text-white">
            <LoaderCircle className="size-6 animate-spin" aria-hidden />
            Iniciando cámara…
          </div>
        ) : null}
        {detectedCode ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/70 px-4 text-center text-sm text-white">
            <CheckCircle2 className="size-6 text-emerald-400" aria-hidden />
            Código detectado: {detectedCode}
          </div>
        ) : null}
        {!starting && !error && !detectedCode ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="relative h-28 w-64 rounded-lg border-2 border-dashed border-white/60 bg-white/5">
              <div className="absolute inset-x-2 top-1/2 h-0.5 -translate-y-1/2 bg-red-500/60 shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
            </div>
          </div>
        ) : null}
        {!starting && !error && !detectedCode ? (
          <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-black/65 px-3 py-2 text-xs text-white">
            <LoaderCircle className="size-3.5 shrink-0 animate-spin" aria-hidden />
            Buscando código… {attempts} frames · {elapsed}s
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileUpload}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full text-xs"
          disabled={uploadLoading}
          onClick={() => fileInputRef.current?.click()}
        >
          {uploadLoading ? (
            <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
          ) : (
            <Upload className="size-3.5" aria-hidden />
          )}
          {uploadLoading
            ? "Analizando imagen…"
            : "O subir foto del código de barras"}
        </Button>
      </div>

      {error ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {error}
        </p>
      ) : scanError ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          Tu navegador no pudo procesar el video: {scanError}
        </p>
      ) : elapsed >= 8 && !detectedCode ? (
        <p className="text-xs text-muted-foreground">
          No se detecta aún. Acerca el código, usa más luz y evita reflejos.
          Puedes cerrar e ingresar el ISBN a mano.
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          También funciona con la cámara del celular. Si el código está dañado,
          cierra esta ventana e ingresa el ISBN manualmente.
        </p>
      )}
    </>
  );
}

export function BarcodeScanner({ open, onOpenChange, onDetected }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera className="size-5" aria-hidden /> Escanear código de barras
          </DialogTitle>
          <DialogDescription>
            Apunta la cámara al código de barras del libro (ISBN / EAN-13).
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <ScannerSession
            onDetected={onDetected}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
