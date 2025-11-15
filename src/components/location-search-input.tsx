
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
}

export default function LocationSearchInput({
  value,
  onValueChange,
  placeholder,
  className,
  ...props
}: LocationSearchInputProps) {
  const [searchQuery, setSearchQuery] = useState(value);
  const [results, setResults] = useState<LocationSearchResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isSearching, startSearchTransition] = useTransition();
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Sync internal state if the parent form value changes externally
    if (value !== searchQuery) {
      setSearchQuery(value);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  useEffect(() => {
    if (debouncedSearchQuery.length < 3) {
      setResults([]);
      setIsOpen(false);
      return;
    }

    // Ensure we don't re-search for the same selected value
    if (debouncedSearchQuery === value && results.length > 0) {
      return;
    }

    startSearchTransition(async () => {
      const searchResults = await searchLocations(debouncedSearchQuery);
      setResults(searchResults);
      setIsOpen(searchResults.length > 0);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearchQuery]);

  const handleSelect = (locationName: string) => {
    onValueChange(locationName);
    setSearchQuery(locationName);
    setIsOpen(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newQuery = e.target.value;
    setSearchQuery(newQuery);
    onValueChange(newQuery); // Update parent form value as user types
  };
  
  const handleClear = () => {
      onValueChange("");
      setSearchQuery("");
      setIsOpen(false);
      inputRef.current?.focus();
  }

  // Use a ref to get the width of the trigger element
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
      <PopoverTrigger asChild ref={triggerRef} className="w-full">
        <div className="relative w-full flex-grow">
          <Input
            type="text"
            placeholder={placeholder}
            value={searchQuery}
            onChange={handleInputChange}
            className={cn("pr-16 w-full", className)}
            autoComplete="off"
            ref={inputRef}
            {...props}
          />
          <div className="absolute inset-y-0 right-0 flex items-center pr-2 z-10">
             {searchQuery && (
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
                onClick={() => handleSelect(result.name)}
                className="text-left p-2 hover:bg-accent text-sm"
              >
                {result.name}
              </button>
            ))}
          </div>
        ) : (
          !isSearching && debouncedSearchQuery.length >= 3 && (
            <p className="p-4 text-sm text-muted-foreground">No results found.</p>
          )
        )}
      </PopoverContent>
    </Popover>
  );
}
