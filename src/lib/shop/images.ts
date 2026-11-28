import craftsmanship from "@/assets/craftsmanship.jpg";
import editorial from "@/assets/editorial-smile.jpg";
import hero from "@/assets/hero-grillz.jpg";
import materials from "@/assets/materials-lineup.jpg";
import bottomSet from "@/assets/style-bottom-set.jpg";
import customBridge from "@/assets/style-custom-bridge.jpg";
import singleFang from "@/assets/style-single-fang.jpg";

// Built-in photos the owner can pick for products without uploading anything.
export const BUILT_IN_IMAGES: Record<string, { src: string; label: string }> = {
  "style-bottom-set": { src: bottomSet, label: "Bottom set" },
  "style-single-fang": { src: singleFang, label: "Single fang" },
  "style-custom-bridge": { src: customBridge, label: "Open-face bridge" },
  "editorial-smile": { src: editorial, label: "Editorial smile" },
  "hero-grillz": { src: hero, label: "Hero macro" },
  "materials-lineup": { src: materials, label: "Materials lineup" },
  craftsmanship: { src: craftsmanship, label: "Craftsmanship" },
};

export function imageSrc(image: string) {
  if (image.startsWith("asset:")) return BUILT_IN_IMAGES[image.slice(6)]?.src ?? hero;
  if (/^https:\/\//.test(image)) return image;
  return hero;
}
