"use client";

import { useRef, useState } from "react";
import { ImagePlus, Link2, Loader2, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";

type Uploaded = { url: string; width: number; height: number };

export function ImageInput({
  value,
  onChange,
  placeholder = "https://… or upload a file",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [failed, setFailed] = useState(false);

  async function upload(file: File) {
    if (uploading) return;
    setUploading(true);
    setFailed(false);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/uploads", { method: "POST", body });
      const data = (await response.json().catch(() => ({}))) as
        | (Uploaded & { error?: string })
        | { error?: string };
      if (!response.ok || !("url" in data)) {
        throw new Error(
          "error" in data && data.error
            ? data.error
            : "Could not upload that image.",
        );
      }
      onChange(data.url);
      toast.success(
        "Image uploaded",
        `${data.width} × ${data.height}px · normalised to WebP`,
      );
    } catch (error) {
      toast.error(
        "Upload failed",
        error instanceof Error ? error.message : undefined,
      );
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Link2
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden
          />
          <Input
            value={value}
            onChange={(event) => {
              setFailed(false);
              onChange(event.target.value);
            }}
            placeholder={placeholder}
            className="h-9 pl-8 text-xs"
            aria-label="Image URL"
          />
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="shrink-0"
          loading={uploading}
          onClick={() => fileRef.current?.click()}
        >
          {uploading ? null : <Upload className="h-3.5 w-3.5" aria-hidden />}
          Upload
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/tiff"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void upload(file);
          }}
        />
      </div>

      {value ? (
        <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
          {failed ? (
            <div className="flex h-24 flex-col items-center justify-center gap-1 text-[11px] text-slate-400">
              <ImagePlus className="h-4 w-4" aria-hidden />
              Preview unavailable
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={value}
              alt="Image preview"
              className="h-28 w-full object-contain"
              loading="lazy"
              onError={() => setFailed(true)}
            />
          )}
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label="Remove image"
            className="absolute right-1.5 top-1.5 rounded-md bg-white/90 p-1 text-slate-500 shadow-sm ring-1 ring-slate-200 transition hover:text-rose-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
          {uploading ? (
            <div className="absolute inset-0 flex items-center justify-center bg-white/70">
              <Loader2 className="h-5 w-5 animate-spin text-brand-600" aria-hidden />
            </div>
          ) : null}
        </div>
      ) : null}

      <p className="text-[10px] leading-relaxed text-slate-400">
        Uploaded images are validated, stripped of metadata and stored as WebP.
      </p>
    </div>
  );
}
