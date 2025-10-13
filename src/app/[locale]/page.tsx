

"use client";

import { useState, useTransition, useMemo, useEffect, useRef } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Landmark,
  Loader2,
  MapIcon,
  Route,
  Search,
  Car,
  Footprints,
  PlusCircle,
  XCircle,
  Navigation,
  Bike as MotorcycleIcon,
  Trash2,
  Download,
  Upload,
  ArrowRightLeft,
  AlertTriangle,
  Bike,
  CaseSensitive,
  LocateFixed,
  Play,
  X,
  ChevronLeft,
  ChevronRight,
  RouteIcon,
  Building2,
  PanelTopOpen,
  Smartphone,
  Maximize,
  Minimize,
  FastForward,
  Pause,
  Eye,
  EyeOff,
} from "lucide-react";
import polyline from 'polyline-encoded';
import { getRouteAndLandmarks, reverseGeocode } from "@/app/actions";
import type { RouteData, Point, Step, Leg } from "@/lib/types";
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
  FormDescription,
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
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import dynamic from 'next/dynamic';
import { cn } from "@/lib/utils";
import { useTranslations, useLocale } from 'next-intl';
import LanguageSwitcher from "@/components/language-switcher";
import { ThemeSwitcher } from "@/components/theme-switcher";
import LocationSearchInput from "@/components/location-search-input";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import FontSizeSwitcher from "@/components/font-size-switcher";
import { Progress } from "@/components/ui/progress";
import { getManeuverIcon } from "@/lib/maneuver-icons";
import { haversineDistance } from "@/lib/geo";

const GeoMap = dynamic(() => import('@/components/geo-map'), {
  ssr: false,
  loading: () => <div className="w-full h-full bg-muted flex items-center justify-center"><Loader2 className="animate-spin" /></div>
});

const getFormSchema = (t: (key: string) => string) => z.object({
  stops: z.array(z.object({ value: z.string().min(2, t('minCharsError')) })),
  units: z.enum(["km", "miles"]),
  vehicle: z.enum(["driving", "bike", "foot", "motorcycle"]),
});

const defaultFormValues = {
  stops: [{ value: "" }, { value: "" }],
  units: "km" as const,
  vehicle: "driving" as const,
};

