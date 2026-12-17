import { Image, Pressable, type ImageSourcePropType } from "react-native";
import { Link } from "expo-router";

const LONG: ImageSourcePropType = require("@/assets/logo/smart-long-dark.png");
const SHORT: ImageSourcePropType = require("@/assets/logo/smart.png");

type Variant = "long" | "icon" | "symbol" | "brand";

type LogoProps = {
  variant: Variant;
  redirect?: string;
  /** Ancho en px; por defecto el de la variante. */
  width?: number;
  className?: string;
  alt?: string;
};

const VARIANTS: Record<
  Variant,
  { source: ImageSourcePropType; width: number; aspectRatio: number }
> = {
  long: { source: LONG, width: 160, aspectRatio: 1895 / 336 },
  brand: { source: LONG, width: 320, aspectRatio: 1895 / 336 },
  icon: { source: SHORT, width: 44, aspectRatio: 882 / 394 },
  symbol: { source: SHORT, width: 72, aspectRatio: 882 / 394 },
};

export function Logo({
  variant,
  redirect,
  width: widthProp,
  className,
  alt = "Smart Mobile",
}: LogoProps) {
  const { source, width: defaultWidth, aspectRatio } = VARIANTS[variant];
  const width = widthProp ?? defaultWidth;
  const image = (
    <Image
      source={source}
      accessibilityLabel={alt}
      resizeMode="contain"
      className={className}
      style={{ width, maxWidth: "100%", aspectRatio }}
    />
  );

  if (!redirect) return image;
  return (
    <Link href={redirect as never} asChild>
      <Pressable accessibilityRole="link">{image}</Pressable>
    </Link>
  );
}

export default Logo;
