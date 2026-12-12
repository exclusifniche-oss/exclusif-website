import Box from "@mui/material/Box";
import {
  DELIVERY_AREAS,
  deliveryCostText,
  deliveryTimeText,
} from "@/constants/delivery";
import { brand } from "@/theme/tokens";

const tzs = (amount: number) =>
  `TZS ${Math.round(amount).toLocaleString("en-US")}`;

const hiddenText = {
  position: "absolute",
  width: "1px",
  height: "1px",
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;

/** Where we deliver, how long and what it costs, from constants/delivery (the checkout reads the same list). */
export const DeliveryAreasTable = () => (
  <Box sx={{ overflowX: "auto", mt: 1 }}>
    <Box
      component="table"
      sx={{
        width: "100%",
        minWidth: 300,
        borderCollapse: "collapse",
        fontSize: 14,
        lineHeight: 1.5,
        "& th, & td": {
          textAlign: "left",
          verticalAlign: "top",
          py: 1.5,
          pr: 2,
          borderBottom: `1px solid ${brand.stone}`,
        },
        "& thead th": {
          typography: "eyebrowSm",
          color: brand.ink,
          borderBottomColor: brand.ink,
        },
        "& tbody th": { color: brand.ink, fontWeight: 400 },
        "& td": { color: brand.muted },
      }}
    >
      <Box component="caption" sx={hiddenText}>
        Delivery areas, times and costs
      </Box>
      <thead>
        <tr>
          <th scope="col">Area</th>
          <th scope="col">Delivery time</th>
          <th scope="col">Cost</th>
        </tr>
      </thead>
      <tbody>
        {DELIVERY_AREAS.map((area) => (
          <tr key={area.id}>
            <th scope="row">{area.area}</th>
            <td>{deliveryTimeText(area)}</td>
            <td>{deliveryCostText(area, tzs)}</td>
          </tr>
        ))}
      </tbody>
    </Box>
  </Box>
);
