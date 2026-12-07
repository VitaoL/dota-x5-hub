import { useEffect, useMemo, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { MAX_IMAGES } from "@/lib/scoreboard/image";
import { cn } from "@/lib/utils";

/** Escolher, arrastar ou colar (Ctrl+V) até 3 prints do placar. */
export function ImageDrop({
  files,
  onChange,
  disabled,
}: {
  files: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const filesRef = useRef(files);
  filesRef.current = files;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  function add(list: File[]) {
    const images = list.filter((f) => f.type.startsWith("image/"));
    if (!images.length) return;
    onChangeRef.current([...filesRef.current, ...images].slice(0, MAX_IMAGES));
  }

  // Ctrl+V em qualquer lugar da página enquanto a mesa está aberta (menos dentro de campos de texto).
  useEffect(() => {
    if (disabled) return;
    function onPaste(e: ClipboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA") && (t as HTMLInputElement).type !== "file") return;
      const pasted = Array.from(e.clipboardData?.files ?? []);
      if (pasted.length) {
        e.preventDefault();
        add(pasted);
      }
    }
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [disabled]);

  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);

  const full = files.length >= MAX_IMAGES;

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (!disabled) add(Array.from(e.dataTransfer.files));
        }}
        className={cn(
          "chamfer-sm flex flex-col items-center gap-2 border border-dashed bg-background/60 p-5 text-center",
          over ? "border-gold" : "border-line-strong",
        )}
      >
        <ImagePlus aria-hidden className="size-6 text-gold" />
        <p className="text-sm">
          Arraste os prints aqui, cole com <b>Ctrl+V</b> ou escolha da galeria/câmera.
        </p>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          data-testid="print-file-input"
          onChange={(e) => {
            add(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
        <button
          type="button"
          disabled={disabled || full}
          onClick={() => inputRef.current?.click()}
          className="chamfer-sm min-h-11 border border-line-strong px-4 text-sm font-semibold uppercase tracking-wide hover:border-gold disabled:opacity-60"
        >
          {full ? `Máximo de ${MAX_IMAGES} prints` : "Escolher imagens"}
        </button>
      </div>
      <p className="text-xs text-muted-foreground">
        Tira print da aba PLACAR (fim de jogo). Depois arrasta a barra de baixo da tabela pra direita e tira um segundo print:
        é lá que ficam XPM, dano em heróis e dano em torres. Duração e Match ID, se não aparecerem, você digita na revisão.
      </p>
      {files.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="relative">
              <img src={urls[i]} alt={`Print ${i + 1}`} className="chamfer-sm h-24 w-36 border border-line-strong object-cover" />
              <button
                type="button"
                aria-label={`Remover print ${i + 1}`}
                disabled={disabled}
                onClick={() => onChange(files.filter((_, j) => j !== i))}
                className="absolute -right-2 -top-2 grid size-11 place-items-center"
              >
                <span className="grid size-7 place-items-center rounded-full border border-line-strong bg-background">
                  <X aria-hidden className="size-4" />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
