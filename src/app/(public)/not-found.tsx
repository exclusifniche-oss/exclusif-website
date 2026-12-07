import NextLink from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { ProductGrid } from "@/components/product-card";
import { Eyebrow, Frame, SectionHeading } from "@/components/ui/primitives";
import { getCatalog } from "@/services/catalog/catalog.service";
import { brand } from "@/theme/tokens";

export default async function NotFound() {
  const { fragrances } = await getCatalog();
  const suggestions = (fragrances.filter((f) => f.isBestseller).length ? fragrances.filter((f) => f.isBestseller) : fragrances).slice(0, 4);

  return (
    <Frame sx={{ pb: { xs: 10, md: 14 } }}>
      <Box sx={{ py: { xs: 10, md: 14 }, textAlign: "center" }}>
        <Eyebrow>Page not found</Eyebrow>
        <Typography variant="h1" sx={{ mt: 3, fontSize: { xs: 42, md: 64 } }}>
          This page has evaporated.
        </Typography>
        <Typography sx={{ mt: 2.5, mx: "auto", maxWidth: 440, fontSize: 15, color: brand.muted }}>
          The link may be old, or the fragrance may have left the collection. Here are a few worth knowing instead.
        </Typography>
        <Box sx={{ mt: 4, display: "flex", gap: 1.5, justifyContent: "center", flexWrap: "wrap" }}>
          <Button variant="contained" component={NextLink} href="/shop">
            Explore the collection
          </Button>
          <Button variant="outlined" component={NextLink} href="/">
            Home
          </Button>
        </Box>
      </Box>
      {suggestions.length ? (
        <>
          <SectionHeading title="You might like" />
          <ProductGrid fragrances={suggestions} />
        </>
      ) : null}
    </Frame>
  );
}
