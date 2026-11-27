import { useEffect, useMemo, useRef, useState } from "react";
import { ImagePlus, X, RefreshCw } from "lucide-react";
import { cx } from "./ui";

/*
  Drag-and-drop (or click) image picker with preview.
  <ImageDrop file={file} existingUrl={url} onChange={(file|null) => …} />
*/
export default function ImageDrop({
  file,
  existingUrl = "",
  onChange,
  accept = "image/jpeg,image/png,image/webp",
  aspect = "aspect-video",
  fit = "object-cover",
  label = "Drop an image here or click to browse",
  hint = "JPG, PNG or WebP",
  className = "",
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : ""), [file]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const shown = preview || existingUrl;

  const pick = (f) => {
    if (f && f.type.startsWith("image/")) onChange(f);
  };

  return (
    <div className={className}>
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          pick(e.dataTransfer.files?.[0]);
        }}
        className={cx(
          "group relative flex w-full cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40",
          aspect,
          dragging
            ? "border-white bg-white/[0.08]"
            : "border-white/15 bg-white/[0.02] hover:border-white/35 hover:bg-white/[0.04]",
        )}
      >
        {shown ? (
          <>
            <img src={shown} alt="" className={cx("absolute inset-0 h-full w-full", fit, fit === "object-contain" && "p-4")} />
            <div className="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 transition-opacity group-hover:opacity-100">
              <span className="flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-black">
                <RefreshCw className="h-3.5 w-3.5" /> Replace
              </span>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center px-4 text-center">
            <ImagePlus className="h-6 w-6 text-white/40" />
            <p className="mt-2 text-sm text-white/60">{label}</p>
            <p className="mt-0.5 text-xs text-white/35">{hint}</p>
          </div>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
      {file && (
        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-white/45">
          <span className="truncate">{file.name}</span>
          <button
            type="button"
            onClick={() => onChange(null)}
            className="flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-3 w-3" /> Remove
          </button>
        </div>
      )}
    </div>
  );
}
