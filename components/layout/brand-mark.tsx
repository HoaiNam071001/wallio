import Image from "next/image";
import { cn } from "@/lib/utils";

/** Logo Wallio — dùng chung cho sidebar, topbar và màn hình đăng nhập. */
export function BrandMark({
  className,
  size = 32,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <span
      className={cn(
        "flex items-center justify-center",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <Image
        src="/logo.svg"
        alt="Wallio"
        width={size}
        height={size}
        priority
      />
    </span>
  );
}
