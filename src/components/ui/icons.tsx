/**
 * Every icon the site uses, in one place: thin-line (1.5px) icons from
 * lucide-react, as in the design. Swap the set here and nowhere else.
 * Brand marks lucide no longer ships (Instagram, TikTok) are drawn below in
 * the same line style.
 */
import type { SVGProps } from "react";

export {
  AlignJustify as MenuIcon,
  ArrowLeft as ArrowLeftIcon,
  ArrowRight as ArrowRightIcon,
  Check as CheckIcon,
  ChevronDown as ChevronDownIcon,
  ChevronLeft as ChevronLeftIcon,
  ChevronRight as ChevronRightIcon,
  Copy as CopyIcon,
  Download as DownloadIcon,
  Heart as HeartIcon,
  Leaf as LeafIcon,
  Mail as MailIcon,
  MapPin as MapPinIcon,
  MessageCircle as WhatsAppIcon,
  Minus as MinusIcon,
  Moon as MoonIcon,
  Package as PackageIcon,
  Paperclip as PaperclipIcon,
  Phone as PhoneIcon,
  Plus as PlusIcon,
  Search as SearchIcon,
  ShieldCheck as ShieldIcon,
  ShoppingBag as BagIcon,
  SlidersHorizontal as FiltersIcon,
  Snowflake as SnowflakeIcon,
  Sparkles as SparklesIcon,
  Trees as TreesIcon,
  Wind as WindIcon,
  Star as StarIcon,
  Sun as SunIcon,
  Flower as FlowerIcon,
  Truck as TruckIcon,
  UserRound as UserIcon,
  X as CloseIcon,
} from "lucide-react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number; strokeWidth?: number };

export const InstagramIcon = ({ size = 24, strokeWidth = 1.5, ...rest }: IconProps) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
    {...rest}
  >
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
  </svg>
);

export const TikTokIcon = ({ size = 24, strokeWidth = 1.5, ...rest }: IconProps) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
    {...rest}
  >
    <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" />
    <path d="M14 3c.4 2.6 2.2 4.4 5 4.7" />
  </svg>
);

/** Standard size/stroke for header and inline icons. */
export const ICON = { size: 20, strokeWidth: 1.5 } as const;
export const ICON_SM = { size: 16, strokeWidth: 1.5 } as const;
