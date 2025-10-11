
"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { CaseSensitive } from "lucide-react";
import { useFontSize } from "./font-size-provider";

export default function FontSizeSwitcher() {
  const { fontSize, setFontSize } = useFontSize();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon">
          <CaseSensitive />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="z-[2100]">
        <DropdownMenuRadioGroup
          value={fontSize}
          onValueChange={(value) => setFontSize(value as any)}
        >
          <DropdownMenuRadioItem value="sm">Small</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="base">Medium</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="lg">Large</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
