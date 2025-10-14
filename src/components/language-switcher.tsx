
"use client";

import { useLocale } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Languages, Loader2 } from "lucide-react";

export default function LanguageSwitcher() {
  const [isPending, startTransition] = useTransition();
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  const onSelectChange = (nextLocale: string) => {
    startTransition(() => {
      // The pathname returned by `usePathname` includes the current locale.
      // We need to remove it before adding the new one.
      const newPath = pathname.startsWith(`/${locale}`)
        ? pathname.substring(`/${locale}`.length) || '/'
        : pathname;
      
      router.replace(`/${nextLocale}${newPath}`);
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" disabled={isPending}>
          {isPending ? <Loader2 className="animate-spin" /> : <Languages />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="z-[2100]">
        <DropdownMenuItem
          onClick={() => onSelectChange("en")}
          disabled={locale === "en"}
        >
          English
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => onSelectChange("es")}
          disabled={locale === "es"}
        >
          Español
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
