import Image from "next/image";

const HUES = [265, 30, 20, 190, 330, 150, 220, 48];

function hashTitle(title: string): number {
  let h = 0;
  for (let i = 0; i < title.length; i++) {
    h = (h * 31 + title.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function isCloudinaryUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.hostname === "res.cloudinary.com";
  } catch {
    return false;
  }
}

type ThumbnailProps = {
  title: string;
  imageUrl: string | null;
  heightClass?: string;
  className?: string;
};

export function Thumbnail({
  title,
  imageUrl,
  heightClass = "h-[160px]",
  className = "",
}: ThumbnailProps) {
  const cleanUrl = imageUrl && imageUrl.trim() !== "" ? imageUrl.trim() : null;

  if (cleanUrl) {
    return (
      <div
        className={`relative w-full ${heightClass} rounded-[12px] bg-[var(--bg-raised)] border border-[var(--border)] overflow-hidden ${className}`}
      >
        {isCloudinaryUrl(cleanUrl) ? (
          <Image
            src={cleanUrl}
            alt={title}
            fill
            sizes="(max-width: 768px) 100vw, 320px"
            className="object-cover"
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cleanUrl}
            alt={title}
            loading="lazy"
            className="w-full h-full object-cover"
          />
        )}
      </div>
    );
  }

  const hash = hashTitle(title);
  const hue = HUES[hash % HUES.length];
  const variant = hash % 3; // 0: hero, 1: split, 2: gallery

  return (
    <div
      className={`relative w-full ${heightClass} rounded-[12px] bg-[var(--bg-raised)] border border-[var(--border)] px-3.5 py-3 flex flex-col gap-2.5 overflow-hidden ${className}`}
    >
      {/* Top browser bar */}
      <div className="flex items-center gap-1.5">
        <span className="w-[9px] h-[9px] rounded-[3px] bg-white/[0.26]" />
        <span className="flex-1" />
        <span className="w-4 h-[3px] rounded-[2px] bg-white/[0.12]" />
        <span className="w-4 h-[3px] rounded-[2px] bg-white/[0.12]" />
        <span className="w-4 h-[3px] rounded-[2px] bg-white/[0.12]" />
        <span
          style={{ backgroundColor: `hsla(${hue}, 45%, 68%, 0.78)` }}
          className="w-5 h-2 rounded-[3px] ml-1"
        />
      </div>

      {variant === 0 && (
        <div className="flex-1 flex flex-col items-center justify-center gap-1.5">
          <span className="w-[62%] h-[7px] rounded-[3px] bg-white/[0.28]" />
          <span className="w-[44%] h-[7px] rounded-[3px] bg-white/[0.28]" />
          <span className="w-[54%] h-[3px] rounded-[2px] mt-0.5 bg-white/[0.1]" />
          <span
            style={{ backgroundColor: `hsla(${hue}, 45%, 68%, 0.78)` }}
            className="w-10 h-2.5 rounded-[4px] mt-1.5"
          />
        </div>
      )}

      {variant === 1 && (
        <div className="flex-1 flex gap-3 items-stretch">
          <div className="flex-1 flex flex-col justify-center gap-1.5">
            <span className="w-[90%] h-[6px] rounded-[3px] bg-white/[0.28]" />
            <span className="w-[70%] h-[6px] rounded-[3px] bg-white/[0.28]" />
            <span className="w-[80%] h-[3px] rounded-[2px] mt-0.5 bg-white/[0.1]" />
            <span
              style={{ backgroundColor: `hsla(${hue}, 45%, 68%, 0.78)` }}
              className="w-9 h-2 rounded-[4px] mt-1.5"
            />
          </div>
          <div
            style={{ backgroundColor: `hsla(${hue}, 26%, 35%, 0.45)` }}
            className="w-[42%] rounded-[7px]"
          />
        </div>
      )}

      {variant === 2 && (
        <div className="flex-1 grid grid-cols-3 gap-1.5">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span
              key={i}
              style={{
                backgroundColor:
                  i === 1
                    ? `hsla(${hue}, 28%, 38%, 0.55)`
                    : "rgba(255,255,255,0.06)",
              }}
              className="rounded-[5px]"
            />
          ))}
        </div>
      )}
    </div>
  );
}
