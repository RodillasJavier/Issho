/**
 * src/constants/footerLinks.ts
 *
 * The links shown in the site footer.
 */
import {
  CoffeeIcon,
  createLucideIcon,
  MailIcon,
  MessageSquareIcon,
  type LucideIcon,
} from "lucide-react";

// lucide-react ships no brand icons.
const GitHubIcon = createLucideIcon("github", [
  [
    "path",
    {
      d: "M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4",
      key: "body",
    },
  ],
  ["path", { d: "M9 18c-4.51 2-5-2-7-2", key: "tail" }],
]);

export interface FooterLink {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  /** Opens in a new tab with rel="noopener noreferrer". */
  external?: boolean;
}

export const FOOTER_LINKS: FooterLink[] = [
  {
    id: "email",
    label: "Email",
    href: "mailto:isshoanime@gmail.com",
    icon: MailIcon,
  },
  {
    id: "feedback",
    label: "Feedback",
    href: "https://docs.google.com/forms/d/e/1FAIpQLSfhIkO2jTj9DwGMeqmekJzlxedHLge2ZNcudsVp3JI_4J1AyQ/viewform",
    icon: MessageSquareIcon,
    external: true,
  },
  {
    id: "support",
    label: "Support",
    href: "https://buymeacoffee.com/rodillasjavier",
    icon: CoffeeIcon,
    external: true,
  },
  {
    id: "github",
    label: "GitHub",
    href: "https://github.com/RodillasJavier/Issho",
    icon: GitHubIcon,
    external: true,
  },
];
