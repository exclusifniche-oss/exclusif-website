import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";
import { ProductCardSkeleton } from "@/components/product-card";
import { Frame } from "@/components/ui/primitives";
import { brand } from "@/theme/tokens";

/**
 * What a page looks like while it is on its way (each route's loading.tsx):
 * the same frame, columns and proportions as the page itself, so nothing
 * jumps when it arrives. Screen readers hear one "Loading …" line.
 */

const hiddenText = {
  position: "absolute",
  width: "1px",
  height: "1px",
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;

const Loading = ({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) => (
  <Box role="status" aria-busy="true">
    <Box component="span" sx={hiddenText}>
      {label}
    </Box>
    <Box aria-hidden>{children}</Box>
  </Box>
);

const PhotoSkeleton = ({ ratio = "4 / 5" }: { ratio?: string }) => (
  <Skeleton variant="rectangular" sx={{ aspectRatio: ratio, height: "auto" }} />
);

/** The shop's product grid: 2 columns on phones, 3 from md, 4 from lg. */
export const ProductGridSkeleton = ({ count = 8 }: { count?: number }) => (
  <Box
    sx={{
      display: "grid",
      gap: { xs: "28px 12px", md: "40px 24px" },
      gridTemplateColumns: {
        xs: "repeat(2, minmax(0, 1fr))",
        md: "repeat(3, minmax(0, 1fr))",
        lg: "repeat(4, minmax(0, 1fr))",
      },
    }}
  >
    {Array.from({ length: count }, (_, index) => (
      <ProductCardSkeleton key={index} />
    ))}
  </Box>
);

export const ShopSkeleton = () => (
  <Loading label="Loading the fragrances…">
    <Frame>
      <Box
        sx={{
          pt: { xs: 5, md: 8 },
          pb: { xs: 4, md: 5 },
          borderBottom: `1px solid ${brand.stone}`,
        }}
      >
        <Skeleton width={120} height={16} sx={{ mb: 2 }} />
        <Skeleton width="min(420px, 70%)" height={56} />
      </Box>
      <Skeleton
        variant="rectangular"
        height={96}
        sx={{ mt: { xs: 4, md: 5 } }}
      />
      <Box sx={{ display: "flex", gap: 1.5, py: 3 }}>
        <Skeleton variant="rectangular" width={96} height={36} />
        <Skeleton variant="rectangular" width={96} height={36} />
        <Skeleton
          variant="rectangular"
          width={96}
          height={36}
          sx={{ ml: "auto" }}
        />
      </Box>
      <Box sx={{ pb: { xs: 8, md: 10 } }}>
        <ProductGridSkeleton />
      </Box>
    </Frame>
  </Loading>
);

export const ProductPageSkeleton = () => (
  <Loading label="Loading the fragrance…">
    <Frame>
      <Skeleton
        width={200}
        height={16}
        sx={{ mt: { xs: 3, md: 4 }, mb: { xs: 3, md: 5 } }}
      />
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "1.05fr 1fr" },
          gap: { xs: 4, md: 6, lg: 8 },
          pb: { xs: 8, md: 10 },
        }}
      >
        <PhotoSkeleton />
        <Box>
          <Skeleton width={110} height={16} />
          <Skeleton width="80%" height={64} sx={{ mt: 1 }} />
          <Skeleton width="40%" height={20} />
          <Skeleton width="30%" height={32} sx={{ mt: 3 }} />
          <Box sx={{ display: "flex", gap: 1, mt: 4 }}>
            {[0, 1, 2].map((index) => (
              <Skeleton
                key={index}
                variant="rectangular"
                width={88}
                height={44}
              />
            ))}
          </Box>
          <Skeleton variant="rectangular" height={52} sx={{ mt: 4 }} />
          <Skeleton width="90%" sx={{ mt: 4 }} />
          <Skeleton width="75%" />
          <Skeleton width="60%" />
        </Box>
      </Box>
    </Frame>
  </Loading>
);

const HouseCardSkeleton = () => (
  <Box>
    <PhotoSkeleton />
    <Skeleton width="50%" height={32} sx={{ mt: 2.5 }} />
    <Skeleton width="30%" />
  </Box>
);

export const HousesSkeleton = () => (
  <Loading label="Loading the houses…">
    <Frame sx={{ pt: { xs: 6, md: 9 }, pb: { xs: 5, md: 6 } }}>
      <Skeleton width={110} height={16} />
      <Skeleton width="min(560px, 85%)" height={96} sx={{ mt: 2 }} />
      <Skeleton width="min(520px, 90%)" sx={{ mt: 3 }} />
      <Skeleton width="min(420px, 70%)" />
    </Frame>
    <Box sx={{ borderBlock: `1px solid ${brand.stone}` }}>
      <Frame sx={{ py: 2 }}>
        <Skeleton width="min(520px, 90%)" height={20} />
      </Frame>
    </Box>
    <Frame sx={{ py: { xs: 6, md: 8 } }}>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            sm: "1fr 1fr",
            lg: "repeat(3, 1fr)",
          },
          gap: { xs: 5, md: "56px 24px" },
        }}
      >
        {Array.from({ length: 6 }, (_, index) => (
          <HouseCardSkeleton key={index} />
        ))}
      </Box>
    </Frame>
  </Loading>
);

export const HouseSkeleton = () => (
  <Loading label="Loading the house…">
    <Skeleton variant="rectangular" sx={{ height: { xs: 320, md: 488 } }} />
    <Frame>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "1fr 1.1fr" },
          gap: { xs: 5, md: 8 },
          py: { xs: 6, md: 8 },
          borderBottom: `1px solid ${brand.stone}`,
        }}
      >
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 4,
            alignContent: "start",
          }}
        >
          {[0, 1, 2].map((index) => (
            <Box key={index}>
              <Skeleton width={80} height={16} />
              <Skeleton width={120} height={30} />
            </Box>
          ))}
        </Box>
        <Box>
          <Skeleton width="95%" />
          <Skeleton width="90%" />
          <Skeleton width="70%" />
        </Box>
      </Box>
      <Box sx={{ py: { xs: 6, md: 8 } }}>
        <ProductGridSkeleton />
      </Box>
    </Frame>
  </Loading>
);
