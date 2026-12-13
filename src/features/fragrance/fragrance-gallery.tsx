"use client";

import Image from "next/image";
import { useState } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Dialog from "@mui/material/Dialog";
import IconButton from "@mui/material/IconButton";
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon, ICON } from "@/components/ui/icons";
import { brand } from "@/theme/tokens";

export const FragranceGallery = ({ images, name }: { images: string[]; name: string }) => {
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [touchX, setTouchX] = useState<number | null>(null);
  const count = images.length;
  const go = (delta: number) => setIndex((i) => (i + delta + count) % count);

  if (!count) {
    return <Box sx={{ aspectRatio: "4 / 5", bgcolor: "rgba(221,213,202,0.4)" }} />;
  }

  return (
    <Box sx={{ display: "flex", gap: 2, flexDirection: { xs: "column-reverse", md: "row" } }}>
      {count > 1 ? (
        <Box
          role="tablist"
          aria-label="Photos"
          sx={{ display: "flex", flexDirection: { xs: "row", md: "column" }, gap: 1.5, flexShrink: 0 }}
        >
          {images.map((src, i) => (
            <ButtonBase
              key={src}
              role="tab"
              aria-selected={i === index}
              aria-label={`Photo ${i + 1} of ${count}`}
              onClick={() => setIndex(i)}
              sx={{
                position: "relative",
                width: { xs: 56, md: 68 },
                aspectRatio: "4 / 5",
                outline: i === index ? `1px solid ${brand.ink}` : "1px solid transparent",
                outlineOffset: 2,
                opacity: i === index ? 1 : 0.75,
                "&:hover": { opacity: 1 },
              }}
            >
              <Image src={src} alt={`${name} — photo ${i + 1}`} fill sizes="68px" style={{ objectFit: "cover" }} />
            </ButtonBase>
          ))}
        </Box>
      ) : null}
      <ButtonBase
        onClick={() => setZoom(true)}
        aria-label="Open photo full screen"
        onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX === null) return;
          const dx = e.changedTouches[0].clientX - touchX;
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
          setTouchX(null);
        }}
        sx={{ position: "relative", flex: 1, aspectRatio: "4 / 5", bgcolor: "rgba(221,213,202,0.4)", cursor: "zoom-in", overflow: "hidden" }}
      >
        <Image
          src={images[index]}
          alt={`${name} — photo ${index + 1}`}
          fill
          priority
          fetchPriority={index === 0 ? "high" : undefined}
          sizes="(min-width: 900px) 45vw, 100vw"
          style={{ objectFit: "cover" }}
        />
        {count > 1 ? (
          <Box sx={{ position: "absolute", bottom: 12, left: 0, right: 0, display: { xs: "flex", md: "none" }, justifyContent: "center", gap: 0.75 }}>
            {images.map((src, i) => (
              <Box key={src} sx={{ width: 6, height: 6, bgcolor: i === index ? brand.ink : "rgba(20,17,15,0.25)" }} />
            ))}
          </Box>
        ) : null}
      </ButtonBase>

      <Dialog fullScreen open={zoom} onClose={() => setZoom(false)} aria-label={`${name} photos`}>
        <Box sx={{ position: "relative", width: 1, height: 1, bgcolor: brand.ivory }}>
          <Image src={images[index]} alt={`${name} — photo ${index + 1}`} fill sizes="100vw" style={{ objectFit: "contain" }} />
          <IconButton aria-label="Close" onClick={() => setZoom(false)} sx={{ position: "absolute", top: 16, right: 16, bgcolor: brand.paper }}>
            <CloseIcon {...ICON} />
          </IconButton>
          {count > 1 ? (
            <>
              <IconButton aria-label="Previous photo" onClick={() => go(-1)} sx={{ position: "absolute", left: 16, top: "50%", bgcolor: brand.paper }}>
                <ChevronLeftIcon {...ICON} />
              </IconButton>
              <IconButton aria-label="Next photo" onClick={() => go(1)} sx={{ position: "absolute", right: 16, top: "50%", bgcolor: brand.paper }}>
                <ChevronRightIcon {...ICON} />
              </IconButton>
            </>
          ) : null}
        </Box>
      </Dialog>
    </Box>
  );
};