const FormAndResultsContent = ({ form, fields, remove, insert, handleSwapStops, handleImportGPX, handleClear, fileInputRef, result, selectedRoute, setSelectedRoute, hoveredRoute, setHoveredRoute, getDistance, formatDuration, handleStartNavigation, handleExportGPX, allSteps, getStepInfo, isPending, routeError, onSubmit, isMobileView, setIsMobileView, showControls, setShowControls }: any) => {
  const t = useTranslations('GeoDistanceFinderPage');
  
  return (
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
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" onClick={() => setIsMobileView(!isMobileView)}>
                    <Smartphone />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{isMobileView ? "Desktop View" : "Mobile View"}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <FontSizeSwitcher />
            <LanguageSwitcher />
            <ThemeSwitcher />
          </div>
        </div>
      </CardHeader>
      <ScrollArea className="flex-grow">
        <CardContent>
          <Form {...form}>
            <form
              onSubmit={onSubmit}
              className="space-y-6"
            >
               <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept=".gpx"
                onChange={handleImportGPX}
              />
              <div className="space-y-2">
                {fields.map((field: any, index: number) => {
                  let label = t('stopLabel', {number: index + 1});
                  if (index === 0) label = t('startLabel');
                  else if (index === fields.length - 1) label = t('destinationLabel');
                  
                  const hasMultipleButtons = fields.length > 2 && index !== 0 && index !== fields.length - 1;

                  return (
                    <div key={field.id} className="space-y-2">
                      <FormField
                        control={form.control}
                        name={`stops.${index}.value`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{label}</FormLabel>
                            <div className="flex items-center gap-2">
                              <LocationSearchInput
                                value={field.value}
                                onValueChange={field.onChange}
                                placeholder={index === 0 ? t('startPlaceholder') : t('stopPlaceholder')}
                              />
                              {index === 0 ? (
                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Button variant="ghost" size="icon" type="button" onClick={() => (window as any).handleUseMyLocation()}>
                                        <LocateFixed className="text-muted-foreground" />
                                      </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p>{t('myLocationButton')}</p>
                                    </TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              ) : hasMultipleButtons ? (
                                <Button variant="ghost" size="icon" type="button" onClick={() => remove(index)}>
                                  <XCircle className="text-destructive" />
                                </Button>
                              ) : <div className="w-10"/>}
                            </div>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  )
                })}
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
              </div>
              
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

              <div className="space-y-2 pt-4">
                  <div className="grid grid-cols-2 gap-2">
                       <Button
                          type="button"
                          variant="outline"
                          onClick={() => fileInputRef.current?.click()}
                      >
                          <Upload className="mr-2"/>
                          {t('exportGpxButton').replace('Export', 'Import')}
                      </Button>
                      <Button
                          type="button"
                          variant="outline"
                          onClick={handleClear}
                      >
                          <Trash2 className="mr-2"/>
                          {t('clearButton')}
                      </Button>
                  </div>
                   <Button
                      type="submit"
                      disabled={isPending}
                      className="bg-accent hover:bg-accent/90 w-full"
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
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <h3 className="font-headline text-lg font-semibold flex items-center gap-2">
                      <Route className="text-primary" /> {t('resultsTitle')}
                    </h3>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <Button variant="outline" size="sm" onClick={handleExportGPX} className="w-full sm:w-auto">
                        <Download className="mr-2 h-4 w-4" />
                        {t('exportGpxButton')}
                      </Button>
                      <Button size="sm" onClick={handleStartNavigation} className="bg-accent hover:bg-accent/90 w-full sm:w-auto">
                        <Play className="mr-2 h-4 w-4" />
                        {t('startNavigationButton')}
                      </Button>
                    </div>
                  </div>
                  <div className="flex flex-col space-y-2">
                    {result.routes.map((route: RouteData['routes'][0], index: number) => (
                      <button
                        key={index}
                        onClick={() => setSelectedRoute(index)}
                        onMouseEnter={() => setHoveredRoute(index)}
                        onMouseLeave={() => setHoveredRoute(null)}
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
                        <div className="text-right">
                          <p className="text-xl font-bold">
                            {getDistance(route.distance)}{" "}
                            <span className="text-base font-medium">
                              {form.watch("units")}
                            </span>
                          </p>
                           <p className={cn("text-xs", selectedRoute === index ? "text-primary-foreground/80" : "text-muted-foreground")}>
                              {formatDuration(route.duration)}
                           </p>
                        </div>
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
                        {result.landmarks.map((poi: Landmark, index: number) => (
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
                            <li key={step.id} className="mb-6 ml-6">            
                                <span className="absolute flex items-center justify-center w-6 h-6 bg-primary rounded-full -left-3 ring-4 ring-background">
                                    <span className="text-xs font-bold text-primary-foreground">{index + 1}</span>
                                </span>
                                <div className="ml-2">
                                    <div className="flex items-center gap-2">
                                      {step.name.includes("Túnel") && <Building2 className="h-4 w-4 text-muted-foreground" />}
                                      <p className="text-sm font-medium text-foreground">{step.maneuver.instruction}</p>
                                    </div>
                                    <p className="text-xs text-muted-foreground">{getStepInfo(step)}</p>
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
      </ScrollArea>
      <CardFooter>
        <div className="text-xs text-muted-foreground text-center w-full">
          <p>{t('footer')}</p>
          <p>{t('footerBy')}</p>
        </div>
      </CardFooter>
    </div>
  );
}

export default function GeoDistanceFinderPage() {
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<RouteData | null>(null);
  const [selectedRoute, setSelectedRoute] = useState(0);
  const [hoveredRoute, setHoveredRoute] = useState<number | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const { toast } = useToast();
  const t = useTranslations('GeoDistanceFinderPage');
  const locale = useLocale();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isNavigating, setIsNavigating] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isMobileView, setIsMobileView] = useState(false);
  
  const [userLocation, setUserLocation] = useState<Point | null>(null);
  const watchIdRef = useRef<number | null>(null);
  
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationPointIndex, setSimulationPointIndex] = useState(0);

  const [showNavControls, setShowNavControls] = useState(true);
  
  const wakeLockSentinelRef = useRef<any>(null);
  const [isWakeLockActive, setIsWakeLockActive] = useState(false);


  const formSchema = getFormSchema(t);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: defaultFormValues,
  });

  const { fields, append, remove, insert, replace } = useFieldArray({
    control: form.control,
    name: "stops",
  });
  
  const allSteps: Step[] = useMemo(() => {
    if (!result || !result.routes[selectedRoute]) return [];
    
    return result.routes[selectedRoute].legs.flatMap((leg: Leg, legIndex) => 
        leg.steps.map((step, stepIndex) => ({
            ...step,
            id: `leg-${legIndex}-step-${stepIndex}`
        }))
    );
  }, [result, selectedRoute]);

  const onSubmit = form.handleSubmit((values: z.infer<typeof formSchema>) => {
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
      const response = await getRouteAndLandmarks(values, locale);
      if (response.error) {
        setRouteError(response.error);
        setResult(null);
      } else {
        setResult(response.data || null);
        setRouteError(null);
        if(isMobileView) setShowNavControls(true);
      }
    });
  });

  function getDistance(meters: number) {
    if (form.getValues("units") === "miles") {
      return (meters * 0.000621371).toFixed(2);
    }
    return (meters / 1000).toFixed(2);
  }
  
  function getDistanceString(meters: number, precision = 1) {
    const units = form.getValues("units");
    if (units === "miles") {
        const miles = meters * 0.000621371;
        if (miles < 0.1) {
            const feet = miles * 5280;
            return `${feet.toFixed(0)} ${t('feetUnit')}`;
        }
        return `${miles.toFixed(precision)} ${t('miOption')}`;
    } else { // Kilometers
        if (meters < 1000) {
            return `${meters.toFixed(0)} ${t('metersUnit')}`;
        }
        return `${(meters / 1000).toFixed(precision)} ${t('kmOption')}`;
    }
}

  function formatDuration(seconds: number) {
    if (seconds < 60) return `${Math.round(seconds)}s`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}h ${remainingMinutes}min`;
  }
  
  function getStepInfo(step: Step) {
    const distanceStr = getDistanceString(step.distance, 1);
    const durationStr = formatDuration(step.duration);
    return `${distanceStr} - ${durationStr}`;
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
          description: t('reverseGeocodeErrorToast'),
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

  const handleUseMyLocation = () => {
    startTransition(() => {
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const { latitude, longitude } = position.coords;
                const { name, error } = await reverseGeocode({ lat: latitude, lng: longitude });

                if (error) {
                    toast({
                        variant: "destructive",
                        title: t('errorTitle'),
                        description: t('reverseGeocodeErrorToast'),
                    });
                    return;
                }

                if (name) {
                    form.setValue('stops.0.value', name, { shouldValidate: true });
                    toast({
                        title: t('locationAddedToast'),
                        description: t('stopSetToast', {number: 1, name}),
                    });
                }
            },
            () => {
                toast({
                    variant: "destructive",
                    title: t('errorTitle'),
                    description: t('geolocationErrorToast'),
                });
            }
        );
    });
  };
  
  // Expose to window for mobile button
  useEffect(() => {
    (window as any).handleUseMyLocation = handleUseMyLocation;
    return () => {
        delete (window as any).handleUseMyLocation;
    }
  }, [handleUseMyLocation]);

  function handleExportGPX() {
    if (!result || !result.routes[selectedRoute]) return;

    const route = result.routes[selectedRoute];
    const points = polyline.decode(route.geometry);

    const gpxPoints = points.map((p: number[]) => `<trkpt lat="${p[0]}" lon="${p[1]}"></trkpt>`).join('\n');
    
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

  const handleImportGPX = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      const gpxContent = e.target?.result;
      if (typeof gpxContent !== 'string') return;

      startTransition(async () => {
        try {
          const parser = new DOMParser();
          const xmlDoc = parser.parseFromString(gpxContent, "text/xml");
          
          let pointsToGeocode: { lat: number; lng: number }[] = [];

          // Prefer <wpt> for explicit waypoints
          let waypoints = Array.from(xmlDoc.getElementsByTagName("wpt"));
          if (waypoints.length > 0) {
            pointsToGeocode = waypoints.map(pt => ({
              lat: parseFloat(pt.getAttribute("lat")!),
              lng: parseFloat(pt.getAttribute("lon")!),
            }));
          } else {
            // Fallback to <trkpt> if no <wpt> are found
            const trackpoints = Array.from(xmlDoc.getElementsByTagName("trkpt"));
            if (trackpoints.length >= 2) {
                // Sample up to 10 points from the track
                const maxStops = 10;
                if (trackpoints.length <= maxStops) {
                    pointsToGeocode = trackpoints.map(pt => ({ lat: parseFloat(pt.getAttribute("lat")!), lng: parseFloat(pt.getAttribute("lon")!) }));
                } else {
                    const step = Math.floor((trackpoints.length -1) / (maxStops - 1));
                    for (let i = 0; i < maxStops; i++) {
                        const index = Math.min(i * step, trackpoints.length - 1);
                        const pt = trackpoints[index];
                        pointsToGeocode.push({ lat: parseFloat(pt.getAttribute("lat")!), lng: parseFloat(pt.getAttribute("lon")!) });
                    }
                     // Always include the very last point
                    if (pointsToGeocode[pointsToGeocode.length - 1] !== trackpoints[trackpoints.length - 1]) {
                        const lastPt = trackpoints[trackpoints.length - 1];
                        pointsToGeocode[pointsToGeocode.length - 1] = { lat: parseFloat(lastPt.getAttribute("lat")!), lng: parseFloat(lastPt.getAttribute("lon")!) };
                    }
                }
            }
          }
          
          if (pointsToGeocode.length < 2) {
            toast({ variant: "destructive", title: "Error", description: "GPX file must contain at least two points." });
            return;
          }

          const locationNames = await Promise.all(
            pointsToGeocode.map(point => reverseGeocode({ lat: point.lat, lng: point.lng }))
          );

          const validStops = locationNames
            .map(loc => loc.name)
            .filter((name): name is string => !!name)
            .map(name => ({ value: name }));

          if (validStops.length < 2) {
            toast({ variant: "destructive", title: "Error", description: "Could not determine location names from GPX points." });
            return;
          }

          replace(validStops);
          
          toast({ title: "GPX Imported", description: `${validStops.length} stops have been added to your route.` });

        } catch (error) {
          toast({ variant: "destructive", title: "Error", description: "Failed to parse GPX file." });
          console.error(error);
        }
      });
    };
    reader.readAsText(file);
    if(event.target) event.target.value = '';
  };


  function handleSwapStops() {
      if (fields.length < 2) return;
      const stops = form.getValues('stops');
      const startValue = stops[0].value;
      const endValue = stops[stops.length - 1].value;
      form.setValue(`stops.0.value`, endValue);
      form.setValue(`stops.${stops.length - 1}.value`, startValue);
  }
  
  const handleStartNavigation = () => {
    if (isMobileView) setShowNavControls(true);
    setCurrentStepIndex(0);
    setIsNavigating(true);
  };
  
    const releaseWakeLock = async () => {
        if (wakeLockSentinelRef.current) {
            await wakeLockSentinelRef.current.release();
            wakeLockSentinelRef.current = null;
            setIsWakeLockActive(false);
        }
    };

  const handleExitNavigation = () => {
    setIsNavigating(false);
    setUserLocation(null);
    setIsSimulating(false);
    setSimulationPointIndex(0);
    releaseWakeLock();
  };

  const handleToggleSimulation = () => {
    if (!isSimulating && simulationPointIndex === 0) {
      setCurrentStepIndex(0);
    }
    setIsSimulating(prev => !prev);
  };
  
  const handleNavNext = () => {
    setCurrentStepIndex(prev => Math.min(prev + 1, allSteps.length - 1));
  };

  const handleNavPrev = () => {
    setCurrentStepIndex(prev => Math.max(prev - 1, 0));
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen();
        setIsFullscreen(true);
    } else {
        if (document.exitFullscreen) {
            document.exitFullscreen();
            setIsFullscreen(false);
        }
    }
  };

    const handleToggleWakeLock = async () => {
        if (!('wakeLock' in navigator)) {
            toast({
                variant: 'destructive',
                title: t('errorTitle'),
                description: t('wakeLockNotSupportedToast'),
            });
            return;
        }

        if (wakeLockSentinelRef.current) {
            await releaseWakeLock();
            toast({ title: t('wakeLockReleasedToastTitle'), description: t('wakeLockReleasedToastDescription') });

        } else {
            try {
                wakeLockSentinelRef.current = await navigator.wakeLock.request('screen');
                setIsWakeLockActive(true);
                toast({ title: t('wakeLockAcquiredToastTitle'), description: t('wakeLockAcquiredToastDescription') });

                wakeLockSentinelRef.current.addEventListener('release', () => {
                    // This can happen if the user switches tabs, minimizes the browser, etc.
                    setIsWakeLockActive(false);
                    wakeLockSentinelRef.current = null;
                });
            } catch (err: any) {
                toast({
                    variant: 'destructive',
                    title: t('errorTitle'),
                    description: `${t('wakeLockErrorToast')}: ${err.message}`,
                });
            }
        }
    };
    
    // Add visibility change listener to re-acquire wake lock if needed
    useEffect(() => {
        const handleVisibilityChange = async () => {
            if (wakeLockSentinelRef.current !== null && document.visibilityState === 'visible') {
                try {
                     wakeLockSentinelRef.current = await navigator.wakeLock.request('screen');
                     setIsWakeLockActive(true);
                } catch(e) {
                    // ignore
                }
            }
        };

        if (isNavigating) {
            document.addEventListener('visibilitychange', handleVisibilityChange);
        }

        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [isNavigating]);

  useEffect(() => {
    const handleFullscreenChange = () => {
        setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);
  
    // Real-time navigation logic
  useEffect(() => {
    if (isNavigating && !isSimulating) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (position) => {
          const newLocation = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          setUserLocation(newLocation);

          if (allSteps.length > 0 && currentStepIndex < allSteps.length - 1) {
            const nextStep = allSteps[currentStepIndex + 1];
            const nextManeuverPoint = {
              lat: nextStep.maneuver.location[1],
              lng: nextStep.maneuver.location[0],
            };
            
            const distanceToManeuver = haversineDistance(newLocation, nextManeuverPoint);

            // If user is within 20 meters of the next maneuver, advance to it
            if (distanceToManeuver < 20) {
              setCurrentStepIndex(i => i + 1);
            }
          }
        },
        (error) => {
          console.error("Geolocation watch error:", error);
          toast({
            variant: "destructive",
            title: t('errorTitle'),
            description: t('geolocationErrorToast'),
          });
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    } else {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    }

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [isNavigating, isSimulating, allSteps, currentStepIndex, t, toast]);

    // Route simulation logic
    const fullRoutePolyline = useMemo(() => {
        if (!result?.routes[selectedRoute]) return [];
        const decoded = polyline.decode(result.routes[selectedRoute].geometry);
        return decoded.map(p => ({ lat: p[0], lng: p[1] }));
    }, [result, selectedRoute]);
    
    useEffect(() => {
        if (!isSimulating) return;
    
        const simulationInterval = setInterval(() => {
            setSimulationPointIndex(prevIndex => {
                const nextIndex = prevIndex + 1; // Speed of simulation
    
                if (nextIndex >= fullRoutePolyline.length) {
                    setIsSimulating(false);
                    return prevIndex;
                }
    
                const currentSimPoint = fullRoutePolyline[nextIndex];
                setUserLocation(currentSimPoint);
    
                // Check if we need to advance the step
                if (currentStepIndex < allSteps.length - 1) {
                    const nextStep = allSteps[currentStepIndex + 1];
                    const nextStepPolyline = polyline.decode(nextStep.geometry).map(p => ({ lat: p[0], lng: p[1] }));
                    
                    // Simple check if the current sim point is close to the start of the next step's geometry
                    if (nextStepPolyline.length > 0) {
                        const distanceToNextStepStart = haversineDistance(currentSimPoint, nextStepPolyline[0]);
                        if (distanceToNextStepStart < 10) { // 10 meters threshold
                            setCurrentStepIndex(i => i + 1);
                        }
                    }
                }
    
                return nextIndex;
            });
        }, 50); // Update every 50ms
    
        return () => clearInterval(simulationInterval);
    }, [isSimulating, fullRoutePolyline, allSteps, currentStepIndex]);
  
  const currentStep = allSteps[currentStepIndex];
  
  const distanceToNextManeuver = useMemo(() => {
    if (!userLocation || !currentStep) return currentStep?.distance || 0;
    
    // Find the closest point on the current step's geometry to the user's location
    const stepPolyline = polyline.decode(currentStep.geometry).map(p => ({ lat: p[0], lng: p[1] }));
    
    let minDist = Infinity;
    let closestPointIndex = -1;

    for (let i = 0; i < stepPolyline.length; i++) {
        const dist = haversineDistance(userLocation, stepPolyline[i]);
        if (dist < minDist) {
            minDist = dist;
            closestPointIndex = i;
        }
    }
    
    if (closestPointIndex === -1) return currentStep.distance;

    // Calculate distance from the closest point on the polyline to the end of the step
    let remainingStepDistance = 0;
    for (let i = closestPointIndex; i < stepPolyline.length - 1; i++) {
        remainingStepDistance += haversineDistance(stepPolyline[i], stepPolyline[i + 1]);
    }
    
    return remainingStepDistance;
  }, [userLocation, currentStep]);


  const nextSteps = allSteps.slice(currentStepIndex + 1, currentStepIndex + 4);
  const totalDistance = result?.routes[selectedRoute]?.distance || 0;
  
  const distanceTraveled = useMemo(() => {
    if (currentStepIndex === 0) return 0;
    // Distance of all completed steps
    const completedStepsDistance = allSteps.slice(0, currentStepIndex).reduce((acc, step) => acc + step.distance, 0);
    // Distance covered in the current step
    const coveredDistanceInCurrentStep = (currentStep?.distance || 0) - distanceToNextManeuver;

    return completedStepsDistance + coveredDistanceInCurrentStep;
  }, [allSteps, currentStepIndex, currentStep, distanceToNextManeuver]);
  
  const remainingDistance = totalDistance - distanceTraveled;

  const formAndResultsProps = {
    form,
    fields,
    remove,
    insert,
    handleSwapStops,
    handleImportGPX,
    handleClear,
    fileInputRef,
    result,
    selectedRoute,
    setSelectedRoute,
    hoveredRoute,
    setHoveredRoute,
    getDistance,
    formatDuration,
    handleStartNavigation,
    handleExportGPX,
    allSteps,
    getStepInfo,
    isPending,
    routeError,
    onSubmit,
    isMobileView,
    setIsMobileView,
    showControls: showNavControls,
    setShowControls: setShowNavControls,
  };

  const NavigationPanelContent = ({ isMobile = false }) => {
    if (!currentStep) return (
      <div className="flex flex-col items-center justify-center h-full text-center p-4">
        <p>{t('noDirections')}</p>
      </div>
    );
  
    const ManeuverIcon = getManeuverIcon(currentStep.maneuver);
  
    return (
      <>
        {isMobile && (
          <div className="p-4 border-b">
            <h3 className="text-lg font-semibold">{t('navigationModeTitle')}</h3>
            <p className="text-sm text-muted-foreground">{t('navigationModeDescription')}</p>
          </div>
        )}
        <div className={cn("flex-grow flex flex-col justify-between", isMobile ? "p-4" : "p-0")}>
          {/* Main instruction panel */}
          <div className="bg-primary text-primary-foreground rounded-lg p-4 flex items-start gap-4">
            <ManeuverIcon className="w-12 h-12 md:w-16 md:h-16 shrink-0" />
            <div className="space-y-1 overflow-hidden">
              <p className="text-3xl md:text-4xl font-bold">{getDistanceString(distanceToNextManeuver, 1)}</p>
              <p className="text-lg md:text-xl font-semibold truncate">{currentStep.maneuver.instruction}</p>
            </div>
          </div>
  
          {/* Next steps list */}
          <div className="my-4">
            <p className="text-sm font-semibold text-muted-foreground mb-2 px-2">{t('upNext')}</p>
            <ScrollArea className={cn(isMobile ? "h-16" : "h-48")}>
              <div className="space-y-1">
                {nextSteps.length > 0 ? nextSteps.map((step, index) => {
                  const NextManeuverIcon = getManeuverIcon(step.maneuver);
                  return (
                    <div key={index} className="flex items-center gap-4 p-2 rounded-md">
                      <NextManeuverIcon className="w-6 h-6 text-muted-foreground shrink-0" />
                      <div className="flex-grow overflow-hidden">
                        <p className="text-sm font-medium truncate">{step.maneuver.instruction}</p>
                        <p className="text-xs text-muted-foreground">{getDistanceString(step.distance)}</p>
                      </div>
                    </div>
                  )
                }) : (
                  <div className="p-2 text-sm text-muted-foreground">You have arrived.</div>
                )}
              </div>
            </ScrollArea>
          </div>
  
          {/* Progress and Controls */}
          <div className="space-y-4">
            <div className="space-y-2">
              <Progress value={(currentStepIndex + 1) / allSteps.length * 100} className="h-2"/>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{t('stepProgress', { current: currentStepIndex + 1, total: allSteps.length })}</span>
                <span>{t('remainingDistance')}: {getDistanceString(remainingDistance, 2)}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={handleNavPrev} disabled={currentStepIndex === 0}>
                <ChevronLeft />{t('prevButton')}
              </Button>
              <Button onClick={handleNavNext} disabled={currentStepIndex === allSteps.length - 1}>
                {t('nextButton')}<ChevronRight />
              </Button>
            </div>
          </div>
        </div>
      </>
    );
  };

  if (isNavigating) {
    const desktopNavPanel = (
      <div className="bg-background/90 backdrop-blur-sm rounded-xl shadow-2xl flex flex-col h-full p-6 overflow-y-auto pointer-events-auto">
        <div className="flex items-center gap-3 mb-6">
          <RouteIcon className="w-8 h-8 text-primary" />
          <div>
            <h2 className="text-xl font-headline font-bold">{t('navigationModeTitle')}</h2>
            <p className="text-sm text-muted-foreground">{t('navigationModeDescription')}</p>
          </div>
        </div>
        <NavigationPanelContent />
      </div>
    );
  
    const mobileNavPanel = (
        <div
            className={cn(
            "fixed bottom-0 left-0 right-0 z-[2000] pointer-events-none p-2",
            "landscape:top-0 landscape:bottom-auto landscape:left-auto landscape:right-0 landscape:w-[40vw] landscape:h-full landscape:p-2"
            )}
        >
            <div
                className={cn(
                    "bg-background/95 backdrop-blur-sm rounded-xl shadow-2xl flex flex-col pointer-events-auto transition-transform duration-300 ease-in-out",
                    "h-[35dvh] portrait:w-full",
                    "landscape:h-full landscape:w-full",
                    !showNavControls && "translate-y-full landscape:translate-y-0 landscape:translate-x-full"
                )}
                >
                <NavigationPanelContent isMobile={true} />
            </div>
        </div>
    );

    return (
      <div className="h-screen w-screen bg-background text-foreground relative">
        <main className="h-full w-full">
          <GeoMap
            waypoints={result?.waypoints}
            routes={result?.routes}
            selectedRoute={selectedRoute}
            currentStepId={currentStep?.id}
            landmarks={result?.landmarks}
            userLocation={userLocation}
          />
           <div className="absolute top-4 left-4 z-[2100] flex flex-col gap-2 pointer-events-auto">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button onClick={handleExitNavigation} variant="ghost" size="icon" className="bg-background/80 hover:bg-background/90 text-foreground backdrop-blur-sm rounded-full">
                    <X />
                    <span className="sr-only">{t('exitNavigationButton')}</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right"><p>{t('exitNavigationButton')}</p></TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button onClick={handleToggleFullscreen} variant="ghost" size="icon" className="bg-background/80 hover:bg-background/90 text-foreground backdrop-blur-sm rounded-full">
                    {isFullscreen ? <Minimize /> : <Maximize />}
                    <span className="sr-only">{t('fullscreenButton')}</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right"><p>{t('fullscreenButton')}</p></TooltipContent>
              </Tooltip>
              <Tooltip>
                  <TooltipTrigger asChild>
                  <Button onClick={handleToggleSimulation} variant="ghost" size="icon" className="bg-background/80 hover:bg-background/90 text-foreground backdrop-blur-sm rounded-full">
                      {isSimulating ? <Pause /> : <FastForward />}
                      <span className="sr-only">{isSimulating ? t('pauseSimulationButton') : t('simulateRouteButton')}</span>
                  </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right"><p>{isSimulating ? t('pauseSimulationButton') : t('simulateRouteButton')}</p></TooltipContent>
              </Tooltip>
              <Tooltip>
                  <TooltipTrigger asChild>
                      <Button onClick={handleToggleWakeLock} variant="ghost" size="icon" className="bg-background/80 hover:bg-background/90 text-foreground backdrop-blur-sm rounded-full">
                          {isWakeLockActive ? <EyeOff /> : <Eye />}
                          <span className="sr-only">{isWakeLockActive ? t('wakeLockReleasedToastTitle') : t('wakeLockAcquiredToastTitle')}</span>
                      </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right">
                      <p>{isWakeLockActive ? t('wakeLockReleaseTooltip') : t('wakeLockAcquireTooltip')}</p>
                  </TooltipContent>
              </Tooltip>

              {isMobileView && (
                 <Tooltip>
                 <TooltipTrigger asChild>
                   <Button onClick={() => setShowNavControls(prev => !prev)} variant="ghost" size="icon" className="bg-background/80 hover:bg-background/90 text-foreground backdrop-blur-sm rounded-full">
                     <PanelTopOpen className={cn("transition-transform", showNavControls && "rotate-180")} />
                     <span className="sr-only">{t('showControlsButton')}</span>
                   </Button>
                 </TooltipTrigger>
                 <TooltipContent side="right"><p>{t('showControlsButton')}</p></TooltipContent>
               </Tooltip>
              )}
            </TooltipProvider>
          </div>
          {isMobileView ? mobileNavPanel : (
            <div className="absolute top-0 right-0 h-full w-[400px] p-4 z-[1000] pointer-events-auto">
              <div className="h-full w-full relative">
                  {desktopNavPanel}
              </div>
            </div>
          )}
        </main>
      </div>
    );
  }
  
  if (isMobileView) {
    return (
      <div className="h-[100dvh] w-screen flex flex-col">
        <main className="flex-grow relative">
          <GeoMap
            waypoints={result?.waypoints}
            routes={result?.routes}
            selectedRoute={selectedRoute}
            hoveredRoute={hoveredRoute}
            onMapClick={handleMapClick}
            landmarks={result?.landmarks}
          />
          <div className={cn("absolute z-[1001] inset-0 pointer-events-none", isMobileView && "flex flex-col")}>
            {result && (
              <div className="flex-grow" onClick={() => showNavControls && setShowNavControls(false)} />
            )}
            {!result && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 pointer-events-auto">
                <Button variant="outline" onClick={() => setShowNavControls(prev => !prev)} className="bg-background/80 backdrop-blur-sm shadow-lg">
                  <PanelTopOpen className="mr-2" />
                  {showNavControls ? t('hideControlsButton') : t('showControlsButton')}
                </Button>
              </div>
            )}
            <div
              className={cn(
                "bg-background border-t rounded-t-lg shadow-2xl transition-transform duration-300 ease-in-out pointer-events-auto",
                showNavControls ? "translate-y-0" : "translate-y-full",
                "portrait:h-[90dvh]",
                "landscape:h-full landscape:w-[40vw] landscape:fixed landscape:left-0 landscape:bottom-auto landscape:top-0 landscape:border-r landscape:rounded-none",
                showNavControls ? "landscape:translate-x-0" : "landscape:-translate-x-full"
              )}
            >
              <div className="p-4 border-b items-center justify-between hidden landscape:flex">
                <div>
                  <h3 className="text-lg font-semibold">{t('title')}</h3>
                  <p className="text-sm text-muted-foreground">{t('description')}</p>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setShowNavControls(false)}>
                  <X />
                </Button>
              </div>
              <div
                className="absolute top-2 left-1/2 -translate-x-1/2 h-1.5 w-12 bg-muted-foreground/20 rounded-full cursor-pointer landscape:hidden"
                onClick={() => setShowNavControls(false)}
              />
              <div className={cn("flex-grow min-h-0", "landscape:pt-0 pt-8")}>
                  <FormAndResultsContent {...formAndResultsProps} />
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }
  
  return (
    <div className="grid grid-cols-[450px_1fr] h-screen">
      <Card className="rounded-none border-0 border-r flex flex-col h-full">
        <FormAndResultsContent {...formAndResultsProps} />
      </Card>
      <main className="h-screen w-full">
        <GeoMap
          waypoints={result?.waypoints}
          routes={result?.routes}
          selectedRoute={selectedRoute}
          hoveredRoute={hoveredRoute}
          onMapClick={handleMapClick}
          landmarks={result?.landmarks}
        />
      </main>
    </div>
  );
}

    



    
















