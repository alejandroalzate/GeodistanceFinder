"use client";

import { useState, useTransition } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Landmark,
  Loader2,
  MapIcon,
  Route,
  Search,
  Bike,
  Car,
  Footprints,
  PlusCircle,
  XCircle,
  Navigation,
  Bike as MotorcycleIcon,
  Trash2,
  Download,
  ArrowRightLeft,
  AlertTriangle,
} from "lucide-react";
import { getRouteAndLandmarks, reverseGeocode } from "@/app/actions";
import type { RouteData, Point, Step } from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import dynamic from 'next/dynamic';
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import {useTranslations} from 'next-intl';
import LanguageSwitcher from "@/components/language-switcher";
import { ThemeSwitcher } from "@/components/theme-switcher";
import polyline from 'polyline-encoded';
import LocationSearchInput from "@/components/location-search-input";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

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
      } else {
        setResult(response.data || null);
      }
    });
  }

  function handleClear() {
    form.reset(defaultFormValues);
    setResult(null);
    setRouteError(null);
    setSelectedRoute(0);
  }

  function handleSwapStops() {
    if (fields.length < 2) return;
    const stops = form.getValues('stops');
    const startValue = stops[0].value;
    const endValue = stops[stops.length - 1].value;
    form.setValue(`stops.0.value`, endValue);
    form.setValue(`stops.${stops.length - 1}.value`, startValue);
  }
  
  function handleExportGPX() {
    if (!result || !result.routes[selectedRoute]) return;

    const route = result.routes[selectedRoute];
    const points = polyline.decode(route.geometry);

    const gpxPoints = points.map(p => `<trkpt lat="${p[0]}" lon="${p[1]}"></trkpt>`).join('\n');
    
    const gpxContent = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="GeoDistance Finder" xmlns="http://www.topografix.com/GPX/1/1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">
  <trk>
    <name>Exported Route</name>
    <trkseg>
      ${gpxPoints}
    </trkseg>
  </trk>
</gpx>`;

    const blob = new Blob([gpxContent], { type: 'application/gpx+xml' });
    const href = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = href;
    link.download = 'route.gpx';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(href);
  }

  function getDistance(meters: number) {
    if (form.getValues("units") === "miles") {
      return (meters * 0.000621371).toFixed(2);
    }
    return (meters / 1000).toFixed(2);
  }

  function getStepDistance(meters: number) {
    const units = form.getValues("units");
    if (units === "miles") {
      const feet = meters * 3.28084;
      if (feet < 1320) { // Quarter mile
        return `${feet.toFixed(0)} ft`;
      }
      return `${(meters * 0.000621371).toFixed(2)} mi`;
    }
    // Kilometers
    if (meters < 1000) {
      return `${meters.toFixed(0)} m`;
    }
    return `${(meters / 1000).toFixed(2)} km`;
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

  const allSteps = result?.routes[selectedRoute]?.legs.flatMap(leg => leg.steps) || [];

  return (
    <div className="flex h-screen w-full flex-col md:flex-row">
      <aside className="w-full md:w-[400px] lg:w-[450px] h-full overflow-y-auto p-4 bg-card">
        <div className="flex flex-col h-full">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <MapIcon className="w-8 h-8 text-primary" />
                <div>
                  <CardTitle className="font-headline text-2xl">
                    {t('title')}
                  </CardTitle>
                  <CardDescription>
                    {t('description')}
                  </CardDescription>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <LanguageSwitcher />
                <ThemeSwitcher />
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex-grow">
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(onSubmit)}
                className="space-y-6"
              >
                <div className="space-y-4">
                  <div className="space-y-2">
                    {fields.map((field, index) => {
                      let label = t('stopLabel', {number: index + 1});
                      if (index === 0) label = t('startLabel');
                      else if (index === fields.length - 1) label = t('destinationLabel');
                      
                      return (
                        <div key={field.id} className="space-y-2">
                          <FormField
                            
                            control={form.control}
                            name={`stops.${index}.value`}
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>{label}</FormLabel>
                                <div className="flex items-center gap-2">
                                  <FormControl>
                                    <LocationSearchInput
                                      value={field.value}
                                      onValueChange={field.onChange}
                                      placeholder={index === 0 ? t('startPlaceholder') : t('stopPlaceholder')}
                                    />
                                  </FormControl>
                                  {fields.length > 2 && index !== 0 && index !== fields.length -1 && (
                                    <Button variant="ghost" size="icon" type="button" onClick={() => remove(index)}>
                                      <XCircle className="text-destructive" />
                                    </Button>
                                  )}
                                </div>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          
                        </div>
                      )
                    })}
                  </div>

                  {fields.length > 1 && (
                    <div className="flex justify-center py-1">
                      <TooltipProvider>
                      <Tooltip>
                          <TooltipTrigger asChild>
                          <Button type="button" variant="ghost" size="icon" onClick={handleSwapStops} className="bg-background hover:bg-muted rounded-full border">
                              <ArrowRightLeft className="w-4 h-4 text-muted-foreground" />
                          </Button>
                          </TooltipTrigger>
                          <TooltipContent>
                          <p>{t('invertRouteButton')}</p>
                          </TooltipContent>
                      </Tooltip>
                      </TooltipProvider>
                    </div>
                  )}
                  
                  <div className="pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={() => insert(fields.length - 1, { value: "" })}
                    >
                      <PlusCircle className="mr-2" />
                      {t('addStopButton')}
                    </Button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="vehicle"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('vehicleLabel')}</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select a vehicle" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="driving"><div className="flex items-center gap-2"><Car /> {t('carOption')}</div></SelectItem>
                            <SelectItem value="motorcycle"><div className="flex items-center gap-2"><MotorcycleIcon /> {t('motorcycleOption')}</div></SelectItem>
                            <SelectItem value="bike"><div className="flex items-center gap-2"><Bike /> {t('bikeOption')}</div></SelectItem>
                            <SelectItem value="foot"><div className="flex items-center gap-2"><Footprints /> {t('walkingOption')}</div></SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="units"
                    render={({ field }) => (
                      <FormItem className="space-y-3">
                        <FormLabel>{t('unitsLabel')}</FormLabel>
                        <FormControl>
                          <RadioGroup
                            onValueChange={field.onChange}
                            defaultValue={field.value}
                            className="flex items-center space-x-4 pt-2"
                          >
                            <FormItem className="flex items-center space-x-2 space-y-0">
                              <FormControl>
                                <RadioGroupItem value="km" />
                              </FormControl>
                              <FormLabel className="font-normal">
                                {t('kmOption')}
                              </FormLabel>
                            </FormItem>
                            <FormItem className="flex items-center space-x-2 space-y-0">
                              <FormControl>
                                <RadioGroupItem value="miles" />
                              </FormControl>
                              <FormLabel className="font-normal">{t('miOption')}</FormLabel>
                            </FormItem>
                          </RadioGroup>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleClear}
                  >
                    <Trash2 />
                    {t('clearButton')}
                  </Button>
                  <Button
                    type="submit"
                    disabled={isPending}
                    className="bg-accent hover:bg-accent/90"
                  >
                    {isPending ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <Search />
                    )}
                    {isPending ? t('calculatingButton') : t('calculateButton')}
                  </Button>
                </div>
              </form>
            </Form>

            {isPending && (
                <div className="mt-8 space-y-6">
                    <Separator />
                     <div className="flex items-center justify-center p-8">
                        <Loader2 className="animate-spin text-primary" size={32} />
                    </div>
                </div>
            )}

            {routeError && !isPending && (
              <div className="mt-8">
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>{t('routeCalculationError')}</AlertTitle>
                  <AlertDescription>
                    {routeError}
                  </AlertDescription>
                </Alert>
              </div>
            )}

            {result && (
              <div className="mt-8 space-y-6 animate-in fade-in duration-500">
                <Separator />
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-headline text-lg font-semibold flex items-center gap-2">
                      <Route className="text-primary" /> {t('resultsTitle')}
                    </h3>
                    <Button variant="outline" size="sm" onClick={handleExportGPX}>
                      <Download className="mr-2" />
                      {t('exportGpxButton')}
                    </Button>
                  </div>
                  <div className="flex flex-col space-y-2">
                    {result.routes.map((route, index) => (
                      <button
                        key={index}
                        onClick={() => setSelectedRoute(index)}
                        className={cn(
                          "flex items-baseline justify-between rounded-lg p-4 text-left transition-all",
                          selectedRoute === index
                            ? "bg-primary text-primary-foreground shadow-md"
                            : "bg-muted hover:bg-muted/80"
                        )}
                      >
                        <span className={cn("text-sm", selectedRoute !== index && "text-muted-foreground")}>
                            {index === 0 ? t('fastestRouteLabel') : t('alternativeRouteLabel', {index})}
                        </span>
                        <p className="text-xl font-bold">
                          {getDistance(route.distance)}{" "}
                          <span className="text-base font-medium">
                            {form.watch("units")}
                          </span>
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <Tabs defaultValue="landmarks" className="w-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="landmarks"><Landmark className="mr-2"/>{t('landmarksTab')}</TabsTrigger>
                    <TabsTrigger value="directions"><Navigation className="mr-2"/>{t('directionsTab')}</TabsTrigger>
                  </TabsList>
                  <TabsContent value="landmarks">
                    {result.landmarks.length > 0 ? (
                      <Accordion
                        type="single"
                        collapsible
                        className="w-full rounded-lg border"
                      >
                        {result.landmarks.map((poi, index) => (
                          <AccordionItem
                            key={index}
                            value={`item-${index}`}
                            className={index === result.landmarks.length - 1 ? "border-b-0" : ""}
                          >
                            <AccordionTrigger className="px-4 hover:no-underline text-left">
                              {poi.name}
                            </AccordionTrigger>
                            <AccordionContent className="px-4 text-muted-foreground">
                              {poi.description}
                            </AccordionContent>
                          </AccordionItem>
                        ))}
                      </Accordion>
                      ) : (
                        <p className="text-muted-foreground text-sm p-4 text-center bg-muted rounded-lg">{t('noLandmarks')}</p>
                      )}
                  </TabsContent>
                  <TabsContent value="directions">
                     {allSteps.length > 0 ? (
                       <ScrollArea className="h-72 w-full rounded-lg border">
                        <ol className="relative border-l border-border ml-4 my-4">                  
                          {allSteps.map((step: Step, index: number) => (
                            <li key={index} className="mb-6 ml-6">            
                                <span className="absolute flex items-center justify-center w-6 h-6 bg-primary rounded-full -left-3 ring-4 ring-background">
                                    <span className="text-xs font-bold text-primary-foreground">{index + 1}</span>
                                </span>
                                <div className="ml-2">
                                    <p className="text-sm font-medium text-foreground">{step.maneuver.instruction}</p>
                                    <p className="text-xs text-muted-foreground">{getStepDistance(step.distance)}</p>
                                </div>
                            </li>
                          ))}
                        </ol>
                       </ScrollArea>
                     ) : (
                      <p className="text-muted-foreground text-sm p-4 text-center bg-muted rounded-lg">{t('noDirections')}</p>
                     )}
                  </TabsContent>
                </Tabs>
              </div>
            )}
          </CardContent>
          <CardFooter>
            <p className="text-xs text-muted-foreground text-center w-full">
              {t('footer')}
            </p>
          </CardFooter>
        </div>
      </aside>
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
