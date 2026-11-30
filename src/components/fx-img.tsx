import Image from "next/image";

function isRemote(src: string) {
  return src.startsWith("http://") || src.startsWith("https://") || src.startsWith("data:") || src.startsWith("blob:");
}

/** Avatars and small assets. Remote and data URLs skip the image optimizer. */
export function FxImg({
  src,
  alt = "",
  width,
  height,
  className,
}: {
  src: string;
  alt?: string;
  width: number;
  height: number;
  className?: string;
}) {
  return <Image src={src} alt={alt} width={width} height={height} className={className} unoptimized={isRemote(src)} />;
}
