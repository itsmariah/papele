"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUp, ImagePlus, Trash2 } from "lucide-react";
import { FormAlert } from "@/components/forms/form-fields";
import { useConfirm } from "@/components/feedback/confirm-dialog";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import {
  addProductImageAction,
  deleteProductImageAction,
  moveProductImageAction,
  updateProductImageAltAction,
} from "../actions";

export type ManagedImage = { id: string; url: string; alt: string };

const MAX_SIDE = 1600;
const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPT = ["image/jpeg", "image/png", "image/webp", "image/avif"];

/** Reduz para no máximo 1600px e converte para WebP (fotos de celular ficam bem menores). */
async function prepareImage(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

export function ImageManager({
  storeId,
  productId,
  productName,
  images,
}: {
  storeId: string;
  productId: string;
  productName: string;
  images: ManagedImage[];
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const confirm = useConfirm();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = pending || uploading;

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setError(null);
    setUploading(true);
    const supabase = createClient();
    try {
      for (const file of Array.from(files).slice(0, 10)) {
        if (!ACCEPT.includes(file.type)) {
          setError(`“${file.name}”: use JPG, PNG, WebP ou AVIF.`);
          continue;
        }
        const blob = await prepareImage(file);
        if (blob.size > MAX_BYTES) {
          setError(`“${file.name}” passa de 5 MB mesmo depois de reduzida.`);
          continue;
        }
        const ext = blob.type === "image/webp" ? "webp" : (file.name.split(".").pop() ?? "jpg").toLowerCase();
        const path = `${storeId}/${productId}/${crypto.randomUUID()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from("product-images")
          .upload(path, blob, { contentType: blob.type || file.type, upsert: false, cacheControl: "31536000" });
        if (uploadError) {
          setError("Não foi possível enviar a foto. Confira se você tem permissão de gerente.");
          continue;
        }
        const result = await addProductImageAction(productId, path, productName);
        if (!result.ok) setError(result.error);
      }
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const run = (action: () => Promise<{ ok: boolean; error?: string }>) =>
    startTransition(async () => {
      setError(null);
      const result = await action();
      if (!result.ok) setError(result.error ?? "Não foi possível atualizar.");
    });

  return (
    <section className="flex flex-col gap-4 rounded-xl border bg-background p-5" aria-labelledby="fotos-produto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="fotos-produto" className="font-heading text-lg font-semibold">
            Fotos
          </h2>
          <p className="text-sm text-muted-foreground">A primeira é a capa. Até 5 MB cada; reduzimos automaticamente.</p>
        </div>
        <Button type="button" variant="outline" disabled={busy} onClick={() => inputRef.current?.click()}>
          <ImagePlus /> {uploading ? "Enviando…" : "Adicionar fotos"}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT.join(",")}
          multiple
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => upload(e.target.files)}
        />
      </div>

      <FormAlert message={error} />

      {images.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          Nenhuma foto ainda. Produtos com foto vendem bem mais.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {images.map((img, i) => (
            <li key={img.id} className="flex flex-col gap-2 rounded-lg border p-2">
              <div className="relative aspect-square overflow-hidden rounded-md bg-muted">
                <Image src={img.url} alt={img.alt} fill sizes="240px" className="object-cover" />
                {i === 0 && (
                  <span className="absolute top-2 left-2 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                    Capa
                  </span>
                )}
              </div>
              <AltInput image={img} disabled={busy} onSave={(alt) => run(() => updateProductImageAltAction(img.id, alt))} />
              <div className="flex items-center justify-between gap-1">
                <div className="flex gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Mover foto ${i + 1} para antes`}
                    disabled={busy || i === 0}
                    onClick={() => run(() => moveProductImageAction(img.id, "up"))}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Mover foto ${i + 1} para depois`}
                    disabled={busy || i === images.length - 1}
                    onClick={() => run(() => moveProductImageAction(img.id, "down"))}
                  >
                    <ArrowDown />
                  </Button>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="text-destructive"
                  aria-label={`Remover foto ${i + 1}`}
                  disabled={busy}
                  onClick={async () => {
                    const ok = await confirm({
                      title: "Remover esta foto?",
                      description: "A foto é apagada do produto e não pode ser recuperada.",
                      confirmLabel: "Remover",
                      tone: "destructive",
                    });
                    if (ok) run(() => deleteProductImageAction(img.id));
                  }}
                >
                  <Trash2 />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Texto alternativo (leitores de tela e SEO). Salva ao sair do campo. */
function AltInput({ image, disabled, onSave }: { image: ManagedImage; disabled: boolean; onSave: (alt: string) => void }) {
  const [value, setValue] = useState(image.alt);
  return (
    <label className="flex flex-col gap-1 text-xs text-muted-foreground">
      Descrição da foto
      <input
        value={value}
        maxLength={200}
        disabled={disabled}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => value !== image.alt && onSave(value)}
        className="h-8 rounded-md border border-input bg-transparent px-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      />
    </label>
  );
}
