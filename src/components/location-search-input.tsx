
"use client";

import React, { useState, useEffect, useRef, useTransition } from "react";
import { Loader2, Search, XCircle } from "lucide-react";
import { useDebounce } from "@/hooks/use-debounce";
import { searchLocations } from "@/app/actions";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { LocationSearchResult } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";

interface LocationSearchInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  value: string;
  onValueChange: (value: string) => void;
  onSelect?: (locationName: string) => void;
}

export default function LocationSearchInput({
  value,
  onValueChange,
  onSelect,
  placeholder,
  className,
  ...props
}: LocationSearchInputProps) {
  const [results, setResults] = useState<LocationSearchResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isSearching, startSearchTransition] = useTransition();
  const debouncedValue = useDebounce(value, 300);
  const inputRef = useRef<HTMLInputElement>(null);
  const selectionMadeRef = useRef(false);

  useEffect(() => {
    if (selectionMadeRef.current) {
      selectionMadeRef.current = false;
      return;
    }

    if (debouncedValue.length < 3) {
      setResults([]);
      setIsOpen(false);
      return;
    }

    startSearchTransition(async () => {
      const searchResults = await searchLocations(debouncedValue);
      setResults(searchResults);
      setIsOpen(searchResults.length > 0);
    });
  }, [debouncedValue]);

  const handleSelect = (locationName: string) => {
    selectionMadeRef.current = true;
    if (onSelect) {
      onSelect(locationName);
    } else {
      onValueChange(locationName);
    }
    setIsOpen(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onValueChange(e.target.value);
  };
  
  const handleClear = () => {
      onValueChange("");
      setResults([]);
      setIsOpen(false);
      inputRef.current?.focus();
  }

  const [triggerWidth, setTriggerWidth] = useState(0);
  useEffect(() => {
    if (inputRef.current) {
        const resizeObserver = new ResizeObserver(entries => {
            for (let entry of entries) {
                setTriggerWidth(entry.contentRect.width);
            }
        });
        resizeObserver.observe(inputRef.current);
        return () => resizeObserver.disconnect();
    }
  }, []);

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild className="w-full">
        <div className="relative w-full flex-grow">
          <Input
            type="text"
            placeholder={placeholder}
            value={value}
            onChange={handleInputChange}
            className={cn("pr-16 w-full", className)}
            autoComplete="off"
            ref={inputRef}
            {...props}
          />
          <div className="absolute inset-y-0 right-0 flex items-center pr-2 z-10">
             {value && (
                <Button variant="ghost" size="icon" type="button" onClick={handleClear} className="h-7 w-7">
                    <XCircle className="text-muted-foreground" />
                </Button>
            )}
            {isSearching ? <Loader2 className="animate-spin text-muted-foreground" /> : <Search className="text-muted-foreground" />}
          </div>
        </div>
      </PopoverTrigger>
      <PopoverContent className="p-0 z-[2100]" style={{width: `${triggerWidth}px`}} onOpenAutoFocus={(e) => e.preventDefault()}>
        {results.length > 0 ? (
          <div className="flex flex-col">
            {results.map((result) => (
              <button
                key={result.id}
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelect(result.name);
                }}
                className="text-left p-2 hover:bg-accent text-sm"
              >
                {result.name}
              </button>
            ))}
          </div>
        ) : (
          !isSearching && debouncedValue.length >= 3 && (
            <p className="p-4 text-sm text-muted-foreground">No results found.</p>
          )
        )}
      </PopoverContent>
    </Popover>
  );
}
