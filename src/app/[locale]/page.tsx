"use client";

import { useState, useTransition } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Loader2,
  PanelLeftOpen,
} from "lucide-react";
import { getRouteAndLandmarks, reverseGeocode } from "@/app/actions";
import type { RouteData, Point } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import ControlsPanel from "@/components/controls-panel";

const GeoMap = dynamic(() => import('@/components/geo-map'), {
  ssr: false,
  loading: () => <div className="w-full h-full bg-muted flex items-center justify-center"><Loader2 className="animate-spin" /></div>
});

const formSchema = z.object({
  stops: z.array(z.object({ value: z.string().min(2, "City name must be at least 2 characters.") })),
  units: z.enum(["km", "miles"]),
  vehicle: z.enum(["driving", "bike", "foot", "motorcycle"]),
});

const defaultFormValues = {
  stops: [{ value: "" }, { value: "" }],
  units: "km" as const,
  vehicle: "motorcycle" as const,
};

export default function GeoDistanceFinderPage() {
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<RouteData | null>(null);
  const [selectedRoute, setSelectedRoute] = useState(0);
  const [routeError, setRouteError] = useState<string | null>(null);
  const { toast } = useToast();
  const t = useTranslations('GeoDistanceFinderPage');

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: defaultFormValues,
  });

  const { fields, append, remove, insert, swap } = useFieldArray({
    control: form.control,
    name: "stops",
  });

  function onSubmit(values: z.infer<typeof formSchema>) {
    if (values.stops.length < 2) {
      toast({
        variant: "destructive",
        title: t('errorTitle'),
        description: t('minStopsError'),
      });
      return;
    }

    setResult(null);
    setRouteError(null);
    setSelectedRoute(0);
    startTransition(async () => {
      const response = await getRouteAndLandmarks(values);
      if (response.error) {
        setRouteError(response.error);
        setResult(null);
      } else {
        setResult(response.data || null);
        setRouteError(null);
      }
    });
  }

  function handleClear() {
    form.reset(defaultFormValues);
    setResult(null);
    setRouteError(null);
    setSelectedRoute(0);
  }

  const handleMapClick = async (coords: Point) => {
    startTransition(async () => {
      const { name, error } = await reverseGeocode(coords);
      if (error) {
        toast({
          variant: 'destructive',
          title: t('errorTitle'),
          description: error,
        });
        return;
      }
      if (name) {
        const stops = form.getValues('stops');
        const emptyStopIndex = stops.findIndex(stop => stop.value === '');
        
        let toastDescription = '';
        if (emptyStopIndex !== -1) {
          form.setValue(`stops.${emptyStopIndex}.value`, name, { shouldValidate: true });
          toastDescription = t('stopSetToast', {number: emptyStopIndex + 1, name});
        } else {
          insert(stops.length - 1, { value: name });
          toastDescription = t('newStopToast', {name});
        }
        toast({
          title: t('locationAddedToast'),
          description: toastDescription,
        });
      }
    });
  };

  const controlsPanelProps = {
    form,
    onSubmit,
    fields,
    append,
    remove,
    insert,
    swap,
    isPending,
    handleClear,
    result,
    routeError,
    selectedRoute,
    setSelectedRoute,
  };


  return (
    <div className="relative h-screen w-full md:flex">
      {/* --- Desktop Sidebar --- */}
      <aside className="hidden md:block w-[400px] lg:w-[450px] h-full overflow-y-auto bg-card">
        <ControlsPanel {...controlsPanelProps} />
      </aside>

      {/* --- Mobile Sheet --- */}
      <div className="md:hidden absolute top-4 left-1/2 -translate-x-1/2 z-10">
        <Sheet>
          <SheetTrigger asChild>
            <Button size="icon">
              <PanelLeftOpen />
              <span className="sr-only">{t('showControls')}</span>
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[85vw] max-w-sm p-0">
            <SheetHeader className="sr-only">
              <SheetTitle>{t('title')}</SheetTitle>
              <SheetDescription>{t('description')}</SheetDescription>
            </SheetHeader>
             <ControlsPanel {...controlsPanelProps} isMobile={true} />
          </SheetContent>
        </Sheet>
      </div>

      <main className="flex-1 h-full">
        <GeoMap
          waypoints={result?.waypoints}
          routes={result?.routes}
          selectedRoute={selectedRoute}
          onMapClick={handleMapClick}
        />
      </main>
    </div>
  );
}
